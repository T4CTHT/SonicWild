

const PERSISTENCE_FRAMES = 5;
const DROP_GRACE_FRAMES = 10;
const MATCH_TOLERANCE = 0.2;
const MERGE_TOLERANCE = 0.15;
const RESIDUAL_THRESHOLD = 0.5;
const PAUSE_FRAMES = 100;
const debug = false;

const activeCombos = new Map();
const superTracks = new Map();
const comboToTrack = new Map();
const previousComboCache = new Map();
const comboPauseMap = new Map(); // anchorId → resumeFrame
const trackClusterMap = new Map(); // trackId → clusterId

let globalTrackCounter = 0;
let globalClusterCounter = 0;

class RateKalmanTracker {
  constructor(initialVector) {
    this.state = initialVector.slice();
    this.velocity = Array(this.state.length).fill(0);
    this.alpha = 0.8;
    this.age = 1;
  }

    update(observedVector) {
      const predicted = this.predict();
      const residual = observedVector.map((x, i) => x - predicted[i]);
      this.state = this.state.map((x, i) => x + this.alpha * residual[i]);
      this.velocity = this.velocity.map((v, i) => v + (1 - this.alpha) * residual[i]);
      this.age++;
    }
  }


function ingestCombos(combos, frameTime) {
  combos.forEach(combo => {
    const symbolicTag = combo.symbolicTag ?? combo.metaId;
    const anchorId = symbolicTag.split('_')[0];

    // ⏸️ Skip if anchor is paused
    const resumeFrame = comboPauseMap.get(anchorId);
    if (resumeFrame && frameTime < resumeFrame) return;

    const packet = extractRateFingerprint(combo, previousComboCache.get(symbolicTag));
    previousComboCache.set(symbolicTag, combo);
    if (!packet) return;

    let matchedTrackId = null;

    // 🔁 Direct match
    for (const [trackId, track] of superTracks.entries()) {
      const predicted = track.kalman.predict();
      const dist = euclidean(predicted, packet);
      if (dist < MATCH_TOLERANCE) {
        matchedTrackId = trackId;
        track.kalman.update(packet);
        track.age++;
        track.lastSeen = frameTime;
        comboToTrack.set(symbolicTag, trackId);
        break;
      }
    }

    // 🔁 Reattachment
    if (!matchedTrackId) {
      for (const [trackId, track] of superTracks.entries()) {
        const residual = track.kalman.getResidual(packet);
        if (residual < MERGE_TOLERANCE) {
          if (debug) console.log(`🔁 Reattached ${symbolicTag} to ${trackId} (residual=${residual.toFixed(2)})`);
          track.kalman.update(packet);
          track.age++;
          track.lastSeen = frameTime;
          comboToTrack.set(symbolicTag, trackId);
          return;
        }
      }
    }

    // 🧬 Seed or update
    if (!matchedTrackId) {
      if (!activeCombos.has(symbolicTag)) {
        activeCombos.set(symbolicTag, {
          kalman: new RateKalmanTracker(packet),
          age: 1,
          lastSeen: frameTime
        });
      } else {
        const track = activeCombos.get(symbolicTag);
        track.kalman.update(packet);
        track.age++;
        track.lastSeen = frameTime;

        const residual = track.kalman.getResidual(packet);
        if (track.age >= PERSISTENCE_FRAMES && residual < RESIDUAL_THRESHOLD) {
          const alreadyExists = Array.from(superTracks.values()).some(existing =>
            existing.kalman.getResidual(packet) < MERGE_TOLERANCE
          );
          if (alreadyExists) {
            if (debug) console.log(`⚠️ Skipped elevation for ${symbolicTag} (already represented)`);
            return;
          }

          const globalId = `T${globalTrackCounter++}`;
          track.rawPosition = [combo.x1, combo.y1, combo.z1];
          superTracks.set(globalId, { ...track });
          comboToTrack.set(symbolicTag, globalId);
          track.elevated = true;

          // 🧠 Assign cluster
          const clusterMatch = Array.from(superTracks.entries()).find(([tid, t]) =>
            t.kalman.getResidual(packet) < MERGE_TOLERANCE
          );
          const clusterId = clusterMatch ? trackClusterMap.get(clusterMatch[0]) : `C${globalClusterCounter++}`;
          trackClusterMap.set(globalId, clusterId);

          // ⏸️ Pause alternate combos for this anchor
          comboPauseMap.set(anchorId, frameTime + PAUSE_FRAMES);

          if (debug) {
            const count = Object.keys(combo).filter(k => k.startsWith('x')).length;
            const pad = (val, width = 6, signed = false) => {
              const str = val.toFixed(2);
              return signed ? (val >= 0 ? '+' : '') + str.padStart(width - 1, ' ') : str.padStart(width, ' ');
            };

            const xRow = Array.from({ length: count }, (_, i) => `x${i + 1}=${pad(combo[`x${i + 1}`], 6, true)}`).join('  ');
            const yRow = Array.from({ length: count }, (_, i) => `y${i + 1}=${pad(combo[`y${i + 1}`], 6, true)}`).join('  ');
            const zRow = Array.from({ length: count }, (_, i) => `z${i + 1}=${pad(combo[`z${i + 1}`], 6, true)}`).join('  ');
            const eRow = Array.from({ length: count }, (_, i) => `E${i + 1}=${pad(combo[`E${i + 1}`] ?? 0, 6, true)}`).join('  ');

            console.log(`🕉️ Elevated ${symbolicTag}`);
            console.log(`   ${xRow}`);
            console.log(`   ${yRow}`);
            console.log(`   ${zRow}`);
            console.log(`   ${eRow}`);
          }
        }
      }
    }
  });

  // 🧹 Cleanup
  for (const [symbolicTag, track] of activeCombos.entries()) {
    if (frameTime - track.lastSeen > DROP_GRACE_FRAMES) {
      activeCombos.delete(symbolicTag);
    }
  }

  for (const [trackId, track] of superTracks.entries()) {
    if (frameTime - track.lastSeen > DROP_GRACE_FRAMES * 2) {
      if (debug) {
        // console.log(`⚠️ SuperTrack ${trackId} dropped`);
      }
      superTracks.delete(trackId);
    }
  }
}

