// 🔧 Global flags
global.bogeyDebug = true; 
global.trackDebug = true;             // Enable summary printing
global.socketDebug = true;             // Enable socket connections
global.comboDebug = true;              // Enable combo evaluation printing
global.timestampThresholdMs = 10000;   // Max allowed timestamp drift (ms)
global.anchorCorrectionEnabled = true; // Allow SSH time reset on anchor


// 🔧 Mic position mapping (IP → physical location)
global.micPositions = {
  "192.168.0.84":  { x: 0, y: 0, z: 0 },     // Anchor
  "192.168.0.55":  { x: 0, y: 1, z: 0 },     // Pair 2
  "192.168.0.138": { x: -1, y: 0, z: 0 }     // Pair 1
};


// 🔧 Inject processors
require('./trackManager');
require('./comboEvaluator'); 
require('./bogeyProcessor');
require('./socketConnect');

// 🔧 Conditional summary loop
  setInterval(global.printBogeySummary, 5000);

