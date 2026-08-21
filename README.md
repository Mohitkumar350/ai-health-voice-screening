# AI Health Assistant

AI-powered voice health screening with a React frontend, Node.js/Express backend, and Sarvam AI for speech recognition, conversational responses, and text-to-speech.

## Features

- Live browser microphone conversation with the screening agent
- Speech-to-text, AI response generation, and spoken responses
- Structured in-memory screening state and health report flow
- End-call confirmation before finalizing a screening
- Backend-only API key handling

## Requirements

- Node.js 18 or newer
- Chrome or another browser with `MediaRecorder` support
- A Sarvam AI API key

## Setup

Clone the repository, then install dependencies in both applications:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` and set `SARVAM_API_KEY` to your own key. Never commit `.env` or place the key in frontend code.

```powershell
cd ..\frontend
npm install
```

## Run Locally

Start the backend in one terminal:

```powershell
cd backend
npm run dev
```

Start the frontend in a second terminal:

```powershell
cd frontend
npm run dev
```

Open the Vite URL shown in the frontend terminal, normally `http://localhost:5173`.

## Screening Flow

1. Select **Start Screening** and allow microphone access.
2. Speak when the status changes to **Listening**.
3. The backend transcribes the recording, generates the next response, and returns audio for playback.
4. After the screening questions, review the generated health report.
5. Selecting **End Call** starts an AI confirmation step; answering yes finalizes the screening.

## API

- `POST /api/screening/start` creates a screening.
- `POST /api/screening/voice` processes a recorded voice response.
- `POST /api/screening/speech` synthesizes text as speech.
- `POST /api/screening/end-request`, `/end-confirm`, and `/continue` manage end-call confirmation.
- `GET /api/screening/:id` retrieves screening state.

## Validation

```powershell
cd frontend
npm run lint
npm run build
```

The Sarvam API key is required for the live voice flow. Keep credentials private when sharing the public repository.
