require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const leadRoutes = require("./routes/lead.routes");
const { isBrevoConfigured } = require("./services/brevo.service");

const app = express();

const configuredOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.get("Origin");
  const isLocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "");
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
  const placesConfigured = Boolean(process.env.GOOGLE_PLACES_API_KEY);
  const emailConfigured = isBrevoConfigured();

  res.type("html").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Business Lead Generator API</title>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; box-sizing: border-box; background: #f4f7fb; color: #172033; font: 16px/1.6 system-ui, sans-serif; }
      main { width: min(100%, 640px); padding: 40px; box-sizing: border-box; border: 1px solid #e1e7f0; border-radius: 20px; background: white; box-shadow: 0 16px 48px #17203312; }
      h1 { margin-top: 0; line-height: 1.2; }
      a { color: #245eea; }
      code { padding: 2px 6px; border-radius: 5px; background: #f0f3f8; }
      @media (max-width: 520px) { main { padding: 24px; } }
    </style>
  </head>
  <body>
    <main>
      <h1>Hello, welcome!</h1>
      <p>Business Lead Generator API is running.</p>
      <p><a href="/health">Check API health</a></p>
      <h2>Configuration</h2>
      <ul>
        <li>Google Places: ${placesConfigured ? "configured" : "not configured"}</li>
        <li>Brevo email: ${emailConfigured ? "configured" : "not configured"}</li>
      </ul>
      <p>Configuration status only checks whether environment variables are present; it does not verify provider credentials.</p>
      <h2>API endpoints</h2>
      <ul>
        <li><code>POST /api/find-businesses</code> — search businesses (use <code>sendEmails: false</code> to preview)</li>
        <li><code>POST /api/send-email</code> — send a reviewed email draft</li>
      </ul>
    </main>
  </body>
</html>`);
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
