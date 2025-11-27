// src/utils/logger.js
const fs = require("fs");
const path = require("path");

function logEvent(ip, status, details = "") {
  const logPath = path.join(__dirname, "..", "network", "scan.log");
  const entry = `${new Date().toISOString()} | ${ip} | ${status} | ${details}\n`;
  fs.appendFileSync(logPath, entry);
}

module.exports = { logEvent };
