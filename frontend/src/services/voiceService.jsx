const speakAI = (text, options = {}) => {
  return new Promise((resolve, reject) => {
    if (!("speechSynthesis" in window)) {
      reject(new Error("Speech synthesis is not supported."));
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = options.lang || "en-IN";
    utterance.rate = options.rate || 0.9;
    utterance.pitch = options.pitch || 1;
    utterance.volume = options.volume || 1;

    utterance.onstart = () => {
      console.log("🔊 AI started speaking");
    };

    utterance.onend = () => {
      console.log("🔊 AI finished speaking");
      resolve();
    };

    utterance.onerror = (event) => {
      console.error("🔊 AI voice error:", event.error);
      reject(new Error(event.error));
    };

    window.speechSynthesis.speak(utterance);
  });
};

const stopAI = () => {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
};

export { speakAI, stopAI };