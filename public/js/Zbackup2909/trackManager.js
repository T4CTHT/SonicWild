// 🔧 Track buffer per mic
global.trackHistory = {}; // { micIP: [{ t, vec }] }
global.trackBufferLimit = 100; // Increase for deeper sliding window

// 🔧 Push raw bogey entries
global.pushRawBogey = function(bogey) {
  Object.entries(bogey).forEach(([ip, entry]) => {
    global.trackHistory[ip] = global.trackHistory[ip] || [];
    global.trackHistory[ip].push({ t: Date.now(), vec: entry });
    if (global.trackHistory[ip].length > global.trackBufferLimit) {
      global.trackHistory[ip].shift();
    }
  });

  if (global.trackDebug) {
        console.log(`\n🔬 Raw Bogey Push Snapshot:`);

        Object.entries(bogey).forEach(([ip, vec]) => {
            const { x, y, z, E } = vec;
            console.log(`→ ${ip}: x=${x?.toFixed(3)}, y=${y?.toFixed(3)}, z=${z?.toFixed(3)}, E=${E?.toFixed(3)}`);
        });

        console.log(`\n📚 TrackHistory Status:`);

        Object.entries(global.trackHistory).forEach(([ip, entries]) => {
            console.log(`→ ${ip}: ${entries.length} entries`);
            entries.slice(-3).forEach(({ t, vec }, i) => {
            const { x, y, z } = vec;
            console.log(`   [${i}] t=${t} x=${x?.toFixed(3)} y=${y?.toFixed(3)} z=${z?.toFixed(3)}`);
            });
        });
        }

};

// 🔧 Transform to origin-relative
function transformToOrigin(ip, vec) {
  const pos = global.micPositions[ip];
  return {
    x: vec.x - pos.x,
    y: vec.y - pos.y,
    z: vec.z - pos.z
  };
}

// 🔧 Align entries at a specific timestamp
function alignAtTimestamp(comboIPs, anchorTime, toleranceMs = 100) {
  const aligned = {};

  for (const ip of comboIPs) {
    const candidates = global.trackHistory[ip] || [];
    const match = candidates.find(e => Math.abs(e.t - anchorTime) <= toleranceMs);
    if (!match) return null;
    aligned[ip] = match;
  }

  return aligned;
}

// 🔧 Compute derivatives
function computeDerivatives(current, previous) {
  const dt = current.t - previous.t;
  if (!dt || dt <= 0) return null;

  const derivatives = {};
  Object.keys(current.vecs).forEach(ip => {
    const now = current.vecs[ip];
    const prev = previous.vecs[ip];
    if (!now || !prev) return;

    derivatives[ip] = {
      dx: (now.x - prev.x) / dt,
      dy: (now.y - prev.y) / dt,
      dz: (now.z - prev.z) / dt
    };
  });

  return derivatives;
}

// 🔧 Track manager main loop
global.trackManager = function(validCombos) {
  validCombos.forEach(combo => {
    const comboIPs = combo.map(c => c.ip);
    const anchorIP = comboIPs[0];
    const anchorHistory = global.trackHistory[anchorIP] || [];

    // Slide through last N anchor entries
    const recentAnchors = anchorHistory.slice(-10); // Tune this window size

    recentAnchors.forEach(anchorEntry => {
      const aligned = alignAtTimestamp(comboIPs, anchorEntry.t);
      if (!aligned) return;

      const transformed = {};
      Object.entries(aligned).forEach(([ip, { vec }]) => {
        transformed[ip] = transformToOrigin(ip, vec);
      });

      const comboID = comboIPs.join('_');
      global.prevFrame = global.prevFrame || {};
      const prev = global.prevFrame[comboID];
      global.prevFrame[comboID] = { t: anchorEntry.t, vecs: transformed };

      if (!prev) {
        if (global.trackDebug) {
          console.log(`⏳ Waiting for previous frame for combo ${comboID}`);
        }
        return;
      }

      const derivatives = computeDerivatives({ t: anchorEntry.t, vecs: transformed }, prev);
      if (!derivatives) return;

      if (global.trackDebug) {
        console.log(`🔗 Aligned combo ${comboID} at t=${anchorEntry.t}`);
        console.log(`🚀 Tracking combo ${comboID}`);
        Object.entries(derivatives).forEach(([ip, d]) => {
          console.log(`   → ${ip}: dx=${d.dx.toFixed(3)}, dy=${d.dy.toFixed(3)}, dz=${d.dz.toFixed(3)}`);
        });
      }

      // 🔧 Stub: pass to Kalman
      if (global.kalmanMotion?.ingestCombo) {
        global.kalmanMotion.ingestCombo(comboID, {
          anchor: transformed[anchorIP],
          derivatives
        });
      }
    });
  });
};
