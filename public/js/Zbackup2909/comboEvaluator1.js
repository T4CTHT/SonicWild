// 🔧 Bogey buffer
global.bogeyBufferQueue = [];
global.bogeyBufferLimit = 2;

global.pushBogeyToBuffer = function(averagedBogey) {
  global.bogeyBufferQueue.push(averagedBogey);
  if (global.bogeyBufferQueue.length > global.bogeyBufferLimit) {
    global.bogeyBufferQueue.shift(); // Remove oldest
  }
};

// 🔧 Combo evaluator
global.evaluateScalableCombos = function(averagedBogey) {
  const mics = Object.keys(averagedBogey);
  if (mics.length < 3) return;

    // ✅ Auto-set anchor if not already set
  if (!global.currentAnchor) {
    global.currentAnchor = mics[0]; // pick first mic
    console.log(`📡 Auto-set anchor to ${global.currentAnchor}`);
  }
  const anchor = global.currentAnchor;
  if (!anchor || !averagedBogey[anchor]) return;

  const anchorIDs = Object.keys(averagedBogey[anchor]);
  const strongCombos = [];
  const weakCombos = [];

  const peers = mics.filter(m => m !== anchor);

  if (global.comboDebug) {
    console.log(`🔍 Evaluating combos for anchor ${anchor} with ${anchorIDs.length} IDs`);
  }

  for (const anchorId of anchorIDs) {
    const anchorVec = averagedBogey[anchor][anchorId];
    const anchorPairs = [];

    // Step 1: Anchor ↔ Peer1 and Peer2
    for (const mic of peers) {
      for (const id in averagedBogey[mic]) {
        const vec = averagedBogey[mic][id];
        const combo = [anchorVec, vec];
        const passed = passesComboTest(combo);

        if (passed) {
          const key = `${mic}_${id}`;
          anchorPairs.push({ mic, id, vec, key });
          weakCombos.push({ anchorId, peerId: key, combo });
          if (global.comboDebug) {
            console.log(`   ↪ Anchor ${anchorId} vs ${key}: ✅ Passed`);
          }
        }
      }
    }

    // Step 2: Peer1 ↔ Peer2
    for (let i = 0; i < anchorPairs.length; i++) {
      for (let j = i + 1; j < anchorPairs.length; j++) {
        const a = anchorPairs[i];
        const b = anchorPairs[j];
        if (a.mic === b.mic) continue; // Only cross-mic pairs

        const passed = passesComboTest([a.vec, b.vec]);
        if (passed) {
          const combo = [anchorVec, a.vec, b.vec];
          strongCombos.push({
            anchorId,
            peerIds: [a.key, b.key],
            combo
          });
          if (global.comboDebug) {
            console.log(`   ✅ Promoted to strong combo: ${anchorId}_${a.key}_${b.key}`);
          }
        }
      }
    }
  }

  if (global.comboDebug) {
    console.log(`\n📊 Combo Evaluation Summary (${new Date().toLocaleTimeString()}):`);
    console.log(`   ✅ Strong Combos: ${strongCombos.length}`);
    console.log(`   ⚠️ Weak Combos: ${weakCombos.length}`);
  }

  strongCombos.forEach(({ anchorId, peerIds, combo }) => {
    console.log(`✅ Strong Combo: ${anchorId}_${peerIds.join('_')}`);
    printKalmanInput(combo);
  });

  weakCombos.forEach(({ anchorId, peerId, combo }) => {
    console.log(`⚠️ Weak Pair: ${anchorId}_${peerId}`);
    printKalmanInput(combo);
  });
};

// 🔧 Sign agreement test
function passesComboTest(combo) {
  const signs = combo.map(v => ({
    x: Math.sign(v.x),
    y: Math.sign(v.y),
    z: Math.sign(v.z)
  }));

  if (global.comboDebug) {
    console.log(`      ↪ Signs:`, signs);
  }

  const majority = (dim) => {
    const values = signs.map(s => s[dim]).filter(s => s !== 0);
    const counts = values.reduce((acc, s) => {
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {});
    const passed = Object.values(counts).some(c => c >= Math.ceil(values.length / 2));
    if (global.comboDebug) {
      console.log(`         ↪ Majority ${dim}: ${passed ? '✅' : '❌'} (${JSON.stringify(counts)})`);
    }
    return passed;
  };

  const passCount = ['x', 'y', 'z'].map(majority).filter(Boolean).length;
  return passCount >= 2;
}

// 🔧 Kalman input printer
function printKalmanInput(combo) {
  const anchor = combo[0];
  console.log(`   xa=${anchor.x.toFixed(3)} ya=${anchor.y.toFixed(3)} za=${anchor.z.toFixed(3)} Ea=${anchor.E.toFixed(3)}`);

  for (let i = 1; i < combo.length; i++) {
    const peer = combo[i];
    const dx = (peer.x - anchor.x).toFixed(3);
    const dy = (peer.y - anchor.y).toFixed(3);
    const dz = (peer.z - anchor.z).toFixed(3);
    const dE = (peer.E - anchor.E).toFixed(3);
    console.log(`   Δx${i}/a=${dx} Δy${i}/a=${dy} Δz${i}/a=${dz} ΔE${i}/a=${dE}`);
  }
}

// 🔁 Ingestion loop
setInterval(() => {
  if (global.bogeyBufferQueue?.length === 0) return;

  // if (global.comboDebug) console.log('🌀 Ingesting bogey from buffer');

  const bogey = global.bogeyBufferQueue.shift();

  global.evaluateScalableCombos(bogey);

  if (global.kalmanManager?.ingestBogey) {
    global.kalmanManager.ingestBogey(bogey);
  }

  global.bogeyBufferFlushCounter = 0;
}, 1000);

