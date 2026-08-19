const { getScreening, addMessage } = require("./screeningService");
const { HEALTH_SYSTEM_PROMPT } = require("../config/healthPrompt");

const getConversationMessages = (screeningId) => {
  const screening = getScreening(screeningId);

  if (!screening) {
    return null;
  }

  return [
    { role: "system", content: HEALTH_SYSTEM_PROMPT },
    ...screening.messages.map((message) => ({
      role: message.role === "assistant" ? "assistant" : message.role,
      content: message.text,
    })),
  ];
};

const addConversationMessage = (screeningId, role, content) => {
  return addMessage(screeningId, role, content);
};

const getUserMessageCount = (screeningId) => {
  const screening = getScreening(screeningId);

  if (!screening) {
    return 0;
  }

  return screening.messages.filter((message) => message.role === "user").length;
};

module.exports = {
  getConversationMessages,
  addConversationMessage,
  getUserMessageCount,
};
