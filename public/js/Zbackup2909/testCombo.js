const averagedBogey = {
  "192.168.0.55": {
    "13":  { id: 13,  x: 0.289, y: -0.450, z: 0.823, E: 0.000 },
    "41":  { id: 41,  x: 0.346, y: -0.429, z: 0.798, E: 0.000 },
    "49":  { id: 49,  x: 0.234, y:  0.550, z: 0.634, E: 0.000 },
    "50":  { id: 50,  x: -0.375, y: 0.299, z: 0.766, E: 0.000 },
    "68":  { id: 68,  x: 0.811, y:  0.154, z: 0.393, E: 0.000 },
    "120": { id: 120, x: 0.556, y:  0.272, z: 0.612, E: 0.000 },
    "159": { id: 159, x: -0.450, y: 0.366, z: 0.779, E: 0.000 },
    "166": { id: 166, x: 0.282, y:  0.439, z: 0.609, E: 0.000 }
  },
  "192.168.0.138": {
    "75":  { id: 75,  x: 0.514, y: -0.732, z: 0.433, E: 0.533 },
    "81":  { id: 81,  x: 0.989, y: -0.109, z: -0.086, E: 0.347 },
    "452": { id: 452, x: 0.741, y: -0.158, z: -0.651, E: 0.464 },
    "470": { id: 470, x: 0.709, y: -0.041, z: 0.698, E: 0.487 }
  },
  "192.168.0.84": {
    "2":  { id: 2,  x: 0.621, y:  0.129, z: 0.657, E: 0.313 },
    "5":  { id: 5,  x: -0.006, y: 0.009, z: 0.946, E: 0.465 },
    "10": { id: 10, x: 0.621, y: -0.104, z: 0.673, E: 0.349 },
    "18": { id: 18, x: 0.130, y: -0.496, z: 0.772, E: 0.281 },
    "23": { id: 23, x: -0.017, y: 0.526, z: 0.806, E: 0.284 },
    "37": { id: 37, x: -0.152, y: -0.170, z: 0.926, E: 0.318 }
  }
};



const micPositions = {
  "192.168.0.84":  { x: 0, y: 0, z: 0 },
  "192.168.0.55":  { x: 0, y: 1, z: 0 },
  "192.168.0.138": { x: -1, y: 0, z: 0 }
};
function normalize(vec) {
  const mag = Math.sqrt(vec.x**2 + vec.y**2 + vec.z**2);
  return { x: vec.x / mag, y: vec.y / mag, z: vec.z / mag };
}

function transformToOrigin(ip, vec) {
  const pos = micPositions[ip];
  return {
    x: vec.x - pos.x,
    y: vec.y - pos.y,
    z: vec.z - pos.z
  };
}

function allSameSign(vectors, axis) {
  const signs = vectors.map(v => Math.sign(v[axis]));
  const allPositive = signs.every(s => s > 0);
  const allNegative = signs.every(s => s < 0);
  return allPositive || allNegative;
}

function evaluateDirectionalConsensus(threshold = 2) {
  console.time("⏱️ Relative Direction Consensus");
  const micIPs = Object.keys(averagedBogey);
  if (micIPs.length < 2) return;

  const validCombos = [];

  const idLists = micIPs.map(ip => Object.keys(averagedBogey[ip]));

  function cartesianProduct(arrays) {
    return arrays.reduce((acc, curr) =>
      acc.flatMap(a => curr.map(b => [...a, b]))
    , [[]]);
  }

  const allCombos = cartesianProduct(idLists);

  console.log(`📡 Evaluating across ${micIPs.length} mics and ${allCombos.length} combos\n`);

  allCombos.forEach(idCombo => {
    const transformed = idCombo.map((id, i) => {
      const ip = micIPs[i];
      const vec = averagedBogey[ip][id];
      return transformToOrigin(ip, vec);
    });

    const xAgree = allSameSign(transformed, 'x');
    const yAgree = allSameSign(transformed, 'y');
    const zAgree = allSameSign(transformed, 'z');

    const allAgree = xAgree && yAgree && zAgree;
    const comboID = idCombo.join('_');

    if (allAgree) {
      validCombos.push(idCombo);
    } else {
      console.log(`❌ Rejected Combo ${comboID}`);
      console.log(`   x: ${xAgree ? '✅' : '❌'}, y: ${yAgree ? '✅' : '❌'}, z: ${zAgree ? '✅' : '❌'}\n`);
    }
  });

  console.log(`\n🎯 Valid Combos (${validCombos.length} total):`);
  validCombos.forEach(ids => {
    console.log(`✅ Meta ID: ${ids.join('_')}`);
  });

  console.timeEnd("⏱️ Relative Direction Consensus");
}

evaluateDirectionalConsensus();
