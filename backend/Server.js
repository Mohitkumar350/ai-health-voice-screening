require("dotenv").config();

const express = require("express");
const cors = require("cors");

const screeningRoutes = require("./routes/screeningRoutes");

const app = express();

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  }),
);

app.use(express.json());

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/", (req, res) => {
  res.json({
    success: true,

    message: "AI Health Assistant API is running.",
  });
});

// ==========================================
// SCREENING API
// ==========================================

app.use("/api/screening", screeningRoutes);

// ==========================================
// 404
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

// ==========================================
// SERVER
// ==========================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 AI Health Assistant API running on http://localhost:${PORT}`);
});
