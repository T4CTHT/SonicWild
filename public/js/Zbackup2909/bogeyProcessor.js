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
global.bogeyFlushIntervalMs = 5000;
global.bogeyToleranceMs = 100;
global.bogeyLastTimestamps = new Map();
global.comboMemory = global.comboMemory || {};
global.comboMemory.bogeyCounter = 0;
global.kalmanActivated = false;
global.comboMemory.flushCounter = global.comboMemory.flushCounter || 0;
global.comboMemory.flushCounter++;


  // 🔧 Flush bogey when ready
  function flushBogey(reason) {


    if (global.bogeyMatrix.length === 0) return;

    const averagedBogey = averageBogey(global.bogeyMatrix);
    global.comboMemory.bogeyCounter++;

    if (global.comboDebug) {
     // console.log(`📦 Flushing bogey (${reason}) with ${global.bogeyMatrix.length} rows`);
    }

    // ✅ Push to buffer
    global.pushBogeyToBuffer(averagedBogey);

    /*/ ✅ Activate Kalman only after first valid combo
    if (!global.kalmanActivated && strongCombos.length > 0) {
      global.kalmanActivated = true;
      console.log(`🚀 Kalman activated at bogey #${global.comboMemory.bogeyCounter}`);
    }

    // ✅ Send full bogey matrix to Kalman only if valid combos exist
    if (global.kalmanActivated && strongCombos.length > 0 && global.kalmanManager?.ingestBogey) {
      global.kalmanManager.ingestBogey(global.bogeyMatrix, strongCombos);
    }
*/
    // ✅ Clear matrix
    global.bogeyMatrix = [];
    global.bogeyStartTime = null;
    global.bogeyLastTimestamps.clear();
  }

// 🔧 Handle incoming packet
global.handleTrackPacket = function(data) {
  const { ip, timeStamp, src } = data;
  const now = Date.now();

  // Flush if timestamp gap detected
  const lastTime = global.bogeyLastTimestamps.get(ip);
  if (lastTime && timeStamp - lastTime > global.bogeyFlushIntervalMs) {
    flushBogey('timestamp gap');
  }
  global.bogeyLastTimestamps.set(ip, timeStamp);

  // Start bogey timer
  if (!global.bogeyStartTime) global.bogeyStartTime = timeStamp;

  // Insert into bogey matrix
  let row = global.bogeyMatrix.find(r => Math.abs(r.timestamp - timeStamp) <= global.bogeyToleranceMs);
  if (!row) {
    row = { timestamp: timeStamp, columns: {} };
    global.bogeyMatrix.push(row);
  }
  if (!row.columns[ip]) row.columns[ip] = [];
  src.forEach(track => {
    if (track.id > 0 && track.timeStamp !== 0) {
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
      global.ipIdStats[ip][id] = { count: 0, x: 0, y: 0, z: 0, E: 0 };
    }

    const stat = global.ipIdStats[ip][id];
    stat.count++;
    stat.x += track.x;
    stat.y += track.y;
    stat.z += track.z;
    stat.E += track.activity ?? 0;
  });
};

// 🔧 Periodic flush
setInterval(() => {
  const now = Date.now();
  if (global.bogeyStartTime && now - global.bogeyStartTime >= global.bogeyFlushIntervalMs) {
    flushBogey('interval');
  }
}, 1000);

// 🔧 Averaging logic
function averageBogey(matrix) {
  const result = {};
  matrix.forEach(row => {
    for (const ip in row.columns) {
      if (!result[ip]) result[ip] = {};
      row.columns[ip].forEach(vec => {
        const id = vec.id;
        if (!result[ip][id]) {
          result[ip][id] = { count: 0, x: 0, y: 0, z: 0, E: 0 };
        }
        const stat = result[ip][id];
        stat.count++;
        stat.x += vec.x;
        stat.y += vec.y;
        stat.z += vec.z;
        stat.E += vec.activity ?? 0;
      });
    }
  });

  for (const ip in result) {
    for (const id in result[ip]) {
      const stat = result[ip][id];
      result[ip][id] = {
        id: parseInt(id),
        x: stat.x / stat.count,
        y: stat.y / stat.count,
        z: stat.z / stat.count,
        E: stat.E / stat.count
      };
    }
  }

  return result;
}

