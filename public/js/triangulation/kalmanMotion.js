module.exports = function (socket) {
  
  const { barebonesTriangulation } = require('./triangulateMaps');
  
  if (!global.activeCombos || !global.kalmanQueues || !global.micPositions) {
    if (global.kalmanMotionDebug) {
      console.warn('⚠️ KalmanMotionCore skipped: missing activeCombos, kalmanQueues, or micPositions');
    }
    return;
  }

  global.kalmanComboState = global.kalmanComboState || {};

  const velocity = (t0, t1) => {
    const dt = (t1.timeStamp - t0.timeStamp) / 1000;
    if (dt <= 0) return { x: 0, y: 0, z: 0 };
    return {
      x: (t1.x - t0.x) / dt,
      y: (t1.y - t0.y) / dt,
      z: (t1.z - t0.z) / dt
    };
  };

  const relativeVelocity = (vAnchor, vOther) => ({
    x: vOther.x - vAnchor.x,
    y: vOther.y - vAnchor.y,
    z: vOther.z - vAnchor.z
  });

  const subtract = (v1, v2) => ({
    x: v1.x - v2.x,
    y: v1.y - v2.y,
    z: v1.z - v2.z
  });

  const magnitude = (v) => Math.sqrt(v.x ** 2 + v.y ** 2 + v.z ** 2);

  const stdDev = (a, b) => {
    const mean = (a + b) / 2;
    return Math.sqrt(((a - mean) ** 2 + (b - mean) ** 2) / 2);
  };

  const comboIDs = Object.keys(global.activeCombos || {});
  comboIDs.filter(id => id.split('_').length === 3).forEach(comboID => {
    const parts = comboID.split('_');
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
      [anchorKey]: {
        track0: anchorQueue[0],
        track1: anchorQueue[1],
        timeStamp: anchorQueue[1].timeStamp
      },
      [pair1Key]: {
        track0: pair1Queue[0],
        track1: pair1Queue[1],
        timeStamp: pair1Queue[1].timeStamp
      },
      [pair2Key]: {
        track0: pair2Queue[0],
        track1: pair2Queue[1],
        timeStamp: pair2Queue[1].timeStamp
      },
      timeStamp: Math.max(
        anchorQueue[1].timeStamp,
        pair1Queue[1].timeStamp,
        pair2Queue[1].timeStamp
      )
    };

    const vAnchor = velocity(capsule[anchorKey].track0, capsule[anchorKey].track1);
    const vPair1 = velocity(capsule[pair1Key].track0, capsule[pair1Key].track1);
    const vPair2 = velocity(capsule[pair2Key].track0, capsule[pair1Key].track1);

    const rel1 = relativeVelocity(vAnchor, vPair1);
    const rel2 = relativeVelocity(vAnchor, vPair2);
    const relP2P1 = subtract(vPair1, vPair2);

    const relMag1 = magnitude(rel1);
    const relMag2 = magnitude(rel2);
    const relP2P1Mag = magnitude(relP2P1);

    const coherence = 1 / (1 + Math.abs(relMag1 - relMag2));
    const stdDevRelMag = stdDev(relMag1, relMag2);

    let passReason = null;
    const passed = (
      coherence > 0.3 ? (passReason = 'primary') || true :
      (coherence > 0.2 && stdDevRelMag < 0.02 && relP2P1Mag < 0.05 ? (passReason = 'fallback') || true : false)
    );

    
    if (passed) {
    global.validComboCapsules ||= [];
    global.validComboCapsules.push(capsule);
  }

   const kalmanInput = {
      xa: capsule[anchorKey].track1.x,
      ya: capsule[anchorKey].track1.y,
      za: capsule[anchorKey].track1.z,

      relx1: rel1.x,
      rely1: rel1.y,
      relz1: rel1.z,

      relx2: rel2.x,
      rely2: rel2.y,
      relz2: rel2.z,

      x1: capsule[pair1Key].track1.x,
      y1: capsule[pair1Key].track1.y,
      z1: capsule[pair1Key].track1.z,

      x2: capsule[pair2Key].track1.x,
      y2: capsule[pair2Key].track1.y,
      z2: capsule[pair2Key].track1.z,

      timestamp: capsule.timeStamp
    };


    const state = global.kalmanComboState[comboID] ||= {
      passCount: 0,
      failCount: 0,
      lastTimestamp: 0,
      history: [],
      residuals: [],
      stdDevs: [],
      isWinner: false,
      isSuperWinner: false
    };

    state.history.push({
      timeStamp: capsule.timeStamp,
      relMag1,
      relMag2,
      relP2P1Mag,
      coherence,
      stdDevRelMag,
      passed,
      passReason,
      ...kalmanInput
    });

    state.lastTimestamp = capsule.timeStamp;
    if (passed) state.passCount++;
    else state.failCount++;

    if (!state.isWinner && state.passCount >= 3 && state.failCount <= 2) {
      state.isWinner = true;
      if (global.kalmanMotionDebug) {
        console.log(`🏆 Combo promoted: ${comboID}`);
      }
    }

    state.stdDevs.push(stdDevRelMag);
    if (state.stdDevs.length > 10) state.stdDevs.shift();

    const avgStdDev = state.stdDevs.reduce((a, b) => a + b, 0) / state.stdDevs.length;
    const recentCoherence = state.history.slice(-10).map(h => h.coherence);
    const avgCoherence = recentCoherence.reduce((a, b) => a + b, 0) / recentCoherence.length;

    if (!state.isSuperWinner && state.passCount >= 10 && avgCoherence >= 0.9 && avgStdDev <= 0.02) {
      state.isSuperWinner = true;
      if (global.kalmanMotionDebug) {
        console.log(`💎 Super Winner: ${comboID}`);
      }
    }

    if (global.kalmanMotionDebug) {
        console.log(`📊 Combo: ${comboID}`);
        console.log(`   Flush @ ${capsule.timeStamp}`);

        console.log(`   Anchor → ${anchorKey} @ (${capsule[anchorKey].track1.x.toFixed(3)}, ${capsule[anchorKey].track1.y.toFixed(3)}, ${capsule[anchorKey].track1.z.toFixed(3)})`);
        console.log(`   Pair1 → ${pair1Key} @ (${capsule[pair1Key].track1.x.toFixed(3)}, ${capsule[pair1Key].track1.y.toFixed(3)}, ${capsule[pair1Key].track1.z.toFixed(3)})`);
        console.log(`   Pair2 → ${pair2Key} @ (${capsule[pair2Key].track1.x.toFixed(3)}, ${capsule[pair2Key].track1.y.toFixed(3)}, ${capsule[pair2Key].track1.z.toFixed(3)})`);

        console.log(`   relMag1 = ${relMag1.toFixed(5)}, relMag2 = ${relMag2.toFixed(5)}, relP2P1Mag = ${relP2P1Mag.toFixed(5)}`);
        console.log(`   Coherence = ${coherence.toFixed(3)} → ${passed ? '✅ Pass' : '❌ Fail'} (${passReason || 'none'})`);
        console.log(`   StdDev(relMag) = ${stdDevRelMag.toFixed(5)}`);
        console.log(`   History: ${state.passCount} pass, ${state.failCount} fail`);

        if (state.isWinner) console.log(`  🔱 Status: Vel - Winner`);
        if (state.isSuperWinner) console.log(`🕉️  Status: Aum -Super Winner`);
        if (state.isWinner || state.isSuperWinner) {
        barebonesTriangulation(comboID, {
          anchor: capsule[anchorKey],
          pair1: capsule[pair1Key],
          pair2: capsule[pair2Key]
        },socket);
      }

        console.log('');
      }

  });

  global.kalmanSuperTracks = Object.entries(global.kalmanComboState)
  .filter(([_, state]) => state.isWinner || state.isSuperWinner)
  .map(([comboID, state], index) => {
    const latest = state.history.at(-1);
    return {
      id: `track_${index + 1}`,
      position: { x: latest.xa, y: latest.ya, z: latest.za },
      velocity: { x: latest.xa, y: latest.ya, z: latest.za },
      timestamp: latest.timestamp,
      lineage: [comboID],
      coherence: latest.coherence,
      stdDev: latest.stdDevRelMag,
      age: state.history.length
    };
  });


};
