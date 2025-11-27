
const { fetchMicLocations } = require('./fetchLayout');
const io = require('socket.io-client');

const mainServerSocket = io('http://localhost:3000', {
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionAttempts: 10
});

mainServerSocket.on('connect', () => {
  console.log('✅ metaTrackListener connected to main server (port 3000) for triangulation emission');
});

mainServerSocket.on('disconnect', () => {
  console.log('❌ metaTrackListener disconnected from main server');
});

mainServerSocket.on('connect_error', (error) => {
  console.error('❌ Connection error to main server:', error.message);
});


// 🔧 Global flags
global.socketDebug = true;
global.bogeyDebug = true;
global.comboDebug = true;
global.trackDebug = false;
global.kalmanPrepDebug = false;
global.kalmanMotionDebug = true;
global.kalmanCoreDebug = true;
global.triangulateDebug = true;

global.timestampThresholdMs = 5000;
global.anchorCorrectionEnabled = true;
global.comboPurgeRate = 30000;
global.summaryBogeyLength = 5000;
global.KalmanQueueUpdate = 1000;

// 🔧 Inject processors
require('./socketConnect');
require('./fetchLayout');
require('./bogeyProcessor');
require('./comboEvaluator');
require('./trackManager');
require('./kalmanPrep');
require('./kalmanMotion')(mainServerSocket);
require('./kalmanCore');
require('./triangulateMaps');

// 🔧 Main boot sequence
(async () => {
  await fetchMicLocations();

  setInterval(global.printBogeySummary, global.summaryBogeyLength);
  setInterval(() => global.updateKalmanQueues(mainServerSocket), global.KalmanQueueUpdate);
})();
