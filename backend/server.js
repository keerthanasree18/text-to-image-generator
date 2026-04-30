const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const REPLICATE_MODEL = process.env.REPLICATE_MODEL || 'stability-ai/stable-diffusion';
const REPLICATE_VERSION = process.env.REPLICATE_VERSION;
const DEMO_IMAGE_URL = '/demo-image.svg';

// Middleware
app.use(cors());
app.use(express.json());

// In-memory history storage (simple, no database)
let history = [];

const isTerminalStatus = (status) => (
  status === 'succeeded' ||
  status === 'successful' ||
  status === 'failed' ||
  status === 'canceled'
);

const getReplicateHeaders = () => ({
  Authorization: `Bearer ${process.env.REPLICATE_API_KEY}`,
  'Content-Type': 'application/json'
});

const getReplicateVersion = async (modelOwner, modelName) => {
  if (REPLICATE_VERSION) {
    return REPLICATE_VERSION;
  }

  const modelResponse = await axios.get(
    `https://api.replicate.com/v1/models/${modelOwner}/${modelName}`,
    {
      headers: getReplicateHeaders()
    }
  );

  const latestVersion = modelResponse.data?.latest_version?.id;
  if (!latestVersion) {
    throw new Error(`Could not find latest version for ${REPLICATE_MODEL}`);
  }

  return latestVersion;
};

const saveHistoryItem = (prompt, imageUrl, isDemo = false) => {
  const historyItem = {
    id: Date.now(),
    prompt,
    imageUrl,
    isDemo,
    timestamp: new Date().toISOString()
  };

  history.unshift(historyItem);
  if (history.length > 50) history.pop();

  return historyItem;
};

const sendDemoImage = (res, prompt, reason) => {
  saveHistoryItem(prompt, DEMO_IMAGE_URL, true);

  return res.json({
    success: true,
    demo: true,
    imageUrl: DEMO_IMAGE_URL,
    prompt,
    message: reason,
    timestamp: new Date().toISOString()
  });
};

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Server is running',
    replicateModel: REPLICATE_MODEL,
    replicateVersionConfigured: Boolean(REPLICATE_VERSION)
  });
});

// Generate image endpoint
app.post('/generate', async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || prompt.trim() === '') {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    if (!process.env.REPLICATE_API_KEY) {
      return sendDemoImage(
        res,
        prompt,
        'Demo image shown because no Replicate API key is configured.'
      );
    }

    console.log('Generating image for prompt:', prompt);

    const [modelOwner, modelName] = REPLICATE_MODEL.split('/');
    if (!modelOwner || !modelName) {
      return res.status(500).json({
        error: 'Invalid Replicate model configuration. Use owner/model format.'
      });
    }

    const version = await getReplicateVersion(modelOwner, modelName);

    // Call Replicate API using the resolved model version.
    const response = await axios.post(
      'https://api.replicate.com/v1/predictions',
      {
        version,
        input: {
          prompt: prompt,
          num_outputs: 1,
          num_inference_steps: 20,
          guidance_scale: 7.5,
        }
      },
      {
        headers: getReplicateHeaders()
      }
    );

    const predictionId = response.data.id;
    console.log('Prediction created:', predictionId);

    // Poll until generation completes or times out
    let prediction = response.data;
    let attempts = 0;
    const maxAttempts = 120; // 2 minutes with 1 second polling

    while (!isTerminalStatus(prediction.status) && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const pollResponse = await axios.get(
        `https://api.replicate.com/v1/predictions/${predictionId}`,
        {
          headers: {
            Authorization: `Bearer ${process.env.REPLICATE_API_KEY}`
          }
        }
      );
      
      prediction = pollResponse.data;
      attempts++;
      console.log(`Status: ${prediction.status} (attempt ${attempts})`);
    }

    if (prediction.status === 'failed' || prediction.status === 'canceled') {
      return res.status(500).json({ 
        error: 'Image generation failed', 
        details: prediction.error 
      });
    }

    if (prediction.status !== 'succeeded' && prediction.status !== 'successful') {
      return res.status(504).json({ 
        error: 'Image generation timeout - took too long' 
      });
    }

    const imageUrl = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;

    if (!imageUrl) {
      return res.status(500).json({
        error: 'Image generation completed without an image URL'
      });
    }
    
    saveHistoryItem(prompt, imageUrl);

    console.log('Image generated successfully');

    res.json({
      success: true,
      imageUrl,
      prompt,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error:', error.message);
    if (error.response?.data) {
      console.error('API Response:', error.response.data);
    }
    if (error.config?.url) {
      console.error('Replicate URL:', error.config.url);
    }
    
    if (error.response?.status === 401) {
      return res.status(401).json({ error: 'Invalid Replicate API key' });
    }

    if (error.response?.status === 402) {
      return sendDemoImage(
        res,
        req.body.prompt,
        'Demo image shown because the Replicate account has insufficient credit.'
      );
    }
    
    res.status(500).json({ 
      error: 'Failed to generate image',
      message: error.message 
    });
  }
});

// Get history endpoint
app.get('/history', (req, res) => {
  res.json({ 
    success: true, 
    history,
    count: history.length 
  });
});

// Clear history endpoint
app.post('/history/clear', (req, res) => {
  history = [];
  res.json({ success: true, message: 'History cleared' });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║   Text-to-Image Server Running      ║
║   http://localhost:${PORT}                 ║
║   Ready to generate images!          ║
╚════════════════════════════════════════╝
  `);
});
