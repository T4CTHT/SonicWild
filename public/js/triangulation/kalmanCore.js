//kalmanCore.js

module.exports = function () {
  if (!global.kalmanComboState || !global.micPositions) {
    if (global.trackDebug) {
      console.warn('⚠️ kalmanCore skipped: missing kalmanComboState or micPositions');
    }
    return;
  }

  global.kalmanSuperTracks = global.kalmanSuperTracks || [];

  const distance = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
  const velocityMatch = (v1, v2) => distance(v1, v2) < 0.05;

  const getAnchorPosition = (comboID) => {
    const anchorSuffix = comboID.split('_')[0].split(':')[0];
    const ip = Object.keys(global.micPositions).find(ip => ip.endsWith(anchorSuffix));
    return global.micPositions[ip] || { x: 0, y: 0, z: 0 };
  };

  const combos = Object.entries(global.kalmanComboState)
    .filter(([_, state]) => state.isSuperWinner)
    .map(([comboID, state]) => {
      const latest = state.history[state.history.length - 1];
      return {
        comboID,
        position: getAnchorPosition(comboID),
        velocity: {
          x: latest.xa,
          y: latest.ya,
          z: latest.za
        },
        timestamp: latest.timestamp,
        lineage: [comboID],
        coherence: latest.coherence,
        stdDev: latest.stdDevRelMag
      };
    });

  combos.forEach(combo => {
    let matchedTrack = global.kalmanSuperTracks.find(track =>
      distance(track.position, combo.position) < 0.5 &&
      velocityMatch(track.velocity, combo.velocity)
    );

    if (matchedTrack) {
      matchedTrack.position = {
        x: (matchedTrack.position.x + combo.position.x) / 2,
        y: (matchedTrack.position.y + combo.position.y) / 2,
        z: (matchedTrack.position.z + combo.position.z) / 2
      };
      matchedTrack.velocity = {
        x: (matchedTrack.velocity.x + combo.velocity.x) / 2,
        y: (matchedTrack.velocity.y + combo.velocity.y) / 2,
        z: (matchedTrack.velocity.z + combo.velocity.z) / 2
      };
      matchedTrack.timestamp = combo.timestamp;
      matchedTrack.lineage.push(combo.comboID);
      matchedTrack.age++;
    } else {
      global.kalmanSuperTracks.push({
        id: `track_${global.kalmanSuperTracks.length + 1}`,
        position: combo.position,
        velocity: combo.velocity,
        timestamp: combo.timestamp,
        lineage: combo.lineage,
        age: 1,
        coherence: combo.coherence,
        stdDev: combo.stdDev
      });
    }

  });

  if (global.trackDebug) {
    console.log(`📦 SuperTrack Summary (${global.kalmanSuperTracks.length} tracks):`);
    global.kalmanSuperTracks.forEach(track => {
      console.log(`🔱 ${track.id}`);
      console.log(`   Position: (${track.position.x.toFixed(2)}, ${track.position.y.toFixed(2)}, ${track.position.z.toFixed(2)})`);
      console.log(`   Velocity: (${track.velocity.x.toFixed(3)}, ${track.velocity.y.toFixed(3)}, ${track.velocity.z.toFixed(3)})`);
      console.log(`   Age: ${track.age} flushes`);
      console.log(`   Combos: ${track.lineage.length}`);
      console.log(`   Avg Coherence: ${track.coherence.toFixed(3)}, Avg StdDev: ${track.stdDev.toFixed(5)}`);

      const avgPerMic = (() => {
        const micAverages = {
          anchor: { x: 0, y: 0, z: 0, count: 0 },
          pair1: { x: 0, y: 0, z: 0, count: 0 },
          pair2: { x: 0, y: 0, z: 0, count: 0 }
        };

        track.lineage.forEach(comboID => {
          const state = global.kalmanComboState[comboID];
          if (!state || !state.history || state.history.length === 0) return;
          const latest = state.history[state.history.length - 1];

          micAverages.anchor.x += latest.xa;
          micAverages.anchor.y += latest.ya;
          micAverages.anchor.z += latest.za;
          micAverages.anchor.count++;

          micAverages.pair1.x += latest.x1;
          micAverages.pair1.y += latest.y1;
          micAverages.pair1.z += latest.z1;
          micAverages.pair1.count++;

          micAverages.pair2.x += latest.x2;
          micAverages.pair2.y += latest.y2;
          micAverages.pair2.z += latest.z2;
          micAverages.pair2.count++;
        });

        const format = (mic) => mic.count > 0 ? {
          x: mic.x / mic.count,
          y: mic.y / mic.count,
          z: mic.z / mic.count
        } : { x: 0, y: 0, z: 0 };

        return {
          anchor: format(micAverages.anchor),
          pair1: format(micAverages.pair1),
          pair2: format(micAverages.pair2)
        };
      })();

      console.log(`   Avg Anchor Position: (${avgPerMic.anchor.x.toFixed(2)}, ${avgPerMic.anchor.y.toFixed(2)}, ${avgPerMic.anchor.z.toFixed(2)})`);
      console.log(`   Avg Pair1 Position:  (${avgPerMic.pair1.x.toFixed(2)}, ${avgPerMic.pair1.y.toFixed(2)}, ${avgPerMic.pair1.z.toFixed(2)})`);
      console.log(`   Avg Pair2 Position:  (${avgPerMic.pair2.x.toFixed(2)}, ${avgPerMic.pair2.y.toFixed(2)}, ${avgPerMic.pair2.z.toFixed(2)})`);
      console.log('');
    });
  }

  // ✅ Always run triangulation after SuperTrack update
  

};
