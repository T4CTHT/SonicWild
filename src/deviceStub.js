//src/deviceStub.js


const { log } = require("./logger");

function stubDeviceInfo(ip) {
  const mockInfo = {
    ip,
    board: "Raspberry Pi",
    os: "Raspbian",
    uptime: "3 days",
    lastSync: "2025-08-19T22:10:00Z"
  };
  log(`📦 [${ip}] Device Info: ${JSON.stringify(mockInfo)}`);
}

module.exports = { stubDeviceInfo };
