const express = require("express");
const cors = require("cors");
const { fork } = require("child_process");
const path = require("path");

const app = express();
const PORT = 3001;

app.use(cors());

app.get("/api/devices", (req, res) => {
  // ✅ Set SSE headers first
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const scannerPath = path.join(__dirname, "src", "network", "scanner.js");
  const scanner = fork(scannerPath);

  // ✅ Stream each device as it's found
  scanner.on("message", (msg) => {
    if (msg.type === "device") {
      res.write(`data: ${JSON.stringify(msg.device)}\n\n`);
    }
  });

  // ✅ End the stream when scanner exits
  scanner.on("exit", () => {
    res.end();
  });

  // ✅ Handle scanner errors
  scanner.on("error", (err) => {
    console.error("Scanner process error:", err);
    res.end();
  });

  // ✅ Handle client disconnect
  req.on("close", () => {
    scanner.kill();
    res.end();
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Scanner API running at http://localhost:${PORT}`);
});
