//kalmanMotion.js

module.exports = function () {
  if (!global.activeCombos || !global.kalmanQueues || !global.micPositions) {
    console.warn('⚠️ KalmanMotionCore skipped: missing activeCombos, kalmanQueues, or micPositions');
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

    const vAnchor = velocity(capsule.anchor.track0, capsule.anchor.track1);
    const vPair1 = velocity(capsule.pair1.track0, capsule.pair1.track1);
    const vPair2 = velocity(capsule.pair2.track0, capsule.pair2.track1);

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
      coherence > 0.7 ? (passReason = 'primary') || true :
      (coherence > 0.6 && stdDevRelMag < 0.02 && relP2P1Mag < 0.05 ? (passReason = 'fallback') || true : false)
    );

    const kalmanInput = {
    xa: vAnchor.x,
    ya: vAnchor.y,
    za: vAnchor.z,
    relx1: rel1.x,
    rely1: rel1.y,
    relz1: rel1.z,
    relx2: rel2.x,
    rely2: rel2.y,
    relz2: rel2.z,
    x1: capsule.pair1.track1.x,
    y1: capsule.pair1.track1.y,
    z1: capsule.pair1.track1.z,
    x2: capsule.pair2.track1.x,
    y2: capsule.pair2.track1.y,
    z2: capsule.pair2.track1.z,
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
      console.log(`🏆 Combo promoted: ${comboID}`);
    }

    state.stdDevs.push(stdDevRelMag);
    if (state.stdDevs.length > 10) state.stdDevs.shift();

    const avgStdDev = state.stdDevs.reduce((a, b) => a + b, 0) / state.stdDevs.length;
    const recentCoherence = state.history.slice(-10).map(h => h.coherence);
    const avgCoherence = recentCoherence.reduce((a, b) => a + b, 0) / recentCoherence.length;

    if (!state.isSuperWinner && state.passCount >= 10 && avgCoherence >= 0.9 && avgStdDev <= 0.02) {
      state.isSuperWinner = true;
      console.log(`💎 Super Winner: ${comboID}`);
    }

    // Diagnostic print
    console.log(`📊 Combo: ${comboID}`);
    console.log(`   Flush @ ${capsule.timeStamp}`);
    console.log(`   relMag1 = ${relMag1.toFixed(5)}, relMag2 = ${relMag2.toFixed(5)}, relP2P1Mag = ${relP2P1Mag.toFixed(5)}`);
    console.log(`   Coherence = ${coherence.toFixed(3)} → ${passed ? '✅ Pass' : '❌ Fail'} (${passReason || 'none'})`);
    console.log(`   StdDev(relMag) = ${stdDevRelMag.toFixed(5)}`);
    console.log(`   History: ${state.passCount} pass, ${state.failCount} fail`);
    if (state.isWinner) console.log(`  🔱 Status: Vel - Winner`);
    if (state.isSuperWinner) console.log(`🕉️  Status: Aum -Super Winner`);
    console.log('');
  });
};
