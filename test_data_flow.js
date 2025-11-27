// Test script to verify data flow from test data to 3D visualization
const http = require('http');

// Test data in the same format as the JSON files
const testPotsData = {
    "timeStamp": 1,
    "src": [
        { "x": 0.5, "y": 0.3, "z": 0.2, "E": 0.7 },
        { "x": -0.3, "y": 0.7, "z": 0.1, "E": 0.5 },
        { "x": 0.1, "y": -0.4, "z": 0.5, "E": 0.8 }
    ]
};

const testTracksData = {
    "timeStamp": 1,
    "src": [
        { "id": 1, "tag": "test1", "x": 0.5, "y": 0.3, "z": 0.2, "activity": 0.8 },
        { "id": 2, "tag": "test2", "x": -0.3, "y": 0.7, "z": 0.1, "activity": 0.6 },
        { "id": 3, "tag": "test3", "x": 0.1, "y": -0.4, "z": 0.5, "activity": 0.9 }
    ]
};

// Send test data to main server
async function sendTestData() {
    console.log('Sending test data to main server...');
    
    // Send pots data
    await sendToMainServer(9003, testPotsData);
    console.log('✅ Sent pots data');
    
    // Send tracks data
    await sendToMainServer(9002, testTracksData);
    console.log('✅ Sent tracks data');
    
    console.log('Test data sent successfully! Check the Live Monitoring page.');
}

// Send data to main server via HTTP
async function sendToMainServer(port, data) {
    return new Promise((resolve, reject) => {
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

// Run the test
sendTestData().catch(console.error);
