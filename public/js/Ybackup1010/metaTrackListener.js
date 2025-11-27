// 🔧 Global flags
global.socketDebug = true;        // Enable socket connection printing
global.bogeyDebug = true // Enable bogey processing printing
global.comboDebug = false    // Enable combo evaluation printing
global.trackDebug = true            // Enable summary printing
global.kalmanPrepDebug = false;        // Enable Kalman prep printing
global.kalmanMotionDebug = true;      // Enable Kalman core printing
global.kalmanCoreDebug = true; // Enable motion filter printing


global.timestampThresholdMs = 5000;   // Max allowed timestamp drift (ms)
global.anchorCorrectionEnabled = true; // Allow SSH time reset on anchor
global.comboPurgeRate = 30000;         // Purge old combos every 30s
global.summaryBogeyLength = 10000;      // Summary bogey time window (ms)
global.KalmanQueueUpdate = 1000;       // Update Kalman queues every

// 🔧 Mic position mapping (IP → realtive position )
global.micPositions = {
  "192.168.0.84":  { x: 0, y: 0, z: 0 },     // Anchor
  "192.168.0.55":  { x: 0, y: 1, z: 0 },     // Pair 2
  "192.168.0.138": { x: -1, y: 0, z: 0 },     // Pair 1
  "10.127.211.244":  { x: 0, y: 0, z: 0 },     // Anchor
  "10.127.211.145":  { x: 0, y: 1, z: 0 },     // Pair 2
  "10.127.211.72": { x: -1, y: 0, z: 0 }     // Pair 1
};


// 🔧 Inject processors
// 🔧 Inject processors
require('./trackManager');
require('./comboEvaluator'); 
require('./bogeyProcessor');
require('./socketConnect');
require('./kalmanPrep');
require('./kalmanMotion');  // 🔱🕉️ Promotes combos based on motion symmetry
require('./kalmanCore');    // 🛰️ Fuses SuperWinners into SuperTracks

// 🔧 Conditional summary loop
  setInterval(global.printBogeySummary, summaryBogeyLength);

  setInterval(global.updateKalmanQueues, KalmanQueueUpdate); 


 

