// bogeyProcessor.js

const { exec } = require('child_process');
require('./comboEvaluator'); // ✅ Inject combo evaluator

// 🔧 Global state
global.transmissionStats = new Map();
global.comboQueue = [];
global.ipIdStats = {};
global.currentAnchor = null;
global.timestampTracker = new Map();
global.bogeyMatrix = [];
global.bogeyStartTime = null;
global.bogeyFlushIntervalMs = 10000;
global.bogeyToleranceMs = 10000;
global.bogeyLastTimestamps = new Map();
global.comboMemory = global.comboMemory || {};
global.comboMemory.bogeyCounter = 0;
global.kalmanActivated = false;
global.comboMemory.flushCounter = global.comboMemory.flushCounter || 0;
global.comboMemory.flushCounter++;
global.bogeyBuckets = global.bogeyBuckets || {};
global.trackHistory = global.trackHistory || {};

const MAX_BOGEY_ROWS = 100;
const fs = require('fs');
const path = require('path');

const logStream = fs.createWriteStream('raw_track_log.txt', { flags: 'a' });


// 🔧 Handle incoming packet
global.handleTrackPacket = function(data) {
  const { ip, timeStamp, src } = data;
  const now = Date.now();

  global.bogeyLastTimestamps.set(ip, timeStamp);
  global.comboMemory.activeMicSet = global.comboMemory.activeMicSet || new Set();
  global.comboMemory.activeMicSet.add(ip);


  // Start bogey timer
  if (!global.bogeyStartTime) global.bogeyStartTime = timeStamp;

  // Insert into bogey matrix
  let row = global.bogeyMatrix.find(r => Math.abs(r.timestamp - timeStamp) <= global.bogeyToleranceMs);
  if (!row) {
    row = { timestamp: timeStamp, columns: {} };
    global.bogeyMatrix.push(row);
  }

    if (global.bogeyMatrix.length > MAX_BOGEY_ROWS) {
      global.bogeyMatrix.shift(); // drop oldest
    }


  if (!row.columns[ip]) row.columns[ip] = [];
  src.forEach(track => {
    if (track.id > 0 && track.timeStamp !== 0) {
      track.timeStamp = track.timeStamp || timeStamp;
      row.columns[ip].push(track);
    }
  });

  // Update timestamp tracker
  if (!global.timestampTracker.has(ip)) global.timestampTracker.set(ip, []);
  global.timestampTracker.get(ip).push(timeStamp);

  // Update transmission stats
  if (!global.transmissionStats.has(ip)) {
    global.transmissionStats.set(ip, { lastSeen: now, totalPackets: 1 });
  } else {
    const stat = global.transmissionStats.get(ip);
    stat.lastSeen = now;
    stat.totalPackets++;
  }

  // Update combo queue
  if (!global.comboQueue.includes(ip)) global.comboQueue.push(ip);
  global.comboQueue.sort((a, b) =>
    global.transmissionStats.get(b).totalPackets - global.transmissionStats.get(a).totalPackets
  );

  // Update ID stats
  if (!Array.isArray(src) || !src.every(obj => 'id' in obj)) return;
  if (!global.ipIdStats[ip]) global.ipIdStats[ip] = {};

  src.forEach(track => {
    const id = track.id;
    if (id <= 0) return;

    if (!global.ipIdStats[ip][id]) {
      global.ipIdStats[ip][id] = { count: 0, x: 0, y: 0, z: 0, E: 0,lastTimestamp:0 };
      
    }

    const stat = global.ipIdStats[ip][id];
    stat.count++;
    stat.x += track.x;
    stat.y += track.y;
    stat.z += track.z;
    stat.E += track.activity ?? 0;

  // Log raw track to file
    const logLine = `rawTS=${timeStamp} ${ip} ${id} x=${track.x.toFixed(3)} y=${track.y.toFixed(3)} z=${track.z.toFixed(3)} E=${(track.activity ?? 0).toFixed(3)}\n`;
    
     logStream.write(logLine);
  });
};

