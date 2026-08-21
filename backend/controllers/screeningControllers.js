// backend/controllers/screeningController.js

const {
  createScreening,
  getScreening,
  requestEnd,
  confirmEnd,
  completeScreening,
  continueScreening,
  STATES,
} = require("../services/screeningService");
const {
  getConversationMessages,
  addConversationMessage,
  getUserMessageCount,
} = require("../services/conversationService");
const {
  speechToText,
  generateAIResponse,
  textToSpeech,
} = require("../services/sarvamService");
const { getScreeningReport } = require("../services/reportService");

// ==========================================
// START SCREENING
// ==========================================

const startScreening = (req, res) => {
  try {
    const screening = createScreening();

    res.status(201).json({
      success: true,

      message: "Screening started successfully.",

      screening: {
        id: screening.id,
        status: screening.status,
        message: screening.messages[0].text,
      },
    });
  } catch (error) {
    console.error("Start screening error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to start screening.",
    });
  }
};

// ==========================================
// USER MESSAGE
// ==========================================

const processMessage = async (req, res) => {
  try {
    const { screeningId, message } = req.body;

    if (!screeningId || !message) {
      return res.status(400).json({
        success: false,
        message: "screeningId and message are required.",
      });
    }

    const screening = getScreening(screeningId);

    if (!screening) {
      return res.status(404).json({
        success: false,
        message: "Screening not found.",
      });
    }

    if (screening.status !== STATES.ACTIVE) {
      return res.status(400).json({
        success: false,
        message: `Cannot send message while screening is ${screening.status}.`,
      });
    }

    addConversationMessage(screeningId, "user", message);
    const aiResponse = await generateAIResponse({
      messages: getConversationMessages(screeningId),
    });
    addConversationMessage(screeningId, "assistant", aiResponse);

    res.json({
      success: true,

      status: screening.status,

      userMessage: message,

      aiMessage: aiResponse,
    });
  } catch (error) {
    console.error("Message processing error:", error.code || error.message);

    const isSarvamConfigurationError =
      error.code === "SARVAM_API_KEY_MISSING" ||
      error.code === "SARVAM_AUTH_ERROR";

    return res
      .status(isSarvamConfigurationError ? 503 : error.status || 502)
      .json({
        success: false,
        message: isSarvamConfigurationError
          ? "The Sarvam AI service is not configured correctly. Set a valid SARVAM_API_KEY in backend/.env and restart the backend."
          : "I could not process the message right now. Please try again.",
      });
  }
};

const voiceMessage = async (req, res) => {
  const { screeningId, phase = "conversation" } = req.body;

  if (!screeningId || !req.file) {
    return res.status(400).json({
      success: false,
      message: "screeningId and audio are required.",
    });
  }

  const screening = getScreening(screeningId);

  if (!screening) {
    return res
      .status(404)
      .json({ success: false, message: "Screening not found." });
  }

  try {
    const transcript = await speechToText({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });

    if (phase === "confirmation") {
      return res.json({ success: true, screeningId, transcript });
    }

    if (screening.status !== STATES.ACTIVE) {
      return res.status(400).json({
        success: false,
        message: `Cannot process voice while screening is ${screening.status}.`,
      });
    }

    addConversationMessage(screeningId, "user", transcript);
    const response =
      getUserMessageCount(screeningId) >= 5
        ? "Thank you for answering those five screening questions. The preliminary health screening is complete."
        : await generateAIResponse({
            messages: getConversationMessages(screeningId),
          });
    addConversationMessage(screeningId, "assistant", response);
    const audio = await textToSpeech(response);

    return res.json({
      success: true,
      screeningId,
      transcript,
      response,
      audio,
    });
  } catch (error) {
    console.error("Voice processing error:", error.code || error.message);

    const status =
      error.status === 429
        ? 429
        : error.code === "SARVAM_API_KEY_MISSING" ||
            error.code === "SARVAM_AUTH_ERROR"
          ? 503
          : 502;
    return res.status(status).json({
      success: false,
      message:
        error.code === "SARVAM_AUTH_ERROR" ||
        error.code === "SARVAM_API_KEY_MISSING"
          ? "The Sarvam AI service is not configured correctly. Please check the backend API key."
          : "I could not process your voice response right now. Please try again.",
    });
  }
};

