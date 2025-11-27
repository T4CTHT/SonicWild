// 🔧 Bogey buffer
global.bogeyBufferQueue = [];
global.bogeyBufferLimit = 2;

global.pushBogeyToBuffer = function(averagedBogey) {
  global.bogeyBufferQueue.push(averagedBogey);
  if (global.bogeyBufferQueue.length > global.bogeyBufferLimit) {
    global.bogeyBufferQueue.shift(); // Remove oldest
  }
};

// 🔧 Directional consensus logic
function normalize(vec) {
  const mag = Math.sqrt(vec.x**2 + vec.y**2 + vec.z**2);
  return { x: vec.x / mag, y: vec.y / mag, z: vec.z / mag };
}

function cosineSimilarity(a, b) {
  const dot = a.x * b.x + a.y * b.y + a.z * b.z;
  const magA = Math.sqrt(a.x**2 + a.y**2 + a.z**2);
  const magB = Math.sqrt(b.x**2 + b.y**2 + b.z**2);
  return dot / (magA * magB);
}

function averageDirection(vecs) {
  const sum = vecs.reduce((acc, v) => {
    acc.x += v.x;
    acc.y += v.y;
    acc.z += v.z;
    return acc;
  }, { x: 0, y: 0, z: 0 });
  return normalize(sum);
}

// 🔧 Combo evaluator (triplet-only)

global.evaluateScalableCombos = function(averagedBogey) {
  const micIPs = Object.keys(averagedBogey);
  if (micIPs.length < 2) return [];

  const thresholdTriplet = 0.9;
  const thresholdPair = 0.85;
  const validCombos = [];
  const retainedCombos = [];
  const newCombos = [];

  const ids = micIPs.map(ip => Object.keys(averagedBogey[ip]));

  if (global.comboDebug) {
  console.log(`📡 Active micIPs (${micIPs.length}): ${micIPs.join(', ')}`);
  micIPs.forEach(ip => {
    const idList = Object.keys(averagedBogey[ip] || {});
    console.log(`   → ${ip} has ${idList.length} IDs`);
  });
}


  global.comboMemory.seenCombos = global.comboMemory.seenCombos || new Set();

      if (micIPs.length === 2) {
        // 🔷 Pairwise combo evaluation
        ids[0].forEach(id0 => {
          ids[1].forEach(id1 => {
            const combo = [
              { ip: micIPs[0], id: id0, vec: averagedBogey[micIPs[0]][id0] },
              { ip: micIPs[1], id: id1, vec: averagedBogey[micIPs[1]][id1] }
            ];

            const comboID = canonicalComboID(combo);
            if (global.comboMemory.seenCombos.has(comboID)) {
              retainedCombos.push(comboID);
              return;
            }

            const vecs = combo.map(c => normalize(c.vec));
            const avgDir = averageDirection(vecs);
            const sims = vecs.map(v => cosineSimilarity(v, avgDir));
            const allAgree = sims.every(sim => sim > thresholdPair);

            if (allAgree) {
              validCombos.push(combo);
              global.comboMemory.seenCombos.add(comboID);
              newCombos.push(comboID);
            }
          });
        });
      }

      if (micIPs.length >= 3) {
        // 🔷 Triplet combo evaluation
        ids[0].forEach(id0 => {
          ids[1].forEach(id1 => {
            ids[2].forEach(id2 => {
              const combo = [
                { ip: micIPs[0], id: id0, vec: averagedBogey[micIPs[0]][id0] },
                { ip: micIPs[1], id: id1, vec: averagedBogey[micIPs[1]][id1] },
                { ip: micIPs[2], id: id2, vec: averagedBogey[micIPs[2]][id2] }
              ];

              const comboID = canonicalComboID(combo);
              if (global.comboMemory.seenCombos.has(comboID)) {
                retainedCombos.push(comboID);
                return;
              }

              const vecs = combo.map(c => normalize(c.vec));
              const avgDir = averageDirection(vecs);
              const sims = vecs.map(v => cosineSimilarity(v, avgDir));
              const allAgree = sims.every(sim => sim > thresholdTriplet);

              if (allAgree) {
                validCombos.push(combo);
                global.comboMemory.seenCombos.add(comboID);
                newCombos.push(comboID);
              }
            });
          });
        });
      }

      // 🔍 Debug output
      if (global.comboDebug) {
        if (retainedCombos.length > 0) {
          console.log(`🔁 Retained Combos (${retainedCombos.length}): ${retainedCombos.join(', ')}`);
        }
        if (newCombos.length > 0) {
          console.log(`🆕 New Combos Added (${newCombos.length}): ${newCombos.join(', ')}`);
        }
        if (validCombos.length > 0) {
          console.log(`\n🎯 Valid Combos (${validCombos.length} total):\n`);
          validCombos.forEach(combo => {
            const metaID = canonicalComboID(combo);
            const xs = combo.map(c => c.vec.x.toFixed(3)).join(',');
            const ys = combo.map(c => c.vec.y.toFixed(3)).join(',');
            const zs = combo.map(c => c.vec.z.toFixed(3)).join(',');
            console.log(`✅ Meta ID: ${metaID} → (${xs}, ${ys}, ${zs})`);
          });
        }
      }

      return validCombos;
    };

// 🔧 Canonical combo ID
function canonicalComboID(triple) {
  const micOrder = global.comboQueue?.length ? global.comboQueue : triple.map(c => c.ip);
  const sorted = [...triple].sort((a, b) => micOrder.indexOf(a.ip) - micOrder.indexOf(b.ip));
  return sorted.map(c => c.id).join('_');
}

// 🔧 Directional logic
function normalize(vec) {
  const mag = Math.sqrt(vec.x**2 + vec.y**2 + vec.z**2);
  return { x: vec.x / mag, y: vec.y / mag, z: vec.z / mag };
}

function cosineSimilarity(a, b) {
  const dot = a.x * b.x + a.y * b.y + a.z * b.z;
  const magA = Math.sqrt(a.x**2 + a.y**2 + a.z**2);
  const magB = Math.sqrt(b.x**2 + b.y**2 + b.z**2);
  return dot / (magA * magB);
}

function averageDirection(vecs) {
  const sum = vecs.reduce((acc, v) => {
    acc.x += v.x;
    acc.y += v.y;
    acc.z += v.z;
    return acc;
  }, { x: 0, y: 0, z: 0 });
  return normalize(sum);
}


// 🔁 Ingestion loop
setInterval(() => {
  if (global.bogeyBufferQueue.length === 0) return;

  const bogey = global.bogeyBufferQueue.shift();
  const strongCombos = global.evaluateScalableCombos(bogey);

  if (global.kalmanManager?.ingestBogey && strongCombos.length > 0) {
    global.kalmanManager.ingestBogey(bogey, strongCombos);
  }
}, 1000);
