const averagedBogey = {
  "192.168.0.138": {
    "100": { id: 100, x: 0.519, y: 0.088, z: 0.516, E: 0.467 },
    "198": { id: 198, x: 0.798, y: -0.151, z: -0.580, E: 0.632 },
    "225": { id: 225, x: 0.792, y: -0.152, z: -0.588, E: 0.629 },
    "230": { id: 230, x: 0.419, y: 0.370, z: 0.560, E: 0.501 },
    "303": { id: 303, x: -0.043, y: 0.496, z: 0.239, E: 0.367 },
    "324": { id: 324, x: 0.541, y: -0.635, z: 0.312, E: 0.413 },
    "539": { id: 539, x: 0.611, y: -0.461, z: 0.494, E: 0.545 },
    "738": { id: 738, x: 0.537, y: 0.361, z: 0.300, E: 0.427 }
  },
  "192.168.0.55": {
    "27": { id: 27, x: -0.147, y: 0.218, z: 0.824, E: 0.000 },
    "37": { id: 37, x: 0.758, y: 0.251, z: 0.550, E: 0.000 },
    "51": { id: 51, x: 0.173, y: 0.209, z: 0.724, E: 0.000 },
    "73": { id: 73, x: 0.209, y: -0.285, z: 0.866, E: 0.000 }
  },
  "192.168.0.84": {
    "21": { id: 21, x: 0.332, y: 0.450, z: 0.749, E: 0.390 },
    "39": { id: 39, x: 0.046, y: 0.270, z: 0.868, E: 0.393 },
    "52": { id: 52, x: 0.353, y: 0.077, z: 0.862, E: 0.388 },
    "66": { id: 66, x: -0.426, y: 0.106, z: 0.857, E: 0.318 }
  }
};

const micPositions = {
  "192.168.0.84":  { x: 0, y: 0, z: 0 },
  "192.168.0.55":  { x: 0, y: 1, z: 0 },
  "192.168.0.138": { x: -1, y: 0, z: 0 }
};

function axisSignIsValid(rel, signA, signB) {
    if (rel === '0_0') {
      return signA === signB; // strict match required
    }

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


function evaluateStructuredCombos(anchorIP = "192.168.0.138") {
  const micIPs = Object.keys(averagedBogey);
  const otherIPs = micIPs.filter(ip => ip !== anchorIP);
  const [pair1IP, pair2IP] = otherIPs;

  const validPairs = new Set();
  const allPairs = [];

  function evaluatePair(ipA, ipB, idA, idB) {
    const vecA = averagedBogey[ipA][idA];
    const vecB = averagedBogey[ipB][idB];
    const posA = micPositions[ipA];
    const posB = micPositions[ipB];

    const signsA = {
      x: vecA.x >= 0 ? '+' : '-',
      y: vecA.y >= 0 ? '+' : '-',
      z: vecA.z >= 0 ? '+' : '-'
    };
    const signsB = {
      x: vecB.x >= 0 ? '+' : '-',
      y: vecB.y >= 0 ? '+' : '-',
      z: vecB.z >= 0 ? '+' : '-'
    };

    const relPos = {
      x: posA.x === posB.x ? '0_0' : posA.x < posB.x ? '0_1' : '1_0',
      y: posA.y === posB.y ? '0_0' : posA.y < posB.y ? '0_1' : '1_0',
      z: posA.z === posB.z ? '0_0' : posA.z < posB.z ? '0_1' : '1_0'
    };

    const axisResults = ['x', 'y', 'z'].map(axis => {
      const valid = axisSignIsValid(relPos[axis], signsA[axis], signsB[axis]);
      console.log(`   → Axis ${axis.toUpperCase()}: MicA=${posA[axis]}, MicB=${posB[axis]} → Rel=${relPos[axis]} | SignA=${signsA[axis]}, SignB=${signsB[axis]} → ${valid ? '✅ Pass' : '❌ Fail'}`);
      return valid;
    });

    const allPass = axisResults.every(Boolean);
    const comboID = `${idA}_${idB}`;

    console.log(`🔍 Pair ${comboID} (${ipA} vs ${ipB})`);
    console.log(`   → Signs A: (${signsA.x} ${signsA.y} ${signsA.z})`);
    console.log(`   → Signs B: (${signsB.x} ${signsB.y} ${signsB.z})`);
    console.log(`   → Relative Pos: (${relPos.x}, ${relPos.y}, ${relPos.z})`);
    console.log(`   → Result: ${allPass ? '✅ Valid' : '❌ Discarded'}\n`);

    if (allPass) validPairs.add(comboID);
    allPairs.push(comboID);
  }

  // Step 1: Anchor–Pair1
  Object.keys(averagedBogey[anchorIP]).forEach(idA => {
    Object.keys(averagedBogey[pair1IP]).forEach(idB => {
      evaluatePair(anchorIP, pair1IP, idA, idB);
    });
  });

  // Step 2: Anchor–Pair2
  Object.keys(averagedBogey[anchorIP]).forEach(idA => {
    Object.keys(averagedBogey[pair2IP]).forEach(idB => {
      evaluatePair(anchorIP, pair2IP, idA, idB);
    });
  });

  // Step 3: Pair1–Pair2
  Object.keys(averagedBogey[pair1IP]).forEach(idA => {
    Object.keys(averagedBogey[pair2IP]).forEach(idB => {
      evaluatePair(pair1IP, pair2IP, idA, idB);
    });
  });

  // Step 4: Build valid triplets
  const triplets = [];

  Object.keys(averagedBogey[anchorIP]).forEach(idA => {
    Object.keys(averagedBogey[pair1IP]).forEach(idB => {
      Object.keys(averagedBogey[pair2IP]).forEach(idC => {
        const p1 = `${idA}_${idB}`;
        const p2 = `${idA}_${idC}`;
        const p3 = `${idB}_${idC}`;
        if (validPairs.has(p1) && validPairs.has(p2) && validPairs.has(p3)) {
          triplets.push([idA, idB, idC]);
        }
      });
    });
  });

  // Summary
  const totalCombos = allPairs.length;
  const validComboCount = validPairs.size;
  const ratio = (validComboCount / totalCombos).toFixed(3);

  const totalTriplets =
    Object.keys(averagedBogey[anchorIP]).length *
    Object.keys(averagedBogey[pair1IP]).length *
    Object.keys(averagedBogey[pair2IP]).length;

    const validTripletCount = triplets.length;
    const tripletRatio = (validTripletCount / totalTriplets).toFixed(3);

    console.log(`\n📊 Summary`);
    console.log(`   → Total Possible Pairs: ${totalCombos}`);
    console.log(`   → Valid Pairs: ${validComboCount}`);
    console.log(`   → Pair Validity Ratio: ${ratio}`);
    console.log(`   → Total Possible Triplets: ${totalTriplets}`);
    console.log(`   → Valid Triplets: ${validTripletCount}`);
    console.log(`   → Triplet Validity Ratio: ${tripletRatio}`);
  
    const purePairs = new Set();
    triplets.forEach(([a, b, c]) => {
      purePairs.add(`${a}_${b}`);
      purePairs.add(`${a}_${c}`);
      purePairs.add(`${b}_${c}`);
    });

    const purePairCount = purePairs.size;

    const orphanedPairs = [...validPairs].filter(p => !purePairs.has(p));
    const orphanedCount = orphanedPairs.length;

    console.log(`🔹 Pure Pairs (used in triplets)   : ${purePairs.size}`);
    console.log(`🔹 Orphaned Pairs (unused in triplets) : ${orphanedCount}`);

  
  }

evaluateStructuredCombos();