// 🔧 Silent mic pruning
global.pruneSilentMics = function(timeoutMs = 10000) {
  const now = Date.now();

  global.comboQueue = global.comboQueue.filter(ip => {
    const stat = global.transmissionStats.get(ip);
    const active = stat && (now - stat.lastSeen < timeoutMs);

    const hasValidIds = global.ipIdStats[ip] &&
      Object.keys(global.ipIdStats[ip]).some(id => parseInt(id) > 0);

    return active && hasValidIds;
  });

  if (!global.comboQueue.includes(global.currentAnchor)) {
    global.currentAnchor = global.comboQueue[0] || null;
  }
};

// 🔧 Timestamp drift detection
global.checkTimestampDrift = function() {
  const anchorTimestamps = global.timestampTracker.get(global.currentAnchor);
  if (!anchorTimestamps || anchorTimestamps.length < 2) return;

  const anchorLatest = anchorTimestamps[anchorTimestamps.length - 1];

  global.comboQueue.forEach(ip => {
    if (ip === global.currentAnchor) return;

    const timestamps = global.timestampTracker.get(ip);
    if (!timestamps || timestamps.length < 2) return;

    const latest = timestamps[timestamps.length - 1];
    const drift = Math.abs(anchorLatest - latest);

    if (drift > global.timestampThresholdMs) {
      console.warn(`⚠️ Timestamp drift: ${ip} is off by ${drift}ms from anchor ${global.currentAnchor}`);

      if (ip === global.currentAnchor && global.anchorCorrectionEnabled) {
        console.log(`🔧 Resetting time on anchor ${global.currentAnchor} via SSH...`);
        exec(`ssh ${global.currentAnchor} "sudo date -s @${Math.floor(Date.now() / 1000)}"`, (err, stdout, stderr) => {
          if (err) console.error(`SSH error: ${stderr}`);
          else console.log(`✅ Anchor time reset: ${stdout}`);
        });
      }
    }
  });
};

global.printBogeySummary = function() {
  console.log(`\n📊 Meta-Kalman Summary (${new Date().toLocaleTimeString()}):`);

  global.pruneSilentMics();
  global.checkTimestampDrift();

  const roles = ['Anchor', 'Pair 1', 'Pair 2', 'Pair 3', 'Pair 4'];
  const summaryBogey = {};

  global.comboQueue.forEach((ip, index) => {
    let role;
    if (ip === global.currentAnchor) {
      role = 'Anchor';
    } else {
      const pairIndex = global.comboQueue.filter(i => i !== global.currentAnchor).indexOf(ip);
      role = roles[pairIndex + 1] || `Pair ${pairIndex + 1}`;
    }

    console.log(`→ IP ${ip} is ${role}`);

    const idStats = global.ipIdStats[ip];
    if (!idStats) return;

    const validIds = Object.keys(idStats).filter(id => parseInt(id) > 0);
    console.log(`   ${validIds.length} unique IDs`);

    if (validIds.length > 0) {
      summaryBogey[ip] = {};
    }

    validIds.forEach(id => {
      const stat = idStats[id];
      const avgX = stat.x / stat.count;
      const avgY = stat.y / stat.count;
      const avgZ = stat.z / stat.count;
      const avgE = stat.E / stat.count;

      console.log(`   ID ${id}: avg x=${avgX.toFixed(3)} y=${avgY.toFixed(3)} z=${avgZ.toFixed(3)} E=${avgE.toFixed(3)} (${stat.count} samples)`);

      summaryBogey[ip][id] = {
        id: parseInt(id),
        x: avgX,
        y: avgY,
        z: avgZ,
        E: avgE
      };
    });
  });

  // ✅ Evaluate combos from summaryBogey if 3 mics are ready
  const readyMics = Object.keys(summaryBogey).filter(ip => Object.keys(summaryBogey[ip]).length > 0);
  const hardCopyBogey = JSON.parse(JSON.stringify(summaryBogey));

  if (readyMics.length >= 2) {
      console.log(`\n🧪 Evaluating combos from summaryBogey (${readyMics.length} mics)`);

      // 🔧 Push raw bogey entries for tracking
      global.pushRawBogey(hardCopyBogey);

      // 🔧 Evaluate combos and track motion
      const validCombos = global.evaluateScalableCombos(hardCopyBogey);
      global.trackManager(validCombos);
    } else {
      console.log(`⚠️ Skipping combo eval: only ${readyMics.length} mics with valid IDs`);
    }


  global.comboMemory._loggedThisCycle = false;


};



