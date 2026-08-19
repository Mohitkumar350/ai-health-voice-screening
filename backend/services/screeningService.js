// backend/services/screeningService.js

const crypto = require("crypto");

// Temporary in-memory storage.
// No database is used.
const screenings = new Map();

// ==========================================
// SCREENING STATES
// ==========================================

const STATES = {
  ACTIVE: "ACTIVE",
  END_REQUESTED: "END_REQUESTED",
  FINALIZING: "FINALIZING",
  COMPLETED: "COMPLETED",
};

// ==========================================
// CREATE SCREENING
// ==========================================

const createScreening = () => {
  const screeningId = crypto.randomUUID();

  const screening = {
    id: screeningId,

    status: STATES.ACTIVE,

    messages: [
      {
        role: "assistant",
        text: "Hello! I am your AI Health Assistant. How are you feeling today?",
        timestamp: new Date(),
      },
    ],

    createdAt: new Date(),

    endRequestedAt: null,

    completedAt: null,
  };

  screenings.set(screeningId, screening);

  return screening;
};

// ==========================================
// GET SCREENING
// ==========================================

const getScreening = (screeningId) => {
  return screenings.get(screeningId);
};

// ==========================================
// ADD MESSAGE
// ==========================================

const addMessage = (screeningId, role, text) => {
  const screening = screenings.get(screeningId);

  if (!screening) {
    return null;
  }

  screening.messages.push({
    role,
    text,
    timestamp: new Date(),
  });

  return screening;
};

// ==========================================
// REQUEST END
// ==========================================

const requestEnd = (screeningId) => {
  const screening = screenings.get(screeningId);

  if (!screening) {
    return null;
  }

  // Already completed
  if (screening.status === STATES.COMPLETED) {
    return {
      success: false,
      message: "Screening has already been completed.",
      screening,
    };
  }

  // Already finalizing
  if (screening.status === STATES.FINALIZING) {
    return {
      success: false,
      message: "Screening is already being finalized.",
      screening,
    };
  }

  screening.status = STATES.END_REQUESTED;

  screening.endRequestedAt = new Date();

  return {
    success: true,
    message: "End request received. Confirmation required.",
    screening,
  };
};

// ==========================================
// CONFIRM END
// ==========================================

const confirmEnd = (screeningId) => {
  const screening = screenings.get(screeningId);

  if (!screening) {
    return null;
  }

  if (screening.status !== STATES.END_REQUESTED) {
    return {
      success: false,
      message: "Screening is not waiting for end confirmation.",
      screening,
    };
  }

  // Move to FINALIZING
  screening.status = STATES.FINALIZING;

  return {
    success: true,
    message: "Screening finalization started.",
    screening,
  };
};

// ==========================================
// COMPLETE SCREENING
// ==========================================

const completeScreening = (screeningId) => {
  const screening = screenings.get(screeningId);

  if (!screening) {
    return null;
  }

  if (screening.status !== STATES.FINALIZING) {
    return {
      success: false,
      message: "Screening cannot be completed from the current state.",
      screening,
    };
  }

  screening.status = STATES.COMPLETED;

  screening.completedAt = new Date();

  return {
    success: true,
    message: "Screening completed successfully.",
    screening,
  };
};

// ==========================================
// CONTINUE SCREENING
// ==========================================

const continueScreening = (screeningId) => {
  const screening = screenings.get(screeningId);

  if (!screening) {
    return null;
  }

  if (screening.status !== STATES.END_REQUESTED) {
    return {
      success: false,
      message: "Screening is not waiting for confirmation.",
      screening,
    };
  }

  screening.status = STATES.ACTIVE;

  screening.endRequestedAt = null;

  return {
    success: true,
    message: "Screening continued.",
    screening,
  };
};

// ==========================================
// EXPORT
// ==========================================

module.exports = {
  STATES,
  createScreening,
  getScreening,
  addMessage,
  requestEnd,
  confirmEnd,
  completeScreening,
  continueScreening,
};
