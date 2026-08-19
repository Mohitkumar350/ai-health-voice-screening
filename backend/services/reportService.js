const { getScreening, STATES } = require("./screeningService");

const getScreeningReport = (screeningId) => {
  const screening = getScreening(screeningId);

  if (!screening) {
    return null;
  }

  if (screening.status !== STATES.COMPLETED) {
    return {
      ready: false,
      message: "The screening report is available after completion.",
    };
  }

  const responses = screening.messages
    .filter((message) => message.role === "user")
    .map((message) => message.text);

  const combinedResponses = responses.join(" ").toLowerCase();
  const urgentTerms = [
    "chest pain",
    "difficulty breathing",
    "shortness of breath",
    "unconscious",
    "severe bleeding",
    "stroke",
  ];
  const urgentConcern = urgentTerms.some((term) =>
    combinedResponses.includes(term),
  );

  return {
    ready: true,
    completedAt: screening.completedAt,
    questionCount: responses.length,
    responses,
    summary:
      responses.length > 0
        ? "Your responses have been recorded for this preliminary screening."
        : "No spoken responses were recorded.",
    recommendation: urgentConcern
      ? "Because you mentioned a potentially serious symptom, seek urgent medical care or contact local emergency services."
      : "Review these results with a qualified healthcare professional if you have ongoing concerns or symptoms.",
    disclaimer:
      "This report is not a diagnosis and does not replace advice from a qualified healthcare professional.",
  };
};

module.exports = { getScreeningReport };
