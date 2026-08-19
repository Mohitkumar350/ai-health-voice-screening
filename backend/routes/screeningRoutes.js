// backend/routes/screeningRoutes.js

const express = require("express");
const multer = require("multer");

const {
  startScreening,
  processMessage,
  voiceMessage,
  synthesizeSpeech,
  endRequest,
  endConfirm,
  continueCall,
  getScreeningStatus,
  getReport,
} = require("../controllers/screeningControllers");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const router = express.Router();

// Start call
router.post("/start", startScreening);

// User voice/message
router.post("/message", processMessage);

router.post("/voice", upload.single("audio"), voiceMessage);

router.post("/speech", synthesizeSpeech);

// User clicks End Call
router.post("/end-request", endRequest);

// User confirms YES
router.post("/end-confirm", endConfirm);

// User says NO
router.post("/continue", continueCall);

router.get("/:id/report", getReport);

// Get current state
router.get("/:id", getScreeningStatus);

module.exports = router;
