//src/scanner-api.js

const express = require("express");
const cors = require("cors");
const { fork } = require("child_process");
const path = require("path");

const app = express();
const PORT = 3001;

app.use(cors());

app.get("/api/devices", (req, res) => {
  // ✅ Set SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const scannerPath = path.join(__dirname, "scanner.js");
  const scanner = fork(scannerPath);

  // ✅ Timeout failsafe (60s)
  const timeout = setTimeout(() => {
    console.warn("⏱️ Scanner timed out. Killing process.");
    scanner.kill();
    res.end();
  }, 180000);

  // ✅ Stream each device as it's found
  scanner.on("message", (msg) => {
    console.log("📨 Received from scanner:", msg);

    if (msg.type === "device") {
      res.write(`data: ${JSON.stringify(msg.device)}\n\n`);
    } else if (msg.type === "done") {
      clearTimeout(timeout);
      res.write(`event: done\ndata: {}\n\n`);
      res.end();
      scanner.kill();
    }
  });

  // ✅ Handle scanner exit
  scanner.on("exit", (code) => {
    console.log(`🔚 Scanner exited with code ${code}`);
    clearTimeout(timeout);
    res.end();
  });

  // ✅ Handle scanner errors
  scanner.on("error", (err) => {
    console.error("❌ Scanner process error:", err);
    clearTimeout(timeout);
    res.end();
  });

  // ✅ Handle client disconnect
  req.on("close", () => {
    console.log("🔌 Client disconnected. Killing scanner.");
    clearTimeout(timeout);
    scanner.kill();
    res.end();
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Scanner API running at http://localhost:${PORT}`);
});
