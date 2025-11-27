// Test data sender for ZODAS visualization
// Sends JSON data to TCP ports 9002 and 9003

const net = require('net');
const fs = require('fs');
const path = require('path');

// Parse JSON objects (multi-line JSON objects)
const parseJSONObjects = (text) => {
  const objects = [];
  let currentObject = '';
  let braceCount = 0;
  let inString = false;
  let escapeNext = false;
  
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    
    if (escapeNext) {
      currentObject += char;
      escapeNext = false;
      continue;
    }
    
    if (char === '\\') {
      escapeNext = true;
      currentObject += char;
      continue;
    }
    
    if (char === '"' && !escapeNext) {
      inString = !inString;
    }
    
    if (!inString) {
      if (char === '{') {
        braceCount++;
      } else if (char === '}') {
        braceCount--;
      }
    }
    
    currentObject += char;
    
    if (braceCount === 0 && currentObject.trim()) {
      try {
        const obj = JSON.parse(currentObject.trim());
        objects.push(obj);
      } catch (error) {
        console.warn('Failed to parse JSON object:', currentObject.substring(0, 100) + '...');
      }
      currentObject = '';
    }
  }
  
  return objects;
};

// Load data
console.log('Loading JSON data files...');
const potsRecords = parseJSONObjects(fs.readFileSync('1507250909_ChatakX1_pots.json', 'utf8'));
const tracksRecords = parseJSONObjects(fs.readFileSync('1507250909_ChatakX1_tracks.json', 'utf8'));

console.log(`Loaded ${potsRecords.length} pots records and ${tracksRecords.length} tracks records`);

// TCP client function
function sendToPort(port, data) {
  return new Promise((resolve, reject) => {
    const client = new net.Socket();
    
    client.connect(port, 'localhost', () => {
      const jsonData = JSON.stringify(data) + '\n';
      client.write(jsonData);
      client.destroy();
      resolve();
    });
    
    client.on('error', (err) => {
      console.error(`Error connecting to port ${port}:`, err.message);
      reject(err);
    });
    
    // Add timeout
    client.setTimeout(5000, () => {
      console.error(`Timeout connecting to port ${port}`);
      client.destroy();
      reject(new Error('Connection timeout'));
    });
  });
}

// Send data function
async function sendData() {
  const maxRecords = Math.min(potsRecords.length, tracksRecords.length);
  let currentIndex = 0;
  
  console.log(`Starting data transmission of ${maxRecords} records...`);
  console.log('Make sure the server is running on ports 9002, 9003, and 3000');
  
  const interval = setInterval(async () => {
    if (currentIndex >= maxRecords) {
      console.log('Data transmission complete');
      clearInterval(interval);
      return;
    }
    
    try {
      // Send pots data to port 9003 (TCP)
      await sendToPort(9003, potsRecords[currentIndex]);
      
      // Send tracks data to port 9002 (TCP)
      await sendToPort(9002, tracksRecords[currentIndex]);
      
      // Also send data to main server via HTTP for testing
      await sendToMainServer(9003, potsRecords[currentIndex]);
      await sendToMainServer(9002, tracksRecords[currentIndex]);
      
      if (currentIndex % 100 === 0) {
        console.log(`Sent record ${currentIndex + 1}/${maxRecords}`);
      }
      currentIndex++;
      
    } catch (error) {
      console.error(`Error sending record ${currentIndex + 1}:`, error.message);
      // Continue with next record even if one fails
      currentIndex++;
    }
  }, 100); // Send every 100ms (10 FPS)
}

// Send data to main server via HTTP
async function sendToMainServer(port, data) {
  return new Promise((resolve, reject) => {
    const http = require('http');
    
    const postData = JSON.stringify({ port, data });
    
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: '/simulate-data',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };
    
    const req = http.request(options, (res) => {
      res.on('data', () => {});
      res.on('end', () => resolve());
    });
    
    req.on('error', (err) => {
      console.error(`Error sending to main server: ${err.message}`);
      reject(err);
    });
    
    req.write(postData);
    req.end();
  });
}

// Start sending data
sendData().catch(console.error);
