const { io } = require('socket.io-client');

const socket = io('http://localhost:3000');

socket.on('connect', () => {
  console.log('✅ Connected to port 3000');
});

socket.on('triangulatedPosition', (data) => {
  console.log('📍 Received triangulated position:', data);
});

socket.on('connect_error', (err) => {
  console.error('❌ Connection error:', err.message);
});
