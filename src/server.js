require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const leadRoutes = require("./routes/lead.routes");

const app = express();

const configuredOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.get("Origin");
  const isLocalOrigin = process.env.NODE_ENV !== "production"
    && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "");
  const isAllowedOrigin = origin && (configuredOrigins.includes(origin) || isLocalOrigin);

  if (isAllowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }

  if (req.method === "OPTIONS") {
    return res.sendStatus(isAllowedOrigin ? 204 : 403);
  }

  next();
});

app.use(helmet());
app.use(express.json({ limit: "100kb" }));
app.use("/api", leadRoutes);

app.get("/", (_req, res) => {
  res.json({
    success: true,
    name: "Business Lead Generator API",
    health: "/health",
    endpoints: ["/api/find-businesses", "/api/send-email"]
  });
});

app.get("/health", (_req, res) => res.json({ success: true, status: "ok" }));

app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ success: false, message: "Internal server error" });
});

const port = Number(process.env.PORT || 8001);
if (require.main === module) {
  app.listen(port, () => console.log(`Business Lead Generator running on port ${port}`));
}

module.exports = app;
