// 🔧 Bogey buffer
global.bogeyBufferQueue = [];
global.bogeyBufferLimit = 2;

global.pushBogeyToBuffer = function(averagedBogey) {
  global.bogeyBufferQueue.push(averagedBogey);
  if (global.bogeyBufferQueue.length > global.bogeyBufferLimit) {
    global.bogeyBufferQueue.shift(); // Remove oldest
  }
};

global.comboMemory = global.comboMemory || {};
global.comboMemory.seenCombos = global.comboMemory.seenCombos || new Set();

// 🔧 Axis plausibility rule
function axisSignIsValid(rel, signA, signB) {
  if (rel === '0_0') return signA === signB;

  const ruleTable = {
    '0_1': {
      '+': { '+': true, '-': true },
      '-': { '+': false, '-': true }
    },
    '1_0': {
      '+': { '+': true, '-': false },
      '-': { '+': true, '-': true }
    }
  };

  return ruleTable[rel]?.[signA]?.[signB] ?? true;
}

// 🔧 Canonical combo ID
function canonicalComboID(combo) {
  const sorted = [...combo].sort((a, b) => a.ip.localeCompare(b.ip));
  return sorted.map(c => {
    const lastSegment = c.ip.split('.').pop();
    return `${lastSegment}:${c.id}`;
  }).join('_');
}

// 🔧 Combo evaluator (axis-based)
global.evaluateScalableCombos = function(averagedBogey) {
  const validCombos = [];
  const retainedCombos = [];
  const newCombos = [];

  const micIPs = Object.keys(averagedBogey);
  if (micIPs.length < 2) return [];

  const micIDMap = micIPs.map(ip => ({
    ip,
    ids: Object.keys(averagedBogey[ip] || {})
  }));

  const activeMics = micIDMap.filter(m => m.ids.length > 0);

  function evaluatePair(pair) {
    const comboID = canonicalComboID(pair);
    if (global.comboMemory.seenCombos.has(comboID)) {
      retainedCombos.push(comboID);
      return;
    }

    const allPass = ['x', 'y', 'z'].every(axis => {
      const posA = global.micPositions[pair[0].ip][axis];
      const posB = global.micPositions[pair[1].ip][axis];
      const rel = posA === posB ? '0_0' : posA < posB ? '0_1' : '1_0';

      const signA = pair[0].vec[axis] >= 0 ? '+' : '-';
      const signB = pair[1].vec[axis] >= 0 ? '+' : '-';

      return axisSignIsValid(rel, signA, signB);
    });

    if (allPass) {
      validCombos.push(comboID);
      global.comboMemory.seenCombos.add(comboID);
      newCombos.push(comboID);
    }
  }

  function evaluateTriplet(triplet) {
    const comboID = canonicalComboID(triplet);
    if (global.comboMemory.seenCombos.has(comboID)) {
      retainedCombos.push(comboID);
      return;
    }  

    const pairs = [
      [triplet[0], triplet[1]],
      [triplet[0], triplet[2]],
      [triplet[1], triplet[2]]
    ];

    const allPass = pairs.every(pair =>
      ['x', 'y', 'z'].every(axis => {
        const posA = global.micPositions[pair[0].ip][axis];
        const posB = global.micPositions[pair[1].ip][axis];
        const rel = posA === posB ? '0_0' : posA < posB ? '0_1' : '1_0';

        const signA = pair[0].vec[axis] >= 0 ? '+' : '-';
        const signB = pair[1].vec[axis] >= 0 ? '+' : '-';

        return axisSignIsValid(rel, signA, signB);
      })
    );

    if (allPass) {
      validCombos.push(comboID);
      global.comboMemory.seenCombos.add(comboID);
      newCombos.push(comboID);
    }
  }

 
  // 🔷 Pairwise evaluation
  if (activeMics.length >= 2) {
    for (let i = 0; i < activeMics.length - 1; i++) {
      for (let j = i + 1; j < activeMics.length; j++) {
        const m0 = activeMics[i];
        const m1 = activeMics[j];
        m0.ids.forEach(id0 => {
          m1.ids.forEach(id1 => {
            const pair = [
              { ip: m0.ip, id: id0, vec: averagedBogey[m0.ip][id0] },
              { ip: m1.ip, id: id1, vec: averagedBogey[m1.ip][id1] }
            ];
            evaluatePair(pair);
          });
        });
      }
    }
  }

  // 🔷 Triplet evaluation
  if (activeMics.length >= 3) {
    const [m0, m1, m2] = activeMics;
    m0.ids.forEach(id0 => {
      m1.ids.forEach(id1 => {
        m2.ids.forEach(id2 => {
          const triplet = [
            { ip: m0.ip, id: id0, vec: averagedBogey[m0.ip][id0] },
            { ip: m1.ip, id: id1, vec: averagedBogey[m1.ip][id1] },
            { ip: m2.ip, id: id2, vec: averagedBogey[m2.ip][id2] }
          ];
          evaluateTriplet(triplet);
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
      console.log(`\n🎯 Current Valid Combos (${validCombos.length} total):`);
      validCombos.forEach(comboID => {
        console.log(`✅ Meta ID: ${comboID}`);
      });
    }
  }

  global.comboMemory.lastFrame = {
    validCombos,
    retainedCombos,
    newCombos
  };
  
  return validCombos;
};

