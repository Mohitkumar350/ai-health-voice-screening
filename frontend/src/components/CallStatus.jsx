import { useEffect, useState } from "react";

const CALL_STATES = {
  IDLE: "IDLE",
  ACTIVE: "ACTIVE",
  END_REQUESTED: "END_REQUESTED",
  END_CONFIRMATION: "END_CONFIRMATION",
  FINALIZING: "FINALIZING",
  COMPLETED: "COMPLETED",
};

function Screening() {
  const [callState, setCallState] = useState(CALL_STATES.IDLE);

  // AI Voice Function
  const speakAI = (text) => {
    // Stop any previous speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = "en-IN";
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    window.speechSynthesis.speak(utterance);
  };

  // When call becomes ACTIVE
  useEffect(() => {
    if (callState !== CALL_STATES.ACTIVE) {
      return;
    }

    const message = "Hello! I'll help you with a basic health screening today.";

    speakAI(message);

    // Stop voice when component/state changes
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [callState]);

  // Start Call
  const startCall = () => {
    setCallState(CALL_STATES.ACTIVE);
  };

  // Request End Call
  const requestEndCall = () => {
    // Prevent multiple end requests
    if (callState === CALL_STATES.END_CONFIRMATION) {
      return;
    }

    setCallState(CALL_STATES.END_REQUESTED);

    setTimeout(() => {
      setCallState(CALL_STATES.END_CONFIRMATION);
    }, 500);
  };

  return (
    <div className="app">
      {/* HEADER */}
      <header className="header">
        <div className="logo">AI Health Screening</div>

        <div className={`status ${callState.toLowerCase()}`}>
          <span className="status-dot"></span>

          {callState}
        </div>
      </header>

      <main className="screening-container">
        {/* ================= IDLE ================= */}

        {callState === CALL_STATES.IDLE && (
          <section className="welcome-screen">
            <div className="ai-avatar">AI</div>

            <h1>AI Health Screening</h1>

            <p>Have a conversation with our AI screening assistant.</p>

            <button className="start-button" onClick={startCall}>
              Start Call
            </button>

            <span className="helper-text">
              Your call will begin when you press Start Call.
            </span>
          </section>
        )}

        {/* ================= ACTIVE ================= */}

        {callState === CALL_STATES.ACTIVE && (
          <section className="call-screen">
            <div className="ai-avatar large">AI</div>

            <h2>AI Health Assistant</h2>

            <div className="conversation">
              <div className="message ai-message">
                <strong>AI</strong>

                <p>Hello! I'll help you with a basic health screening today.</p>
              </div>
            </div>

            <div className="listening">
              <div className="mic-icon">🎤</div>

              <span>Listening...</span>
            </div>

            <button className="end-button" onClick={requestEndCall}>
              End Call
            </button>
          </section>
        )}

        {/* ================= END REQUESTED ================= */}

        {callState === CALL_STATES.END_REQUESTED && (
          <section className="confirmation-screen">
            <div className="loading-circle"></div>

            <h2>Confirming...</h2>

            <p>
              AI is preparing to confirm whether you'd like to end the
              screening.
            </p>
          </section>
        )}

        {/* ================= END CONFIRMATION ================= */}

        {callState === CALL_STATES.END_CONFIRMATION && (
          <section className="confirmation-screen">
            <div className="ai-avatar">AI</div>

            <h2>Before you end the screening</h2>

            <div className="ai-question">
              "Before I end the screening, is there anything else you'd like to
              mention?"
            </div>

            <div className="listening">
              <div className="mic-icon">🎤</div>

              <span>Listening for your response...</span>
            </div>

            <button className="waiting-button">
              Waiting for confirmation...
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

export default Screening;
