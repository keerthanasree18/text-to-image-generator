# TextToImage

A full-stack text-to-image app built with React, Express, and the Replicate API.

## Features

- Generate images from text prompts
- View and download generated images
- Prompt history
- Demo fallback when Replicate credit is unavailable

## Tech Stack

- React, CSS
- Node.js, Express
- Replicate Stable Diffusion API

## Setup

Backend:

```bash
cd backend
npm install
cp .env.example .env
npm start
```

Frontend:

```bash
cd frontend
npm install
npm start
```

Open:

```text
http://localhost:3000
```

Create `backend/.env`:

```env
PORT=5000
REPLICATE_API_KEY=your_replicate_api_key
REPLICATE_MODEL=stability-ai/stable-diffusion
REPLICATE_VERSION=db21e45d3f7023abc2a46ee38a23973f6dce16bb082a930b0c49861f96d1e5bf
NODE_ENV=development
```

Live generation requires Replicate credit. Without credit, the app shows a local demo image so the workflow still works.
