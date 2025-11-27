//kalmanPrep.js

const MAX_QUEUE_DEPTH = 2;
const Time_Gap_MS = 500; // Minimum time gap between entries in a queu
global.kalmanQueues = global.kalmanQueues || {}; // ip:id → [track objects]
global.lastKalmanPrepTS = global.lastKalmanPrepTS || 0;


global.updateKalmanQueues = function (socket) {
  if (!global.activeCombos || !global.bogeyMatrix || !global.micPositions) {
    if (global.kalmanPrepDebug) {
      console.warn('⚠️ KalmanPrep skipped: missing activeCombos, bogeyMatrix, or micPositions');
    }
    return;
  }

  const comboIDs = Object.keys(global.activeCombos);
  const allKeys = new Set();

  if (global.kalmanPrepDebug) {
    console.log(`🔍 KalmanPrep scanning ${comboIDs.length} active combos`);
  }

  // 🔍 Extract all ip:id keys from active combos
  comboIDs.forEach(comboID => {
    comboID.split('_').forEach(part => {
      const [ipSuffix, id] = part.split(':');
      const ip = Object.keys(global.micPositions).find(ip => ip.endsWith(ipSuffix));
      if (ip) {
        const key = `${ip}:${id}`;
        allKeys.add(key);
      }
    });
  });

  // ♻️ Reset queues for this frame
  allKeys.forEach(key => {
    global.kalmanQueues[key] = global.kalmanQueues[key] || [];
  });

  // 🧠 Populate queues from bogeyMatrix
  let totalInserted = 0;
  global.bogeyMatrix.forEach(row => {
    if (!row.timestamp || row.timestamp <= global.lastKalmanPrepTS) return;

    Object.entries(row.columns || {}).forEach(([ip, tracks]) => {
      if (!Array.isArray(tracks)) return;

      tracks.forEach(track => {
        
        const key = `${ip}:${track.id}`;
        
        if (!global.kalmanQueues[key]) return;

        const queue = global.kalmanQueues[key];

        // Accept first track unconditionally
        if (queue.length === 0) {
          queue.push({
            timeStamp: track.timeStamp,
            x: track.x,
            y: track.y,
            z: track.z,
            E: track.activity ?? 0
          });
          global.lastKalmanPrepTS = Math.max(global.lastKalmanPrepTS, row.timestamp);
          totalInserted++;
          
          return;
        }

        // Accept second track only if ≥50ms apart
        const timeGap = Math.abs(track.timeStamp - queue[0].timeStamp);
        if (queue.length === 1 && timeGap >= Time_Gap_MS) {
          queue.push({
            timeStamp: track.timeStamp,
            x: track.x,
            y: track.y,
            z: track.z,
            E: track.activity ?? 0
          });
          global.lastKalmanPrepTS = Math.max(global.lastKalmanPrepTS, row.timestamp);
          totalInserted++;
        }
        
        // Ignore if queue already has 2 entries
      });
    });
  });

  if (global.kalmanPrepDebug) {
    console.log(`📦 Kalman Queues Updated: ${Object.keys(global.kalmanQueues).length} active ip:id combos`);
    console.log(`📥 Total tracks inserted: ${totalInserted}`);
    Object.entries(global.kalmanQueues).forEach(([key, queue]) => {
      console.log(`📏 Queue ${key} → ${queue.length} entries`);
      queue.forEach((track, i) => {
        console.log(`   🧬 [${i}] ${JSON.stringify(track)}`);
      });
    });
  }

  if (global.kalmanPrepDebug) {
  console.log(`🧩 Valid Combo Capsules:`);

  Object.keys(global.activeCombos).forEach(comboID => {
    const parts = comboID.split('_');
    if (parts.length !== 3) return;

    const keys = parts.map(part => {
      const [ipSuffix, id] = part.split(':');
      const ip = Object.keys(global.micPositions).find(ip => ip.endsWith(ipSuffix));
      return ip ? `${ip}:${id}` : null;
    });

    if (keys.includes(null)) return;

    const [anchorKey, pair1Key, pair2Key] = keys;
    const anchorQueue = global.kalmanQueues[anchorKey];
    const pair1Queue = global.kalmanQueues[pair1Key];
    const pair2Queue = global.kalmanQueues[pair2Key];

    if (!anchorQueue || !pair1Queue || !pair2Queue) return;
    if (anchorQueue.length < 2 || pair1Queue.length < 2 || pair2Queue.length < 2) return;

    const capsule = {
      comboID,
      anchor: {
        track0: anchorQueue[0],
        track1: anchorQueue[1]
      },
      pair1: {
        track0: pair1Queue[0],
        track1: pair1Queue[1]
      },
      pair2: {
        track0: pair2Queue[0],
        track1: pair2Queue[1]
      },
      timeStamp: Math.max(
        anchorQueue[1].timeStamp,
        pair1Queue[1].timeStamp,
        pair2Queue[1].timeStamp
      )
    };

    console.log(JSON.stringify(capsule, null, 2));
  });
}


  // 🔁 Inject KalmanMotionCore after queue update
  require('./kalmanMotion')(socket);
  //require('./kalmanCore')();
};
