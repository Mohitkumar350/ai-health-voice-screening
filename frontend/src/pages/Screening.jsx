import { useEffect, useRef, useState } from "react";

import {
  isSpeechSupported,
  startListening,
  stopListening,
  speakText,
  playAudio,
  stopSpeaking,
} from "../services/speechService";

import HealthReport from "../components/HealthReport";

import "./Screening.css";

// ======================================================
// BACKEND API
// ======================================================

const API_URL = "http://localhost:5000/api/screening";

// ======================================================
// COMPONENT
// ======================================================

function Screening() {
  // ----------------------------------------------------
  // STATE
  // ----------------------------------------------------

  const [callState, setCallState] = useState("IDLE");

  const [transcript, setTranscript] = useState("");

  const [aiMessage, setAiMessage] = useState(
    "Hello! I am your AI Health Assistant.",
  );

  const [, setScreeningId] = useState(null);

  const [screeningReport, setScreeningReport] = useState(null);

  const [isReportOpen, setIsReportOpen] = useState(false);

  // ----------------------------------------------------
  // REFS
  // ----------------------------------------------------

  const recognitionRef = useRef(null);

  const screeningIdRef = useRef(null);

  const responseHandledRef = useRef(false);

  const screeningStepRef = useRef(0);

  const recognitionRetryRef = useRef(0);

  const loadScreeningReport = async (attempt = 0) => {
    if (!screeningIdRef.current) {
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/${screeningIdRef.current}/report`,
      );
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 409 && attempt < 5) {
          window.setTimeout(() => loadScreeningReport(attempt + 1), 500);
          return;
        }

        throw new Error(data.message || "Could not load report.");
      }

      setScreeningReport(data.report);
    } catch (error) {
      console.error("Report loading error:", error);
      setAiMessage(
        "Your screening is complete, but the report is not available yet.",
      );
    }
  };

  // ====================================================
  // START SCREENING API
  // ====================================================

  const createBackendScreening = async () => {
    try {
      console.log("🌐 Starting backend screening...");

      const response = await fetch(`${API_URL}/start`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to start screening");
      }

      console.log("✅ BACKEND SCREENING CREATED:", data);

      setScreeningId(data.screening.id);
      screeningIdRef.current = data.screening.id;

      return data.screening.id;
    } catch (error) {
      console.error("❌ Backend start error:", error);

      return null;
    }
  };

  // ====================================================
  // REQUEST END API
  // ====================================================

  const requestEndFromBackend = async () => {
    if (!screeningIdRef.current) {
      console.log("⚠️ No screening ID for end request.");

      return false;
    }

    try {
      console.log("📤 Sending END REQUEST to backend...");

      const response = await fetch(`${API_URL}/end-request`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          screeningId: screeningIdRef.current,
        }),
      });

      const data = await response.json();

      console.log("📥 END REQUEST RESPONSE:", data);

      if (!response.ok) {
        throw new Error(data.message || "End request failed");
      }

      return true;
    } catch (error) {
      console.error("❌ End request API error:", error);

      return false;
    }
  };

  // ====================================================
  // CONFIRM END API
  // ====================================================

  const confirmEndFromBackend = async () => {
    if (!screeningIdRef.current) {
      console.log("⚠️ No screening ID for confirmation.");

      return false;
    }

    try {
      console.log("📤 Sending END CONFIRMATION...");

      const response = await fetch(`${API_URL}/end-confirm`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          screeningId: screeningIdRef.current,
        }),
      });

      const data = await response.json();

      console.log("📥 END CONFIRM RESPONSE:", data);

      if (!response.ok) {
        throw new Error(data.message || "End confirmation failed");
      }

      return true;
    } catch (error) {
      console.error("❌ End confirmation API error:", error);

      return false;
    }
  };

  // ====================================================
  // CONTINUE API
  // ====================================================

  const continueFromBackend = async () => {
    if (!screeningIdRef.current) {
      console.log("⚠️ No screening ID for continue.");

      return false;
    }

    try {
      console.log("📤 Sending CONTINUE request...");

      const response = await fetch(`${API_URL}/continue`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          screeningId: screeningIdRef.current,
        }),
      });

      const data = await response.json();

      console.log("📥 CONTINUE RESPONSE:", data);

      if (!response.ok) {
        throw new Error(data.message || "Continue request failed");
      }

      return true;
    } catch (error) {
      console.error("❌ Continue API error:", error);

      return false;
    }
  };

  // ====================================================
  // START USER LISTENING
  // ====================================================

  const startUserListening = () => {
    stopListening(recognitionRef.current);

    recognitionRef.current = null;

    responseHandledRef.current = false;

    setCallState("LISTENING");

    recognitionRef.current = startListening({
      language: "en-IN",
      screeningId: screeningIdRef.current,

      // ----------------------------------------------
      // START
      // ----------------------------------------------

      onStart: () => {
        console.log("🎙️ USER LISTENING");

        setCallState("LISTENING");
      },

      // ----------------------------------------------
      // RESULT
      // ----------------------------------------------

      onResult: async (text, data) => {
        if (responseHandledRef.current) {
          return;
        }

        responseHandledRef.current = true;

        recognitionRetryRef.current = 0;

        stopListening(recognitionRef.current);

        recognitionRef.current = null;

        console.log("👤 USER SAID:", text);

        setTranscript(text);

        handleUserResponse(data);
      },

      // ----------------------------------------------
      // END
      // ----------------------------------------------

      onEnd: () => {
        console.log("🛑 Listening ended");

        if (!responseHandledRef.current && recognitionRetryRef.current < 3) {
          recognitionRetryRef.current += 1;

          setAiMessage("I did not hear an answer. Please try speaking again.");

          window.setTimeout(() => {
            if (!responseHandledRef.current) {
              startUserListening();
            }
          }, 500);
        }
      },

      // ----------------------------------------------
      // ERROR
      // ----------------------------------------------

      onError: (error) => {
        console.log("❌ Speech error:", error);

        setAiMessage(
          error === "not-allowed"
            ? "Microphone access is blocked. Please allow microphone access in your browser and try again."
            : error === "backend-error"
              ? "I am having trouble processing that right now. Please try again."
              : "I could not hear you clearly. Please try again.",
        );

        setCallState("ACTIVE");
      },
    });
  };

  // ====================================================
  // START CALL
  // ====================================================

  const handleStartCall = async () => {
    if (!isSpeechSupported()) {
      alert("Please use Google Chrome for voice screening.");

      return;
    }

    console.log("📞 STARTING HEALTH SCREENING");

    // ----------------------------------------------
    // Create backend screening
    // ----------------------------------------------

    const id = await createBackendScreening();

    if (!id) {
      alert(
        "Could not connect to the screening server. Please make sure the backend is running.",
      );

      return;
    }

    // ----------------------------------------------
    // Reset frontend state
    // ----------------------------------------------

    setCallState("ACTIVE");

    setTranscript("");

    screeningStepRef.current = 0;

    recognitionRetryRef.current = 0;

    const message =
      "Hello! I am your AI Health Assistant. I will ask you a few health screening questions. How are you feeling today?";

    setAiMessage(message);

    speakText(message, null, () => {
      startUserListening();
    });
  };

  // ====================================================
  // HANDLE USER RESPONSE
  // ====================================================

  const handleUserResponse = (data) => {
    screeningStepRef.current += 1;

    const response = data.response;

    setAiMessage(response);

    setCallState("AI_SPEAKING");

    playAudio(data.audio)
      .catch(() => {
        setAiMessage(
          "Your response is ready, but I could not play the voice response.",
        );
      })
      .finally(() => startUserListening());
  };

  // ====================================================
  // END CALL
  // ====================================================

  const handleEndCall = async () => {
    console.log("📞 END CALL CLICKED");

    // ----------------------------------------------
    // Tell backend
    // ----------------------------------------------

    const success = await requestEndFromBackend();

    if (!success) {
      setAiMessage(
        "I could not connect to the screening server. Please try again.",
      );

      return;
    }

    // ----------------------------------------------
    // Stop microphone
    // ----------------------------------------------

    stopListening(recognitionRef.current);

    recognitionRef.current = null;

    responseHandledRef.current = true;

    // ----------------------------------------------
    // Stop AI
    // ----------------------------------------------

    stopSpeaking();

    // ----------------------------------------------
    // Clear previous answer
    // ----------------------------------------------

    setTranscript("");

    // ----------------------------------------------
    // State
    // ----------------------------------------------

    setCallState("END_REQUESTED");

    const confirmationMessage =
      "Before ending the health screening, can you confirm that you want to end this call?";

    setAiMessage(confirmationMessage);

    // ----------------------------------------------
    // Speak confirmation
    // ----------------------------------------------

    speakText(
      confirmationMessage,

      () => {
        console.log("🔊 Confirmation question speaking...");
      },

      () => {
        console.log("🔊 Confirmation question finished.");

        startEndConfirmationListening();
      },
    );
  };

  // ====================================================
  // CONFIRMATION LISTENER
  // ====================================================

  const startEndConfirmationListening = () => {
    console.log("🎯 STARTING YES / NO LISTENER");

    stopListening(recognitionRef.current);
    recognitionRef.current = null;

    setTranscript("");

    responseHandledRef.current = false;
    recognitionRetryRef.current = 0;

    setCallState("WAITING_CONFIRMATION");

    recognitionRef.current = startListening({
      language: "en-IN",
      screeningId: screeningIdRef.current,
      phase: "confirmation",

      // ------------------------------------------
      // START
      // ------------------------------------------

      onStart: () => {
        console.log("🎙️ YES / NO LISTENER ACTIVE");

        setCallState("WAITING_CONFIRMATION");
      },

      // ------------------------------------------
      // RESULT
      // ------------------------------------------

      onResult: async (text) => {
        console.log("✅ CONFIRMATION ANSWER:", text);

        if (responseHandledRef.current) {
          return;
        }

        responseHandledRef.current = true;

        stopListening(recognitionRef.current);
        recognitionRef.current = null;

        const answer = text.toLowerCase().trim();

        setTranscript(text);

        // ----------------------------------------
        // YES
        // ----------------------------------------

        if (
          answer === "yes" ||
          answer.includes("yes") ||
          answer === "yeah" ||
          answer.includes("yeah") ||
          answer === "yep" ||
          answer.includes("yep") ||
          answer.includes("end the call") ||
          answer.includes("end call") ||
          answer.includes("please end")
        ) {
          console.log("✅ USER CONFIRMED END");

          await confirmEndCall();

          return;
        }

        // ----------------------------------------
        // NO
        // ----------------------------------------

        if (
          answer === "no" ||
          answer.includes("no") ||
          answer === "nope" ||
          answer.includes("nope") ||
          answer.includes("continue") ||
          answer.includes("keep going")
        ) {
          console.log("🔄 USER WANTS TO CONTINUE");

          await continueCall();

          return;
        }

        // ----------------------------------------
        // UNKNOWN
        // ----------------------------------------

        console.log("❓ UNKNOWN CONFIRMATION:", answer);

        askConfirmationAgain();
      },

      // ------------------------------------------
      // END
      // ------------------------------------------

      onEnd: () => {
        console.log("🛑 YES / NO LISTENER ENDED");

        if (!responseHandledRef.current && recognitionRetryRef.current < 3) {
          recognitionRetryRef.current += 1;

          window.setTimeout(() => {
            if (!responseHandledRef.current) {
              startEndConfirmationListening();
            }
          }, 500);
        }
      },

      // ------------------------------------------
      // ERROR
      // ------------------------------------------

      onError: (error) => {
        console.error("❌ YES / NO LISTENER ERROR:", error);

        setAiMessage(
          error === "not-allowed"
            ? "Microphone access is blocked. Please allow microphone access and try again."
            : "I could not hear your confirmation. Please say yes or no.",
        );
      },
    });
  };

  // ====================================================
  // CONFIRM END CALL
  // ====================================================

  const confirmEndCall = async () => {
    console.log("🛑 END CONFIRMED");

    // ----------------------------------------------
    // Backend
    // ----------------------------------------------

    const success = await confirmEndFromBackend();

    if (!success) {
      setAiMessage(
        "I could not confirm the end of the screening. Please try again.",
      );

      return;
    }

    // ----------------------------------------------
    // Stop microphone
    // ----------------------------------------------

    stopListening(recognitionRef.current);

    recognitionRef.current = null;

    // ----------------------------------------------
    // Stop AI
    // ----------------------------------------------

    stopSpeaking();

    // ----------------------------------------------
    // Finalizing
    // ----------------------------------------------

    setCallState("FINALIZING");

    const message = "Thank you. I am finalizing your health screening.";

    setAiMessage(message);

    speakText(
      message,

      null,

      () => {
        setTimeout(() => {
          console.log("✅ SCREENING COMPLETED");

          setCallState("COMPLETED");

          setAiMessage(
            "Your health screening has been completed successfully.",
          );

          loadScreeningReport();
        }, 1000);
      },
    );
  };

  // ====================================================
  // CONTINUE CALL
  // ====================================================

  const continueCall = async () => {
    console.log("🔄 SCREENING CONTINUING");

    // ----------------------------------------------
    // Backend
    // ----------------------------------------------

    const success = await continueFromBackend();

    if (!success) {
      setAiMessage(
        "I could not connect to the screening server. Please try again.",
      );

      return;
    }

    // ----------------------------------------------
    // Stop microphone
    // ----------------------------------------------

    stopListening(recognitionRef.current);

    recognitionRef.current = null;

    responseHandledRef.current = true;

    recognitionRetryRef.current = 0;

    // ----------------------------------------------
    // Continue from screening
    // ----------------------------------------------

    screeningStepRef.current = 3;

    stopSpeaking();

    setTranscript("");

    setCallState("ACTIVE");

    const message =
      "Okay, we will continue the health screening. Do you have any other symptoms you would like to tell me about?";

    setAiMessage(message);

    speakText(
      message,

      null,

      () => {
        startUserListening();
      },
    );
  };

  // ====================================================
  // ASK CONFIRMATION AGAIN
  // ====================================================

  const askConfirmationAgain = () => {
    const message =
      "Please say yes if you want to end the call, or no if you want to continue.";

    setTranscript("");

    setAiMessage(message);

    setCallState("WAITING_CONFIRMATION");

    speakText(
      message,

      null,

      () => {
        startEndConfirmationListening();
      },
    );
  };

  // ====================================================
  // CLEANUP
  // ====================================================

  useEffect(() => {
    return () => {
      stopListening(recognitionRef.current);

      stopSpeaking();
    };
  }, []);

  // ====================================================
  // UI
  // ====================================================

  return (
    <div className="screening-page">
      {/* Background */}

      <div className="background-circle circle-one"></div>

      <div className="background-circle circle-two"></div>

      <div className="screening-container">
        {/* Header */}

        <div className="screening-header">
          <div className="health-logo">
            <span>✚</span>
          </div>

          <div className="header-copy">
            <p className="header-kicker">PERSONAL HEALTH CHECK-IN</p>
            <h1>AI Health Assistant</h1>

            <p>AI-powered health screening</p>
          </div>

          <div className="header-meta" aria-label="Session information">
            <span className="secure-mark">●</span>
            Private session
          </div>
        </div>

        {/* Main Card */}

        <div className="screening-card">
          {/* AI Avatar */}

          <div className="avatar-section">
            <div
              className={`ai-avatar ${
                callState === "LISTENING"
                  ? "listening"
                  : callState === "AI_SPEAKING"
                    ? "speaking"
                    : ""
              }`}
            >
              <div className="avatar-icon">AI</div>
            </div>

            <div className="status-wrapper">
              <span className={`status-dot ${callState.toLowerCase()}`}></span>

              <span className="status-text">
                {callState === "IDLE" && "Ready"}

                {callState === "ACTIVE" && "Call Active"}

                {callState === "LISTENING" && "Listening..."}

                {callState === "AI_SPEAKING" && "AI Speaking..."}

                {callState === "END_REQUESTED" && "Ending Call..."}

                {callState === "WAITING_CONFIRMATION" &&
                  "Waiting for confirmation"}

                {callState === "FINALIZING" && "Finalizing..."}

                {callState === "COMPLETED" && "Completed"}
              </span>
            </div>

            {callState !== "IDLE" && callState !== "COMPLETED" && (
              <p className="session-note">Up to five focused questions</p>
            )}
          </div>

          {/* AI Message */}

          <div className="message-box">
            <div className="message-label">
              <span className="message-icon">AI</span>

              <span>AI Health Assistant</span>
            </div>

            <p className="ai-message">{aiMessage}</p>
          </div>

          {/* User Transcript */}

          {transcript && (
            <div className="user-message">
              <div className="message-label">
                <span className="user-icon">You</span>

                <span>Your response</span>
              </div>

              <p>"{transcript}"</p>
            </div>
          )}

          {/* Confirmation */}

          {callState === "WAITING_CONFIRMATION" && (
            <div className="confirmation-box">
              <div className="confirmation-icon">?</div>

              <div>
                <h3>End this screening?</h3>

                <p>
                  Say <strong>"Yes"</strong> to finish or <strong>"No"</strong>{" "}
                  to continue.
                </p>
              </div>
            </div>
          )}

          {/* Controls */}

          <div className="controls">
            {callState === "IDLE" && (
              <button className="start-button" onClick={handleStartCall}>
                <span>🎙</span>
                Start Screening
              </button>
            )}

            {callState !== "IDLE" &&
              callState !== "COMPLETED" &&
              callState !== "FINALIZING" &&
              callState !== "WAITING_CONFIRMATION" &&
              callState !== "END_REQUESTED" && (
                <button className="end-button" onClick={handleEndCall}>
                  <span>☎</span>
                  End Call
                </button>
              )}
          </div>

          {/* Finalizing */}

          {callState === "FINALIZING" && (
            <div className="finalizing">
              <div className="loader"></div>

              <p>Finalizing your health screening...</p>
            </div>
          )}

          {/* Completed */}

          {callState === "COMPLETED" && (
            <div className="completed">
              <div className="success-icon">✓</div>

              <h2>Screening Completed</h2>

              <p>Your health screening has been completed successfully.</p>

              <button
                className="report-button"
                type="button"
                disabled={!screeningReport}
                onClick={() => setIsReportOpen(true)}
              >
                <span aria-hidden="true">▣</span>
                {screeningReport
                  ? "View Screening Report"
                  : "Preparing Report..."}
              </button>

              {isReportOpen && screeningReport && (
                <div
                  className="report-modal-backdrop"
                  role="presentation"
                  onMouseDown={(event) => {
                    if (event.target === event.currentTarget) {
                      setIsReportOpen(false);
                    }
                  }}
                >
                  <div
                    className="report-modal"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="health-report-title"
                  >
                    <button
                      className="report-close-button"
                      type="button"
                      aria-label="Close screening report"
                      onClick={() => setIsReportOpen(false)}
                    >
                      ×
                    </button>
                    <HealthReport report={screeningReport} />
                  </div>
                </div>
              )}

              <button
                className="new-screening-button"
                onClick={() => {
                  setCallState("IDLE");

                  setTranscript("");

                  setScreeningReport(null);

                  setIsReportOpen(false);

                  setScreeningId(null);
                  screeningIdRef.current = null;

                  screeningStepRef.current = 0;

                  setAiMessage("Hello! I am your AI Health Assistant.");
                }}
              >
                Start New Screening
              </button>
            </div>
          )}
        </div>

        {/* Footer */}

        <div className="screening-footer">
          <span>🔒</span>
          Your conversation is private and secure
        </div>
      </div>
    </div>
  );
}

export default Screening;