const synthesizeSpeech = async (req, res) => {
  const { text } = req.body;

  if (typeof text !== "string" || !text.trim()) {
    return res
      .status(400)
      .json({ success: false, message: "text is required." });
  }

  try {
    const audio = await textToSpeech(text.trim());
    return res.json({ success: true, audio });
  } catch (error) {
    console.error("TTS processing error:", error.code || error.message);
    return res
      .status(
        error.status === 429 ||
          error.code === "SARVAM_AUTH_ERROR" ||
          error.code === "SARVAM_API_KEY_MISSING"
          ? 503
          : 502,
      )
      .json({
        success: false,
        message:
          error.code === "SARVAM_AUTH_ERROR" ||
          error.code === "SARVAM_API_KEY_MISSING"
            ? "The Sarvam AI service is not configured correctly. Please check the backend API key."
            : "Your response is ready, but I could not create the voice response.",
      });
  }
};

// ==========================================
// END REQUEST
// ==========================================

const endRequest = (req, res) => {
  try {
    const { screeningId } = req.body;

    if (!screeningId) {
      return res.status(400).json({
        success: false,
        message: "screeningId is required.",
      });
    }

    const result = requestEnd(screeningId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Screening not found.",
      });
    }

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json({
      success: true,

      status: result.screening.status,

      message: "Please confirm if you want to end the screening.",
    });
  } catch (error) {
    console.error("End request error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to request end.",
    });
  }
};

// ==========================================
// CONFIRM END
// ==========================================

const endConfirm = (req, res) => {
  try {
    const { screeningId } = req.body;

    if (!screeningId) {
      return res.status(400).json({
        success: false,
        message: "screeningId is required.",
      });
    }

    const result = confirmEnd(screeningId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Screening not found.",
      });
    }

    if (!result.success) {
      return res.status(400).json(result);
    }

    // Finalization simulation
    setTimeout(() => {
      completeScreening(screeningId);

      console.log("✅ Screening completed:", screeningId);
    }, 1500);

    res.json({
      success: true,

      status: STATES.FINALIZING,

      message: "Screening is being finalized.",
    });
  } catch (error) {
    console.error("Confirm end error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to confirm end.",
    });
  }
};

// ==========================================
// CONTINUE
// ==========================================

const continueCall = (req, res) => {
  try {
    const { screeningId } = req.body;

    if (!screeningId) {
      return res.status(400).json({
        success: false,
        message: "screeningId is required.",
      });
    }

    const result = continueScreening(screeningId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Screening not found.",
      });
    }

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json({
      success: true,

      status: STATES.ACTIVE,

      message: "Screening continued successfully.",
    });
  } catch (error) {
    console.error("Continue error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to continue screening.",
    });
  }
};

// ==========================================
// GET SCREENING
// ==========================================

const getScreeningStatus = (req, res) => {
  try {
    const screening = getScreening(req.params.id);

    if (!screening) {
      return res.status(404).json({
        success: false,
        message: "Screening not found.",
      });
    }

    res.json({
      success: true,
      screening,
    });
  } catch (error) {
    console.error("Get screening error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to get screening.",
    });
  }
};

const getReport = (req, res) => {
  try {
    const report = getScreeningReport(req.params.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Screening not found.",
      });
    }

    if (!report.ready) {
      return res.status(409).json({
        success: false,
        message: report.message,
      });
    }

    return res.json({ success: true, report });
  } catch (error) {
    console.error("Get report error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not create the screening report.",
    });
  }
};

module.exports = {
  startScreening,
  processMessage,
  voiceMessage,
  synthesizeSpeech,
  endRequest,
  endConfirm,
  continueCall,
  getScreeningStatus,
  getReport,
};