function extractRateFingerprint(combo, prevCombo) {
  if (!prevCombo) return null;

  const count = Object.keys(combo).filter(k => k.startsWith('x')).length;
  const anchorDx = combo.x1 - prevCombo.x1;
  const anchorDy = combo.y1 - prevCombo.y1;
  const anchorDz = combo.z1 - prevCombo.z1;
  const anchorDE = (combo.E1 ?? 0) - (prevCombo.E1 ?? 0);

  if (Math.abs(anchorDx) < 1e-6 && Math.abs(anchorDy) < 1e-6 && Math.abs(anchorDz) < 1e-6) return null;

  const rates = [combo.x1, combo.y1, combo.z1];
  for (let i = 2; i <= count; i++) {
    const dx = combo[`x${i}`] - prevCombo[`x${i}`];
    const dy = combo[`y${i}`] - prevCombo[`y${i}`];
    const dz = combo[`z${i}`] - prevCombo[`z${i}`];
    const dE = (combo[`E${i}`] ?? 0) - (prevCombo[`E${i}`] ?? 0);

    rates.push(dx / anchorDx);
    rates.push(dy / anchorDy);
    rates.push(dz / anchorDz);
    rates.push(dE / anchorDE);
  }

  return rates.map(v => isFinite(v) ? v : 0);
}

function euclidean(a, b) {
  return Math.sqrt(a.reduce((sum, x, i) => sum + (x - b[i]) ** 2, 0));
}

function getElevatedTracks() {
  return Array.from(superTracks.entries()).map(([id, track]) => ({
    id,
    position: track.kalman.getEstimate(),
    anchor: track.rawPosition,
    age: track.age,
    symbolicTag: Object.entries(comboToTrack).find(([tag, trackId]) => trackId === id)?.[0] ?? 'N/A',
    clusterId: trackClusterMap.get(id) ?? 'N/A'
  }));
}




module.exports = {
  ingestCombos,
  getElevatedTracks,
  RateKalmanTracker
};
