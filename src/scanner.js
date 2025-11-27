//src/scanner.js


const os = require("os");
const fs = require("fs");
const path = require("path");
const { NodeSSH } = require("node-ssh");
const { exec } = require("child_process");

if (false) {
  require('axios');
}

const username = "chatak";
const password = "chatak";

const getWritablePath = (filename) => {
  return process.pkg
    ? path.join(os.tmpdir(), filename) // ✅ Writable outside snapshot
    : path.join(__dirname, filename);  // ✅ Dev mode
};

const CACHE_PATH = getWritablePath("cache.json");
const SSH_CACHE_PATH = getWritablePath("ssh_success.json");
const FAILURE_TRACK_PATH = getWritablePath("ssh_failures.json");

console.log("🧠 scanner.js booted. process.send =", !!process.send);


if (!fs.existsSync(FAILURE_TRACK_PATH)) {
  fs.writeFileSync(FAILURE_TRACK_PATH, JSON.stringify({}, null, 2));
}

async function runInBatches(items, batchSize, handler) {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(handler));
    results.push(...batchResults);
  }
  return results;
}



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


function getOwnIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return null;
}


async function syncValues(ipAddress, userId, password) {
  try {
    console.log("🧠 syncValues params:", { ipAddress, userId, password });
    const response = await axios.post("http://localhost:3000/run-command", {
      ipAddress,
      userId,
      password,
      commandType: "SyncDevices"
    });

    return response.data;
  } catch (err) {
    console.warn(`❌ Sync endpoint failed for ${ipAddress}: ${err.message}`);
    return { error: err.message };
  }
}



function loadCache(filePath) {
  if (!fs.existsSync(filePath)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(filePath));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveCache(filePath, ipList, limit = 100) {
  fs.writeFileSync(filePath, JSON.stringify(ipList.slice(0, limit), null, 2));
}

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
      const percentFree = Math.round((free / total) * 100);

      return `${percentFree}%`;
    } catch (err) {
      console.warn(`⚠️ Memory read attempt ${attempt} failed: ${err.message}`);
    }
  }

  return "N/A";
}

async function interrogate(ip, username, password, retries = 3) {
  const ssh = new NodeSSH();

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("SSH timeout")), 8000)
      );

      const connectAndFetch = (async () => {
        console.log(`🔗 SSH handshake started for ${ip}`);
        await Promise.race([
          ssh.connect({ host: ip, username, password }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("SSH connect timeout")), 8000)
          )
        ]);

        console.log(`✅ SSH handshake completed for ${ip}`);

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

        const signalRaw = await ssh.execCommand("iwconfig wlan0 | grep 'Signal level' || echo 'N/A'");
        const signalMatch = signalRaw.stdout.trim().match(/Signal level=(-?\d+) dBm/);
        let signal = "N/A";
        if (signalMatch) {
          const dBm = parseInt(signalMatch[1]);
          if (dBm > -60) signal = "Strong";
          else if (dBm > -75) signal = "Moderate";
          else signal = "Weak";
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
      })();

      const result = await Promise.race([connectAndFetch, timeout]);
      ssh.dispose(); // ✅ Clean up after success
      return result;

    } catch (err) {
        console.warn(`⚠️ SSH attempt ${attempt} failed for ${ip}: ${err.message}`);
        ssh.dispose();

        // If it's a hard refusal, don't retry
        if (err.message.includes("ECONNREFUSED")) {
          return { ip, error: "SSH connection refused" };
        }

        await wait(1000);
      }

  }

  return { ip, error: "All SSH attempts failed" };
}

async function tryFamiliarDevices() {
  console.log("📱 Checking for familiar devices...");




  const familiarIPs = loadCache(SSH_CACHE_PATH);
  const failureCounts = loadCache(FAILURE_TRACK_PATH);
  const updatedFailures = { ...failureCounts };
  const survivingIPs = [];

  await runInBatches(familiarIPs, 10, async (ip) => {
  const isAlive = await pingIP(ip, 1);
  if (!isAlive) return;

  console.log(`✅ ${ip} responded`);
  console.log(`📦 Reading device info... ${ip}:`);

  let info = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    info = await interrogate(ip, username, password);
    if (info && !info.error) {
      const synced = await syncValues(ip, username, password);
      info.synced = synced;

      console.log(JSON.stringify(info, null, 2));
      console.log(`✅ Synced device with this machine.. ${ip}:`);
      console.log(JSON.stringify(synced, null, 2));

      updatedFailures[ip] = 0;
      survivingIPs.push(ip);
      if (process.send) {
        process.send({ type: "device", device: info });
      }
      return;
    }

    console.warn(`⚠️ SSH attempt ${attempt} failed for ${ip}: ${info?.error || 'Unknown error'}`);
    await wait(500);
  }

  console.log(`❌ Familiar device ${ip} SSH failed: ${info?.error || 'Unknown error'}`);
  updatedFailures[ip] = (updatedFailures[ip] || 0) + 1;
  if (updatedFailures[ip] < 3) {
    survivingIPs.push(ip);
  } else {
    console.log(`🗑️ Dropping ${ip} from cache after 3 failures`);
  }
});

  
  saveCache(SSH_CACHE_PATH, survivingIPs);
  fs.writeFileSync(FAILURE_TRACK_PATH, JSON.stringify(updatedFailures, null, 2));

  return { successful: survivingIPs };
}

