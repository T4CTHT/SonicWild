//src/interrogateDevice.js

const { NodeSSH } = require("node-ssh");

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function readMemorySafely(ssh, retries = 3, delayMs = 200) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await wait(delayMs);

      const tempPath = "/tmp/meminfo_snapshot.txt";
      await ssh.execCommand(`cat /proc/meminfo > ${tempPath}`);
      const read = await ssh.execCommand(`cat ${tempPath}`);
      await ssh.execCommand(`rm -f ${tempPath}`);

      const lines = read.stdout.trim().split("\n");
      const memStats = {};
      for (const line of lines) {
        const [key, value] = line.split(":").map(s => s.trim());
        if (["MemTotal", "MemFree", "Buffers", "Cached"].includes(key)) {
          memStats[key] = parseInt(value.replace("kB", "").trim());
        }
      }

      const total = memStats["MemTotal"];
      const free = memStats["MemFree"] + memStats["Buffers"] + memStats["Cached"];

      if (total && free) {
        const percentFree = Math.round((free / total) * 100);
        return `${percentFree}%`;
      } else {
        console.warn("⚠️ Memory values missing, returning N/A");
        return "N/A";
      }
    } catch (err) {
      console.warn(`⚠️ Memory read attempt ${attempt} failed: ${err.message}`);
    }
  }

  console.warn("❌ All memory read attempts failed");
  return "N/A";
}

async function interrogate(ip, username, password) {
  const ssh = new NodeSSH();

  try {
    console.log(`🔍 Starting SSH interrogation for ${ip}`);
    await ssh.connect({ host: ip, username, password });

    const configPath = "/home/chatak/ChatakGUI/config/";
    const configFiles = [
      "device_id.txt", "project_name.txt", "record.txt",
      "pause.txt", "wake.txt", "sleep.txt"
    ];

    const configData = {};
    for (const file of configFiles) {
      const result = await ssh.execCommand(`cat ${configPath}${file}`);
      configData[file.replace(".txt", "")] = result.stdout.trim();
    }

    // 🧪 Sanity check before signal
    console.log(`🧪 [${ip}] Running iwconfig signal check...`);
    await wait(300); // Let wlan0 settle

    const signalRaw = await ssh.execCommand("/sbin/iwconfig wlan0 || echo 'N/A'");
    console.log(`📶 [${ip}] iwconfig raw object:\n`, signalRaw);

    let signal = "N/A";
    try {
      const match = signalRaw.stdout.match(/Signal level=(-?\d+)\s*dBm/);
      if (match && match[1]) {
        const dBm = parseInt(match[1]);
        if (dBm > -60) signal = "Strong";
        else if (dBm > -75) signal = "Moderate";
        else signal = "Weak";
      } else {
        console.warn(`⚠️ [${ip}] Signal regex failed to match`);
      }
    } catch (err) {
      console.warn(`⚠️ [${ip}] Signal parsing error: ${err.message}`);
    }

    const memory = await readMemorySafely(ssh, 3, 200);
    const hostname = await ssh.execCommand("hostname");
    const mac = await ssh.execCommand("cat /sys/class/net/wlan0/address || echo 'N/A'");
    const serial = await ssh.execCommand("cat /proc/cpuinfo | grep Serial || echo 'N/A'");
    const uptime = await ssh.execCommand("uptime -p || echo 'N/A'");

    return {
      ip,
      config: configData,
      signal,
      memory,
      hostname: hostname.stdout.trim(),
      mac: mac.stdout.trim(),
      cpu_serial: serial.stdout.trim(),
      uptime: uptime.stdout.trim(),
      timestamp: new Date().toISOString()
    };
  } catch (err) {
    console.error(`[${ip}] ❌ SSH interrogation failed: ${err.message}`);
    return {
      ip,
      error: err.message,
      timestamp: new Date().toISOString()
    };
  } finally {
    ssh.dispose();
  }
}

module.exports = { interrogate };
