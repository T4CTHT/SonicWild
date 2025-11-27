//src/ping.js


const { exec } = require("child_process");

function pingIP(ip, count = 1, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      //console.warn(`⏱️ Ping timeout for ${ip}`);
      resolve(false);
    }, timeoutMs);

    exec(`ping -n ${count} -w ${timeoutMs} ${ip}`, (error, stdout) => {
      clearTimeout(timer);
      if (error) return resolve(false);
      resolve(/TTL=\d+/i.test(stdout));
    });
  });
}

module.exports = { pingIP };
