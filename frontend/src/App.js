import React, { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fetch history on mount
  useEffect(() => {
    fetchHistory();
  }, []);

  // Clear messages after 5 seconds
  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError('');
        setSuccess('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  const fetchHistory = async () => {
    try {
      const response = await fetch('/history');
      const data = await response.json();
      if (data.success) {
        setHistory(data.history);
      }
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  };

  const generateImage = async (e) => {
    e.preventDefault();

    if (!prompt.trim()) {
      setError('Please enter a prompt');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');
    setImageUrl(null);

    try {
      console.log('Sending prompt:', prompt);
      const response = await fetch('/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Failed to generate image');
      }

      setImageUrl(data.imageUrl);
      setSuccess(data.demo ? data.message : 'Image generated successfully');
      setPrompt('');
      
      // Refresh history
      fetchHistory();
    } catch (err) {
      console.error('Error:', err);
      setError(err.message || 'Failed to generate image. Make sure your API key is configured.');
    } finally {
      setLoading(false);
    }
  };

  const downloadImage = () => {
    if (!imageUrl) return;

    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `generated-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setSuccess('Image downloaded');
  };

  const loadFromHistory = (item) => {
    setImageUrl(item.imageUrl);
    setPrompt(item.prompt);
  };

  const clearHistory = async () => {
    if (window.confirm('Are you sure you want to clear all history?')) {
      try {
        await fetch('/history/clear', { method: 'POST' });
        setHistory([]);
        setSuccess('History cleared!');
      } catch (err) {
        setError('Failed to clear history');
      }
    }
  };

  return (
    <div className="container">
      <div className="header">
        <h1>TextToImage</h1>
        <p>Generate images from text prompts using AI</p>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {/* Main content */}
      <div className="content">
        <div className="generator-section">
          <h2>Generate Image</h2>
          <form onSubmit={generateImage}>
            <div className="form-group">
              <label htmlFor="prompt">Describe your image</label>
              <textarea
                id="prompt"
                placeholder="e.g., A serene lake at sunset with mountains in the background, oil painting style..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={loading}
              />
            </div>
            <button
              type="submit"
              className="btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner"></span>
                  Generating... (this may take 30-60 seconds)
                </>
              ) : (
                <>🚀 Generate Image</>
              )}
            </button>
          </form>
        </div>

        {/* Result Section */}
        <div className="result-section">
          <h2>📸 Result</h2>
          <div className="image-display">
            {loading ? (
              <div className="loading-placeholder">
                <span className="spinner"></span>
                <p>Creating your masterpiece...</p>
              </div>
            ) : imageUrl ? (
              <img src={imageUrl} alt="Generated" />
            ) : (
              <div className="empty-placeholder">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                  <circle cx="8.5" cy="8.5" r="1.5"></circle>
                  <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
                <p>Your generated image will appear here</p>
              </div>
            )}
          </div>
          {imageUrl && (
            <button className="download-btn" onClick={downloadImage}>
              ⬇️ Download Image
            </button>
          )}
        </div>
      </div>

      {/* History Section */}
      <div className="history-section">
        <h2>
          📚 History
          {history.length > 0 && (
            <button className="clear-history-btn" onClick={clearHistory}>
              🗑️ Clear All
            </button>
          )}
        </h2>
        {history.length > 0 ? (
          <div className="history-list">
            {history.map((item) => (
              <div
                key={item.id}
                className="history-item"
                onClick={() => loadFromHistory(item)}
                title={item.prompt}
              >
                <img src={item.imageUrl} alt={item.prompt} />
                <div className="history-item-overlay">
                  <div className="prompt-text">{item.prompt}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-history">
            <p>No generated images yet. Create one to get started! 🚀</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