global.printBogeySummary = function () {


const now = Date.now();
const lastFlushTS = global.bogeyMatrix.at(-1)?.timestamp || 0;
const staleThresholdMs = 60000;

if (now - lastFlushTS > staleThresholdMs) {
  if (global.bogeyDebug) {
    console.warn(`⚠️ Skipping summary: stale data (${now - lastFlushTS} ms old)`);
  }
  return;
}

  if (global.bogeyDebug) {
    console.log(`\n📊 Per-Flush Summary (${new Date().toLocaleTimeString()}):`);
  }


  const roles = ['Anchor', 'Pair 1', 'Pair 2', 'Pair 3', 'Pair 4'];
  const summaryBogey = {};

  const latestFlush = global.bogeyMatrix.at(-1); // get most recent flush row
  if (!latestFlush || !latestFlush.columns) return;

  global.comboQueue.forEach((ip, index) => {
    const isAnchor = ip === global.currentAnchor;
    const role = isAnchor ? 'Anchor' : roles[index] || `Pair ${index + 1}`;
    if (global.bogeyDebug) {
      console.log(`→ IP ${ip} is ${role}`);
    }

    const tracks = latestFlush.columns[ip];
    if (!Array.isArray(tracks) || tracks.length === 0) {
      if (global.bogeyDebug) {
        console.log(`   ⚠️ No tracks for ${ip}`);
      }
      return;
    }

    const groupedById = {};
    tracks.forEach(track => {
      if (track.id <= 0) return;
      groupedById[track.id] = groupedById[track.id] || [];
      groupedById[track.id].push(track);
    });

    summaryBogey[ip] = {};

    Object.entries(groupedById).forEach(([id, samples]) => {
      const count = samples.length;
      if (count === 0) return;

      const sumX = samples.reduce((acc, t) => acc + t.x, 0);
      const sumY = samples.reduce((acc, t) => acc + t.y, 0);
      const sumZ = samples.reduce((acc, t) => acc + t.z, 0);
      const sumE = samples.reduce((acc, t) => acc + (t.activity ?? 0), 0);

      const avgX = sumX / count;
      const avgY = sumY / count;
      const avgZ = sumZ / count;
      const avgE = sumE / count;

      if (global.bogeyDebug) {
        console.log(`   ID ${id}: avg x=${avgX.toFixed(3)} y=${avgY.toFixed(3)} z=${avgZ.toFixed(3)} E=${avgE.toFixed(3)} (${count} samples)`);
      }

      summaryBogey[ip][id] = {
        id: parseInt(id),
        x: avgX,
        y: avgY,
        z: avgZ,
        E: avgE,
        timestamp: latestFlush.timestamp
      };
    });
  });
// ✅ Continue with combo evaluation

const presentIPs = Object.keys(summaryBogey);
console.log('📡 Mics in summaryBogey:', presentIPs);
const hardCopyBogey = JSON.parse(JSON.stringify(summaryBogey));
const validComboIDs = global.evaluateScalableCombos(hardCopyBogey);

const readyMics = Object.keys(summaryBogey).filter(ip => Object.keys(summaryBogey[ip]).length > 0);


if (readyMics.length >= 2) {
  if(global.bogeyDebug){console.log(`\n🧪 Evaluating combos from summaryBogey (${readyMics.length} mics)`);}

  // ✅ Define combo types before logging
const pairCombos = validComboIDs.filter(id => id.split('_').length === 2);
const tripletCombos = validComboIDs.filter(id => id.split('_').length === 3);

if (global.bogeyDebug) {
    console.log(`🔢 Combo Type Breakdown:`);
    console.log(`   → Pair Combos: ${pairCombos.length}`);
    console.log(`   → Triplet Combos: ${tripletCombos.length}`);
    console.log(`   → Total Combos: ${validComboIDs.length}`);
  }

  global.pushBogeyToBuffer(hardCopyBogey);



  

  if (global.bogeyDebug) {
    console.log(`\n📦 Combo Summary (${validComboIDs.length} combos):`);
    validComboIDs.forEach(comboID => {
      const parts = comboID.split('_');
      const combo = parts.map(p => {
        const [ipSuffix, id] = p.split(':');
        const ip = Object.keys(global.micPositions).find(ip => ip.endsWith(`.${ipSuffix}`));
        const vec = hardCopyBogey?.[ip]?.[id];
        return { ip, id, vec };
      });

      const isValid = combo.every(c =>
        c.vec &&
        typeof c.vec.x === 'number' &&
        typeof c.vec.y === 'number' &&
        typeof c.vec.z === 'number'
      );

      if (!isValid) {
        console.warn(`⚠️ Skipping combo with invalid vector: ${comboID}`);
        return;
      }

      const vecStr = combo.map(c =>
        `${c.vec.x.toFixed(3)},${c.vec.y.toFixed(3)},${c.vec.z.toFixed(3)}`
      ).join(' | ');

      console.log(`→ ${comboID}: (${vecStr})`);
    });
  }

global.trackManager(validComboIDs);

try {
  const summaryPath = path.join(__dirname, 'summaryBogey.jsonl');
  const logEntry = {
    timestamp: new Date().toISOString(),
    summaryBogey: summaryBogey
  };
  fs.writeFileSync(summaryPath, JSON.stringify(logEntry) + '\n', { flag: 'a', encoding: 'utf8' });

  if (global.bogeyDebug) {
    console.error('📝 summaryBogey written to summaryBogey.jsonl');
  }
} catch (err) {
  console.error('❌ Failed to write summaryBogey:', err.message);
}


global.comboMemory._loggedThisCycle = false;
}
};