async function scanNewDevices(skipIPs = []) {
  console.log("🔍 Entered scanNewDevices()");
 
  const pingCache = loadCache(CACHE_PATH);
  const active = [];
  const scanned = new Set(skipIPs);
  const ownIP = getOwnIP();
  console.log(`🧠 Own IP: ${ownIP}`);
  console.log(`🧠 Skipping ${skipIPs.length} familiar IPs`);

  const interfaces = os.networkInterfaces();
  let subnetPrefix = null;
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === "IPv4" && !iface.internal) {
        const ipParts = iface.address.split(".");
        subnetPrefix = `${ipParts[0]}.${ipParts[1]}.${ipParts[2]}`;
        break;
      }
    }
    if (subnetPrefix) break;
  }

  if (!subnetPrefix) {
    console.error("❌ No valid network interface found.");
    return;
  }

  console.log(`📡 Scanning subnet: ${subnetPrefix}.x`);

  const batch = Array.from({ length: 254 }, (_, j) => `${subnetPrefix}.${j + 1}`);
  const filtered = batch.filter(ip => !scanned.has(ip) && ip !== ownIP);
  console.log(`📦 Total IPs to ping: ${filtered.length}`);

  if (filtered.length === 0) {
    console.log("⚠️ No IPs left to ping. Skipping scan.");
    return;
  }

  const pingResults = await runInBatches(filtered, 50, async (ip) => {
    const isAlive = await pingIP(ip, 1);
    if (isAlive) {
      console.log(`✅ Ping success: ${ip}`);
      return ip;
    }
    return null;
  });

  const aliveIPs = pingResults.filter(Boolean);
  active.push(...aliveIPs);
  aliveIPs.forEach(ip => scanned.add(ip));

  console.log(`📊 Ping sweep complete. ${active.length} devices responded.`);
  console.log(`🧠 Active IPs for SSH: ${JSON.stringify(active)}`);

  // ✅ SSH interrogation phase (parallelized)
    await runInBatches(active, 10, async (ip) => {
    console.log(`🔐 Attempting SSH to ${ip}...`);
    let info = null;

    for (let attempt = 1; attempt <= 3; attempt++) {
      info = await interrogate(ip, username, password);

      if (info && !info.error) {
        const synced = await syncValues(ip, username, password);
        info.synced = synced;

        console.log(`✅ ${ip} responded`);
        console.log(`📦 Reading device info... ${ip}:`);
        console.log(JSON.stringify(info, null, 2));
        console.log(`✅ Synced device with this machine.. ${ip}:`);
        console.log(JSON.stringify(synced, null, 2));

        if (process.send) {
          process.send({ type: 'device', device: info });
        }

        const current = loadCache(SSH_CACHE_PATH);
        if (!current.includes(ip)) {
          current.unshift(ip);
          saveCache(SSH_CACHE_PATH, current);
        }

        return;
      }

      console.warn(`⚠️ SSH attempt ${attempt} failed for ${ip}: ${info?.error || 'Unknown error'}`);
      await wait(500);
    }

    console.log(`❌ SSH failed for ${ip}: ${info?.error || 'Unknown error'}`);
  });

  await Promise.all(sshTasks);

  const updatedCache = [...active.reverse(), ...pingCache.filter(ip => !active.includes(ip))];
  saveCache(CACHE_PATH, updatedCache);
}


(async () => {
  try {
       await tryFamiliarDevices(); // ✅ stream familiar devices immediately

       await scanNewDevices(); // ✅ Wait for ping scan to finish

        if (process.send) {
          process.send({ type: 'done' });
          setTimeout(() => process.exit(0), 1000); // ✅ Graceful exit
        }

  } catch (error) {
    console.error('Scanner error:', error);
    if (process.send) {
      process.send({ type: 'done' });
    }
    process.exit(1);
  }
})();



