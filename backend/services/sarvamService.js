const SARVAM_API_URL = "https://api.sarvam.ai";
const STT_MODEL = "saaras:v3";
const CHAT_MODEL = "sarvam-105b-conversations";
const TTS_MODEL = "bulbul:v3";

const getApiKey = () => {
  const apiKey = process.env.SARVAM_API_KEY?.trim();

  if (!apiKey || apiKey === "YOUR_REAL_KEY" || apiKey === "your_api_key_here") {
    const error = new Error(
      "Set a valid SARVAM_API_KEY in backend/.env before starting the server.",
    );
    error.code = "SARVAM_API_KEY_MISSING";
    throw error;
  }

  return apiKey;
};

const getErrorMessage = (body, fallback) => {
  if (body && typeof body.error === "object") {
    return body.error.message || fallback;
  }

  return body?.error || body?.message || fallback;
};

const sarvamRequest = async (path, options) => {
  let response;

  try {
    response = await fetch(`${SARVAM_API_URL}${path}`, {
      ...options,
      signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    const requestError = new Error("Sarvam API request failed.");
    requestError.code =
      error.name === "TimeoutError" ? "SARVAM_TIMEOUT" : "SARVAM_NETWORK_ERROR";
    throw requestError;
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(
      getErrorMessage(body, "Sarvam API request failed."),
    );
    error.status = response.status;
    error.code =
      response.status === 403
        ? "SARVAM_AUTH_ERROR"
        : response.status === 429
          ? "SARVAM_RATE_LIMIT"
          : "SARVAM_API_ERROR";
    throw error;
  }

  return body;
};

const speechToText = async ({ buffer, mimeType = "audio/webm" }) => {
  if (!buffer || buffer.length === 0) {
    throw new Error("Audio recording is empty.");
  }

  const form = new FormData();
  const extension = mimeType.includes("wav")
    ? "wav"
    : mimeType.includes("mp4")
      ? "m4a"
      : "webm";
  form.append(
    "file",
    new Blob([buffer], { type: mimeType }),
    `recording.${extension}`,
  );
  form.append("model", STT_MODEL);
  form.append("mode", "transcribe");

  const response = await sarvamRequest("/speech-to-text", {
    method: "POST",
    headers: { "api-subscription-key": getApiKey() },
    body: form,
  });

  if (!response?.transcript) {
    throw new Error("Sarvam returned an empty transcript.");
  }

  return response.transcript.trim();
};

const generateAIResponse = async ({ messages }) => {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error("Conversation messages are required.");
  }

  const response = await sarvamRequest("/v1/chat/completions", {
    method: "POST",
    headers: {
      "api-subscription-key": getApiKey(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages,
      max_tokens: 300,
      reasoning_effort: null,
      temperature: 0.3,
    }),
  });

  const content = response?.choices?.[0]?.message?.content;

  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Sarvam returned an empty AI response.");
  }

  return content.trim();
};

const textToSpeech = async (text, options = {}) => {
  if (!text || text.length > 2500) {
    throw new Error("TTS text must contain between 1 and 2500 characters.");
  }

  const response = await sarvamRequest("/text-to-speech", {
    method: "POST",
    headers: {
      "api-subscription-key": getApiKey(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      model: TTS_MODEL,
      language_code: options.languageCode || "en-IN",
      speaker: options.speaker || "shubh",
      speech_sample_rate: options.sampleRate || 24000,
    }),
  });

  const audio = response?.audios?.[0];

  if (typeof audio !== "string" || !audio) {
    throw new Error("Sarvam returned no audio.");
  }

  return audio;
};

module.exports = {
  speechToText,
  generateAIResponse,
  textToSpeech,
};
