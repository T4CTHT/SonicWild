const io = require('socket.io-client');

if (global.socketDebug) {
  const PORTS = Array.from({ length: 11 }, (_, i) => 9090 + i);

  PORTS.forEach(port => {
    const socket = io(`http://localhost:${port}`);

    socket.on('connect', () => {
      console.log(`✅ Connected to meta-Kalman socket on port ${port}`);
    });

    socket.on('meta_track_info', (data) => {
      global.handleTrackPacket(data); // Forward to bogeyProcessor
    });

    socket.on('disconnect', () => {
      console.log(`❌ Disconnected from port ${port}`);
    });
  });
}
