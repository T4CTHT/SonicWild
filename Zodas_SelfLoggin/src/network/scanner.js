const os = require("os");
const fs = require("fs");
const path = require("path");
const { pingIP } = require("../utils/ping");
const { NodeSSH } = require("node-ssh");

const username = "chatak";
const password = "chatak";

const CACHE_PATH = path.join(__dirname, "cache.json");
const SSH_CACHE_PATH = path.join(__dirname, "ssh_success.json");
const FAILURE_TRACK_PATH = path.join(__dirname, "ssh_failures.json");

if (!fs.existsSync(FAILURE_TRACK_PATH)) {
  fs.writeFileSync(FAILURE_TRACK_PATH, JSON.stringify({}, null, 2));
}

function getLocalSubnetBase() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === "IPv4" && !iface.internal) {
        const ipParts = iface.address.split(".");
        return `${ipParts[0]}.${ipParts[1]}.${ipParts[2]}`;
      }
    }
  }
  throw new Error("No valid network interface found.");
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

      // ✅ Signal strength classification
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

      ssh.dispose();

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
      if (attempt === retries) {
        ssh.dispose();
        return { ip, error: err.message };
      }
      await wait(1000);
    }
  }
}

async function tryFamiliarDevices() {
  const familiarIPs = loadCache(SSH_CACHE_PATH);
  const failureCounts = loadCache(FAILURE_TRACK_PATH);
  const updatedFailures = { ...failureCounts };
  const survivingIPs = [];

  await Promise.allSettled(
    familiarIPs.map(async (ip) => {
      const info = await interrogate(ip, username, password);

      if (info && !info.error) {
        console.log(`✅ Familiar device ${ip} responded`);
        console.log(`📦 Retrieved JSON for ${ip}:`);
        console.log(JSON.stringify(info, null, 2));
        updatedFailures[ip] = 0;
        survivingIPs.push(ip);
        if (process.send) {
          process.send({ type: 'device', device: info });
        }
      } else {
        console.log(`❌ Familiar device ${ip} SSH failed: ${info.error}`);
        updatedFailures[ip] = (updatedFailures[ip] || 0) + 1;
        if (updatedFailures[ip] < 3) {
          survivingIPs.push(ip);
        } else {
          console.log(`🗑️ Dropping ${ip} from cache after 3 failures`);
        }
      }
    })
  );

  saveCache(SSH_CACHE_PATH, survivingIPs);
  fs.writeFileSync(FAILURE_TRACK_PATH, JSON.stringify(updatedFailures, null, 2));

  return { successful: survivingIPs };
}

async function scanNewDevices(skipIPs = []) {
  const pingCache = loadCache(CACHE_PATH);
  const active = [];
  const scanned = new Set(skipIPs);

  const privateSubnets = [
    { base: "192.168", range: 256 },
    { base: "10", range: 256 },
    { base: "172", range: 16 } // 172.16 to 172.31
  ];

  for (const subnet of privateSubnets) {
    for (let i = 0; i < subnet.range; i++) {
      const prefix = subnet.base === "172" ? `${subnet.base}.${i + 16}` : `${subnet.base}.${i}`;
      const batch = Array.from({ length: 254 }, (_, j) => `${prefix}.${j + 1}`);
      const filtered = batch.filter(ip => !scanned.has(ip));

      console.log(`🔍 Scanning ${prefix}.x...`);

      await Promise.allSettled(
        filtered.map(async (ip) => {
          const isAlive = await pingIP(ip, 3);
          if (isAlive) {
            active.push(ip);
            scanned.add(ip);

            const info = await interrogate(ip, username, password);
            if (info && !info.error) {
              console.log(`✅ New device ${ip} responded`);
              console.log(`📦 Retrieved JSON for ${ip}:`);
              console.log(JSON.stringify(info, null, 2));

              const current = loadCache(SSH_CACHE_PATH);
              if (!current.includes(ip)) {
                current.unshift(ip);
                saveCache(SSH_CACHE_PATH, current);
              }

              if (process.send) {
                process.send({ type: 'device', device: info });
              }
            } else {
              console.log(`❌ New device ${ip} SSH failed: ${info.error}`);
            }
          }
        })
      );

      await wait(200); // throttle between batches
    }
  }

  const updatedCache = [...active.reverse(), ...pingCache.filter(ip => !active.includes(ip))];
  saveCache(CACHE_PATH, updatedCache);
}


async function runScanner() {
  console.log("🔍 Trying familiar devices...");
  const { successful: familiarActive } = await tryFamiliarDevices();

  console.log("\n📡 Starting ping scan for new devices...");
  await scanNewDevices(familiarActive);
}

if (process.send) {
  runScanner().then(() => process.exit(0)).catch(error => {
    console.error('Scanner error:', error);
    process.exit(1);
  });
} else {
  runScanner();
}
