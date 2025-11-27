global.activeCombos = global.activeCombos || {}; // comboID → { tStart, type }
global.comboQueues = global.comboQueues || {};   // comboID → { subQueues: { ip:id → [] }, lastFlushTS }

const fs = require('fs');
const alignedLogStream = fs.createWriteStream('motionKalmanAligned.txt', { flags: 'a' });

const ALIGNMENT_WINDOW_MS = 500;
const SLIDE_INTERVAL_MS = 100;
const MAX_QUEUE_DEPTH = 50;

global.trackManager = function () {
  const now = Date.now();
  const newCombos = [];
  const deletedCombos = [];

  const retainedCombos = global.comboMemory?.lastFrame?.retainedCombos || [];
  const recentNewCombos = global.comboMemory?.lastFrame?.newCombos || [];
  const trackedCombos = [...retainedCombos, ...recentNewCombos];

  const triplets = trackedCombos.filter(id => id.split('_').length === 3);
  const pairs = trackedCombos.filter(id => id.split('_').length === 2);
  const prunedPairs = pairs.filter(pairID => {
    const pairSet = new Set(pairID.split('_'));
    return !triplets.some(tripID => {
      const tripSet = new Set(tripID.split('_'));
      return [...pairSet].every(p => tripSet.has(p));
    });
  });

  const finalComboIDs = [...triplets, ...prunedPairs];
  const currentSet = new Set(Object.keys(global.activeCombos));
  const incomingSet = new Set(finalComboIDs);

  finalComboIDs.forEach(comboID => {
    if (!global.activeCombos[comboID]) {
      global.activeCombos[comboID] = {
        tStart: now,
        type: comboID.split('_').length === 3 ? 'Triplet' : 'Pair'
      };
      newCombos.push(comboID);
    }
  });

  trackedCombos.forEach(comboID => {
    if (!global.comboQueues[comboID]) {
      global.comboQueues[comboID] = {
        subQueues: {},
        lastFlushTS: 0
      };
    }

    const subQueue = global.comboQueues[comboID].subQueues;
    const parts = comboID.split('_');

    parts.forEach(part => {
      const [ipSuffix, id] = part.split(':');
      const ip = Object.keys(global.micPositions).find(ip => ip.endsWith(ipSuffix));
      if (!ip || !global.bogeyMatrix) return;

      global.bogeyMatrix.forEach(row => {
        const tracks = row.columns?.[ip];
        if (!Array.isArray(tracks)) return;

        tracks.forEach(track => {
          if (`${ip}:${track.id}` !== `${ip}:${id}`) return;
          const key = `${ip}:${id}`;
          if (!subQueue[key]) subQueue[key] = [];
          subQueue[key].push({
            timeStamp: track.timeStamp,
            x: track.x,
            y: track.y,
            z: track.z,
            E: track.activity ?? 0
          });
          if (subQueue[key].length > MAX_QUEUE_DEPTH) subQueue[key].shift();
        });
      });
    });
  });

  [...currentSet].forEach(comboID => {
    if (!incomingSet.has(comboID)) {
      deletedCombos.push(comboID);
      delete global.activeCombos[comboID];
      delete global.comboQueues[comboID];
    }
  });

  if (global.trackDebug) {
    console.log(`\n🎯 Current Valid Combos (${finalComboIDs.length} total):`);
    finalComboIDs.forEach(comboID => {
      const meta = global.activeCombos?.[comboID];
      const start = meta?.tStart || now;
      const durationSec = Math.max(0, ((now - start) / 1000).toFixed(0));
      const mins = Math.floor(durationSec / 60);
      const secs = durationSec % 60;
      const durationStr = `${mins} mins ${secs} secs`;
      const type = meta?.type || 'unknown';
      console.log(`✅ Meta ID: ${comboID} → ${type} (tracked for ${durationStr})`);
    });

    if (newCombos.length > 0) {
      console.log(`\n🆕 New Combos Added (${newCombos.length}):`);
      newCombos.forEach(id => console.log(`✅ Meta ID: ${id}`));
    }

    if (deletedCombos.length > 0) {
      console.log(`\n❌ Combos Deleted (${deletedCombos.length}):`);
      deletedCombos.forEach(id => console.log(`❌ Meta ID: ${id}`));
    }
  }
};

// ♻️ Purge retained combos every 30 seconds
setInterval(() => {
  if (global.comboMemory?.seenCombos) {
    const count = global.comboMemory.seenCombos.size;
    global.comboMemory.seenCombos.clear();
    if (global.trackDebug) {
      console.log(`♻️ Purged ${count} retained combos from memory for reevaluation`);
    }
  }
}, global.comboPurgeRate);

// 🔄 Sliding alignment loop
setInterval(() => {
  const now = Date.now();

  Object.entries(global.comboQueues).forEach(([comboID, combo]) => {
    const parts = comboID.split('_');
    const subQueue = combo.subQueues;
    const ready = parts.every(part => {
      const ip = Object.keys(global.micPositions).find(ip => ip.endsWith(part.split(':')[0]));
      const key = `${ip}:${part.split(':')[1]}`;
      return Array.isArray(subQueue[key]) && subQueue[key].length > 0;
    });

    if (ready) {
      const aligned = parts.map(part => {
        const ip = Object.keys(global.micPositions).find(ip => ip.endsWith(part.split(':')[0]));
        const key = `${ip}:${part.split(':')[1]}`;
        return subQueue[key].shift();
      });

      const logLine = `✅ Aligned Combo ${comboID} @ ${new Date(now).toISOString()}:\n` +
        aligned.map((d, i) => {
          const part = parts[i];
          return `  ${part} → x=${d.x.toFixed(3)} y=${d.y.toFixed(3)} z=${d.z.toFixed(3)} E=${d.E.toFixed(3)} TS=${d.timeStamp}`;
        }).join('\n') + '\n\n';

     // alignedLogStream.write(logLine);
      combo.lastFlushTS = now;

      if (global.kalmanManager?.ingestAlignedCombo) {
        global.kalmanManager.ingestAlignedCombo(comboID, aligned);
      }
    } else if (now - combo.lastFlushTS > ALIGNMENT_WINDOW_MS) {
      parts.forEach(part => {
        const ip = Object.keys(global.micPositions).find(ip => ip.endsWith(part.split(':')[0]));
        const key = `${ip}:${part.split(':')[1]}`;
        if (Array.isArray(subQueue[key])) subQueue[key] = [];
      });
      combo.lastFlushTS = now;
    }
  });
}, SLIDE_INTERVAL_MS);

