const { exec } = require("child_process");

function pingIP(ip, attempts = 3, timeout = 300) {
  return new Promise((resolve) => {
    let tries = 0;
    let success = false;

    const tryPing = () => {
      exec(`ping -n 1 -w ${timeout} ${ip}`, (err, stdout) => {
        if (stdout.includes("TTL=")) {
          success = true;
          return resolve(true);
        }
        tries++;
        if (tries < attempts) {
          setTimeout(tryPing, 100); // slight delay between attempts
        } else {
          resolve(false);
        }
      });
    };

    tryPing();
  });
}

module.exports = { pingIP };
