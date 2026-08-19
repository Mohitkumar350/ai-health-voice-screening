const DEFAULT_API_URL = "http://localhost:5000/api/screening";

const getApiUrl = () => import.meta.env.VITE_API_URL || DEFAULT_API_URL;

let activeAudio = null;

export const isSpeechSupported = () => {
  return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
};

export const startListening = ({
  onResult,
  onStart,
  onEnd,
  onError,
  language = "en-IN",
  screeningId,
  phase = "conversation",
} = {}) => {
  if (!isSpeechSupported()) {
    onError?.("not-supported");
    return null;
  }

  let recorder;
  let stream;
  let audioContext;
  let animationFrame;
  let speechStarted = false;
  let lastSoundAt = 0;
  let stopped = false;
  const chunks = [];

  const cleanup = () => {
    window.cancelAnimationFrame(animationFrame);
    audioContext?.close();
    audioContext = null;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    onEnd?.();
  };

  const controller = {
    stop: () => {
      stopped = true;
      if (recorder?.state === "recording") {
        recorder.stop();
      } else {
        cleanup();
      }
    },
  };

  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((mediaStream) => {
      if (stopped) {
        mediaStream.getTracks().forEach((track) => track.stop());
        return;
      }

      stream = mediaStream;
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";

      recorder = new MediaRecorder(stream, { mimeType });
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstart = () => onStart?.();
      recorder.onerror = () => onError?.("audio-capture");
      recorder.onstop = async () => {
        if (stopped) {
          cleanup();
          return;
        }

        try {
          const blob = new Blob(chunks, { type: mimeType });
          const form = new FormData();
          form.append("screeningId", screeningId);
          form.append("phase", phase);
          form.append("language", language);
          form.append("audio", blob, "recording.webm");

          const response = await fetch(`${getApiUrl()}/voice`, {
            method: "POST",
            body: form,
          });
          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || "Voice processing failed.");
          }

          onResult?.(data.transcript, data);
        } catch (error) {
          onError?.("backend-error", error);
        } finally {
          cleanup();
        }
      };

      audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      const source = audioContext.createMediaStreamSource(stream);
      const samples = new Uint8Array(analyser.fftSize);
      source.connect(analyser);
      const startedAt = Date.now();

      const detectSpeechEnd = () => {
        if (!recorder || recorder.state !== "recording") return;

        analyser.getByteTimeDomainData(samples);
        let total = 0;
        for (const sample of samples) {
          const amplitude = (sample - 128) / 128;
          total += amplitude * amplitude;
        }

        const volume = Math.sqrt(total / samples.length);
        if (volume > 0.02) {
          speechStarted = true;
          lastSoundAt = Date.now();
        }

        const silentLongEnough =
          speechStarted && Date.now() - lastSoundAt > 900;
        const recordingTooLong = Date.now() - startedAt > 20000;
        if (silentLongEnough || recordingTooLong) {
          recorder.stop();
          return;
        }

        animationFrame = window.requestAnimationFrame(detectSpeechEnd);
      };

      recorder.start();
      lastSoundAt = Date.now();
      animationFrame = window.requestAnimationFrame(detectSpeechEnd);
    })
    .catch((error) => {
      onError?.(
        error.name === "NotAllowedError" ? "not-allowed" : "audio-capture",
        error,
      );
      cleanup();
    });

  return controller;
};

export const stopListening = (recognition) => {
  recognition?.stop?.();
};

export const speakText = async (text, onStart, onEnd) => {
  if (!text) {
    onEnd?.();
    return;
  }

  stopSpeaking();
  onStart?.();

  try {
    const response = await fetch(`${getApiUrl()}/speech`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const data = await response.json();

    if (!response.ok || !data.audio) {
      throw new Error(data.message || "TTS request failed.");
    }

    await playAudio(data.audio);
  } catch (error) {
    console.error("TTS error:", error);
  } finally {
    onEnd?.();
  }
};

export const playAudio = (base64Audio) => {
  return new Promise((resolve, reject) => {
    stopSpeaking();
    activeAudio = new Audio(`data:audio/wav;base64,${base64Audio}`);
    activeAudio.onended = () => {
      activeAudio = null;
      resolve();
    };
    activeAudio.onerror = (error) => {
      activeAudio = null;
      reject(error);
    };
    activeAudio.play().catch(reject);
  });
};

export const stopSpeaking = () => {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
};
