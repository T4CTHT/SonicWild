const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const fs = require('fs');
const path = require('path');
const net = require('net');
const { StringDecoder } = require('string_decoder');
const cors = require('cors');
const { fork } = require('child_process');
const bodyParser = require('body-parser');
const { NodeSSH } = require('node-ssh');
const DatabaseManager = require('./database_manager');
const ssh = new NodeSSH();


const port = 3000; // Server port
const os = require('os');
const osUtils = require('os-utils');
const { exec } = require('child_process');
const ipToPortMap = new Map();
let nextAvailablePort = 8080; // Start assigning ports from 8080
const assignedPorts = new Set();
const metaKalmanPorts = new Map(); // IP → meta-Kalman fusion port
let nextMetaKalmanPort = 9090;     // Start assigning from port 9090

const ipQueues = new Map(); // IP → array of JSON payloads

const metaServer = require('http').createServer();
const metaIo = require('socket.io')(metaServer, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});
metaServer.listen(9090, () => {
  console.log("Meta fusion server listening on port 9090");
});

    metaIo.on('connection', (socket) => {
    console.log('✅ Socket.IO client connected to meta fusion');

    socket.on('meta_track_info', (data) => {
        console.log('📡 Received meta_track_info:\n', JSON.stringify(data, null, 2));

        const tcpClient = net.createConnection({ host: '172.27.143.159', port: 9091 }, () => {
        console.log('✅ TCP connection established to WSL listener');
        tcpClient.write(JSON.stringify(data) + '\n');
        tcpClient.end();
        });

        tcpClient.on('error', (err) => {
        console.error(`❌ TCP forward error: ${err.message}`);
        });

         socket.on('triangulatedPosition', (data) => {
           console.log('🎯 Received triangulatedPosition from C++:', data);
        
         // Forward to main server (port 3000) so frontend can receive it
           if (global.io) {
             global.io.emit('triangulatedPosition', data);
           console.log('✅ Forwarded triangulation to main server');
         }
       });
    });
    

  socket.on('meta_track_info', (data) => {
    console.log('📡 Received meta_track_info:\n', JSON.stringify(data, null, 2));

        // 🔁 Forward to C listener via raw TCP
    const tcpClient = net.createConnection({ host: '172.27.143.159', port: 9091 }, () => {
    tcpClient.write(JSON.stringify(data) + '\n');
    tcpClient.end();
    });

    tcpClient.on('error', (err) => {
    console.error(`❌ TCP forward error: ${err.message}`);
    });

  });
});


// Ensure paths are relative
const publicDirectoryPath = path.join(__dirname, 'public');
const indexHTMLPath = path.join(publicDirectoryPath, 'html/index.html');
let globalProjectName = null;
let globalDeviceId = null;
let startViewerFlag = false;
let lastOpenedLink = null;

global.PortForSession = null; // Store globally


let globalSettings = {}; // Store values for access

// Initialize database
const database = new DatabaseManager();

// Initialize the server
const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

global.io = io;

io.on('connection', (socket) => {
  console.log('✅ Frontend connected:', socket.id);

  socket.on('triangulatedPosition', (data) => {
    console.log('📡 Received triangulatedPosition from metaTrackListener');
    io.emit('triangulatedPosition', data); // Broadcast to all frontend clients
  });
});


// Middleware
app.use(express.static(publicDirectoryPath)); // Serve static files from the "public" directory
app.use(cors());
app.use(express.json());
app.use(bodyParser.json());
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
    next();
});

app.get("/familiar-ips", (req, res) => {
  const filePath = path.join(__dirname, "src", "network", "ssh_success.json");
  if (!fs.existsSync(filePath)) return res.json([]);
  try {
    const data = JSON.parse(fs.readFileSync(filePath));
    res.json(Array.isArray(data) ? data : []);
  } catch {
    res.json([]);
  }
});

// Serve the root HTML file
app.get('/', (req, res) => {
    res.sendFile(indexHTMLPath);
});


// Serve JSON files for data simulation
app.use(express.static(__dirname));

// Data simulation endpoint
app.post('/simulate-data', (req, res) => {
    try {
        console.log('Received simulate-data request:', req.body);
        
        if (!req.body) {
            return res.status(400).json({ error: 'Request body is missing' });
        }
        
        const { port, data } = req.body;
        
        if (!port || !data) {
            return res.status(400).json({ error: 'Missing port or data in request body' });
        }
        
        if (port === 9002) {
            // Send tracks data via Socket.IO to main server (port 3000)
            console.log('Emitting tracks data:', data);
            io.emit('tracks', data);
        } else if (port === 9003) {
            // Send pots data via Socket.IO to main server (port 3000)
            console.log('Emitting pots data:', data);
            io.emit('pots', data);
        } else {
            return res.status(400).json({ error: 'Invalid port. Expected 9002 or 9003' });
        }
        
        res.json({ success: true });
    } catch (error) {
        console.error('Error in simulate-data endpoint:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});


////////////////////////////

// POST endpoint to save formatted mic locations
app.post('/api/mic-locations', async (req, res) => {
  try {
    const { micLocations } = req.body;
   
    if (!micLocations || !Array.isArray(micLocations)) {
      return res.status(400).json({
        error: 'Invalid data format. Expected micLocations array.'
      });
    }

    // Filter only online mics (double-check on backend too)
    const onlineMics = micLocations.filter(mic => mic.online === true);

    if (onlineMics.length === 0) {
      return res.status(400).json({
        error: 'No online microphones to save'
      });
    }

    // Format mic locations - extract lat/lng from position object
    const formattedMicLocations = onlineMics.map(mic => {
      const lat = mic.position?.lat ?? mic.lat ?? 0;
      const lng = mic.position?.lng ?? mic.lng ?? 0;
     
      const { position, ...restOfMic } = mic;
     
      return {
        ...restOfMic,
        lat: lat,
        lng: lng
      };
    });

    console.log(`📍 Received ${formattedMicLocations.length} online mic locations`);
    console.log('Sample mic location:', formattedMicLocations[0]);

    // Save to database without project association
    // You can either:
    // 1. Store in a separate collection
    // 2. Create a default project
    // 3. Store globally
    
    // Example: Save to a global mic locations storage
    if (!database.data.micLocations) {
      database.data.micLocations = [];
    }
    
    database.data.micLocations = formattedMicLocations;
    database.data.lastUpdated = new Date().toISOString();
    
    database.saveDatabase(database.data);
   
    console.log(`✅ Saved ${formattedMicLocations.length} online mic locations`);
    
    res.status(200).json({
      success: true,
      message: 'Online mic locations saved successfully',
      count: formattedMicLocations.length,
      micLocations: formattedMicLocations
    });
  } catch (error) {
    console.error('❌ Error saving mic locations:', error);
    res.status(500).json({
      error: 'Failed to save mic locations',
      details: error.message
    });
  }
});

// GET endpoint to retrieve mic locations
app.get('/api/mic-locations', (req, res) => {
  try {
    const { projectId } = req.query;
   
    // Force reload database from file to get latest data
    database.reloadDatabase();
   
    if (projectId) {
      // If projectId is provided, filter by projectName
      const allMicLocations = database.data.micLocations || [];
      const projectMics = allMicLocations.filter(mic => mic.projectName === projectId);
      
      res.json({
        success: true,
        micLocations: projectMics,
        projectName: projectId,
        count: projectMics.length
      });
    } else {
      // Return all mic locations from global storage
      const allMicLocations = database.data.micLocations || [];
     
      res.json({
        success: true,
        micLocations: allMicLocations,
        count: allMicLocations.length
      });
    }
  } catch (error) {
    console.error('❌ Error retrieving mic locations:', error);
    res.status(500).json({
      error: 'Failed to retrieve mic locations',
      details: error.message
    });
  }
});

// GET endpoint to retrieve mic locations by device IP
app.get('/api/mic-locations/device/:deviceIp', (req, res) => {
  try {
    const { deviceIp } = req.params;
    
    // Get from global mic locations storage
    const allMicLocations = database.data.micLocations || [];
    const micLocations = allMicLocations.filter(mic => mic.ip === deviceIp);
   
    res.json({
      success: true,
      micLocations,
      deviceIp,
      count: micLocations.length
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to retrieve mic locations',
      details: error.message
    });
  }
});

// Optional: GET endpoint to retrieve only ONLINE mic locations
app.get('/api/mic-locations/online', (req, res) => {
  try {
    database.reloadDatabase();
    
    const allMicLocations = database.data.micLocations || [];
    const onlineMics = allMicLocations.filter(mic => mic.online === true);
   
    res.json({
      success: true,
      micLocations: onlineMics,
      count: onlineMics.length
    });
  } catch (error) {
    console.error('❌ Error retrieving online mic locations:', error);
    res.status(500).json({
      error: 'Failed to retrieve online mic locations',
      details: error.message
    });
  }
});
//////////////////////////////


app.post('/bandpass', async (req, res) => {
  const { ip, lowHz, highHz } = req.body;

  if (!ip || !lowHz || !highHz) {
    console.error('Missing parameters in bandpass request:', req.body);
    return res.status(400).json({ error: 'Missing ip, lowHz, or highHz' });
  }

  const ipAddress = ip;
  const userId = 'chatak';
  const password = 'chatak';
  const combinedCommand = `python3 /home/chatak/ChatakGUI/update_bandpass.py ${lowHz} ${highHz}`;

  try {
    console.log(`Connecting to ${ipAddress} with user ${userId}...`);
    await ssh.connect({
      host: ipAddress,
      username: userId,
      password: password,
    });

    console.log('SSH connection established. Executing combinedCommand...');
    console.log(`Command: ${combinedCommand}`);

    const result = await ssh.execCommand(combinedCommand);

    if (result.stderr) {
      console.error(`Command execution error: ${result.stderr}`);
      return res.status(500).json({ error: result.stderr });
    } else {
      console.log(`Commands executed successfully: ${result.stdout}`);
      return res.status(200).json({ 
        success: true, 
        message: 'Bandpass filter applied successfully!',
        stdout: result.stdout 
      });
    }
  } catch (error) {
    console.error(`exec error: ${error.message}`);
    return res.status(500).json({ error: error.message });
  } finally {
    ssh.dispose();
  }
});


// Start listening on the port
server.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    console.log(`Frontend available at http://localhost:8080`);
    console.log(`Backend API available at http://localhost:${port}`);
});

app.use(express.static('public'));
app.use(express.json());
app.use(bodyParser.json());

app.post('/sync-values', async (req, res) => {
    const { ipAddress, userId, password } = req.body;
    const configDir = '/home/chatak/ChatakGUI/config';

    try {
        console.log(`Connecting to ${ipAddress} as ${userId}...`);
        await ssh.connect({ host: ipAddress, username: userId, password: password });
        console.log(`Connected to ${ipAddress}.`);

        // Read config files
        const files = ['device_id.txt', 'pause.txt', 'project_name.txt', 'record.txt', 'sleep.txt', 'wake.txt'];
        const readFile = async (file) => {
            const result = await ssh.execCommand(`cat ${configDir}/${file}`);
            if (result.stderr) throw new Error(`Error reading ${file}: ${result.stderr}`);
            return result.stdout.trim();
        };

        const values = await Promise.all(files.map(file => readFile(file)));
        const [deviceId, pauseMin, projectName, recordMin, sleepTime, wakeTime] = values;

        // Assign dynamic port if not already assigned
        if (!global.PortForSession) {
            global.PortForSession = await assignPortToIp(ipAddress);
        }

        // Store everything in globalSettings
        globalSettings = { 
            deviceId, 
            pauseMin, 
            projectName, 
            recordMin, 
            sleepTime, 
            wakeTime, 
            PortForSession: global.PortForSession // Include assigned port
        };

        console.log(globalSettings);
        res.json(globalSettings);

    } catch (error) {
        console.error(`Error reading config files: ${error.message}`);
        res.status(500).send(`Error reading config files: ${error.message}`);
    } finally {
        ssh.dispose();
    }
});

// New Route to Access Global Settings
app.get('/global-settings', (req, res) => {
    if (Object.keys(globalSettings).length === 0) {
        return res.status(404).json({ error: "Settings not available. Run sync first." });
    }
    res.json(globalSettings);
});


////////////////////////////////////////////////////////////////////////////////////////////


function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function getMetaKalmanPortForIp(ip) {
  if (metaKalmanPorts.has(ip)) return metaKalmanPorts.get(ip);

  for (let port = nextMetaKalmanPort; port <= 9100; port++) {
    const available = await isPortAvailable(port);
    if (available) {
      metaKalmanPorts.set(ip, port);
      nextMetaKalmanPort = port + 1;
      return port;
    }
  }

  throw new Error("⚠️ No available meta-Kalman port between 9090–9100");
}

////////////////////////////////////////////////////////////////////////////////////////////

// Enhanced JSON Parsing Logic
let remainingData = ''; // Buffer for incomplete JSON fragments
let totalRead = 0; // Count of JSON objects read
let totalParsed = 0; // Count of successfully parsed JSON objects
let totalFailed = 0; // Count of failed JSON parses
const activeServers = {}; // Global map to track active servers

function parseData(data) {
    const decoder = new StringDecoder('utf8');
    let stream = remainingData + decoder.write(data); // Combine previous buffer with new data
    let startIndex = 0, bracesCount = 0;

    const jsonObjects = []; // List to hold complete JSON objects

    for (let i = 0; i < stream.length; i++) {
        if (stream[i] === '{') {
            bracesCount++;
        } else if (stream[i] === '}') {
            bracesCount--;
            if (bracesCount === 0) {
                const jsonString = stream.slice(startIndex, i + 1); // Found a complete JSON object
                try {
                    jsonObjects.push(JSON.parse(jsonString)); // Parse and store the JSON object
                    totalParsed++;
                } catch (err) {
                    console.error('JSON parse error:', err.message, 'Data:', jsonString);
                    totalFailed++;
                }
                totalRead++;
                startIndex = i + 1; // Update start index for the next JSON object
            }
        }
    }

    remainingData = stream.slice(startIndex); // Save incomplete fragment in the buffer
    fs.appendFileSync('log.txt', `Read: ${totalRead}, Parsed: ${totalParsed}, Failed: ${totalFailed}\n`, 'utf8');
    return jsonObjects;
}

      function startIpWorker(ip) {
        if (ipQueues.has(ip)) return; // Already running

        ipQueues.set(ip, []);

        Promise.all([
          assignPortToIp(ip),            // Per-IP telemetry port
          getMetaKalmanPortForIp(ip)     // Meta-Kalman fusion port
        ]).then(([assignedPort, fusionPort]) => {
          const io = createServerForPort(assignedPort);     // Per-IP socket
          const fusionIo = createServerForPort(fusionPort); // Meta-Kalman socket

          async function loop() {
            while (true) {
              const queue = ipQueues.get(ip);
              if (!queue || queue.length === 0) {
                await wait(10); // Avoid busy loop
                continue;
              }

              const { type, payload } = queue.shift();

              try {
                io.emit(type, payload); // Emit to per-IP socket

                // 🧠 Inject id and tag if missing
                if (Array.isArray(payload.src)) {
                  payload.src.forEach(track => {
                    if (!('id' in track)) track.id = -1;
                    if (!('tag' in track)) track.tag = 'unknown';
                    if (!('E' in track)) track.E = track.activity ?? 'N/A';
                  });
                }

                fusionIo.emit("meta_track_info", {
                  ip,
                  timeStamp: payload.timeStamp,
                  src: payload.src
                }); // Emit to meta-Kalman fusion socket
              } catch (err) {
                console.error(`❌ Emit error for ${ip}:`, err.message);
              }
            }
          }

          loop(); // Start the worker
        });
      }


    async function handleParsedData(dataType, jsonObjects, port, srcIp) {
      startIpWorker(srcIp); // Ensure worker is running

      const queue = ipQueues.get(srcIp);
      jsonObjects.forEach(json => {
        queue.push({ type: dataType, payload: json });
      });
    }



// Check if a port is available
const isPortAvailable = (port) => {
    return new Promise((resolve) => {
        const server = net.createServer();
        server.once('error', () => resolve(false)); // Port is in use
        server.once('listening', () => {
            server.close(() => resolve(true)); // Port is free
        });
        server.listen(port);
    });
};

// Assign a port to an IP dynamically
async function assignPortToIp(srcIp) {
    // Check if the IP already has an assigned port
    if (ipToPortMap.has(srcIp)) {
        console.log(`Reassigning existing port ${ipToPortMap.get(srcIp)} to IP ${srcIp}`);
        return ipToPortMap.get(srcIp);
    }

    let port = nextAvailablePort;

    // Find the next available port
    while (!(await isPortAvailable(port))) {
        console.log(`Port ${port} is occupied. Trying ${port + 1}...`);
        port++; // Increment port if it's occupied
    }

    // Assign the available port to the IP
    ipToPortMap.set(srcIp, port);
    nextAvailablePort = port + 1; // Increment for the next assignment

    console.log(`Assigned port ${port} to IP ${srcIp}`);
    return port;
}

function createServerForPort(port) {
    if (!activeServers[port]) { // Check if a server already exists for this port
        const server = http.createServer(app);
        const io = socketIo(server, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"]
            }
        });

        io.on('connection', (socket) => {
            console.log(`A user connected on port ${port}`);
            socket.on('disconnect', () => {
                console.log(`User disconnected from port ${port}`);
            });
        });

        server.listen(port, () => {
            console.log(`HTTP server listening on port ${port}`);
        });

        activeServers[port] = io; // Store the Socket.IO instance in the activeServers map
    }

    return activeServers[port]; // Return the existing or newly created server
}

function createTcpServer(port, dataType) {
    net.createServer((socket) => {
        const srcIp = socket.remoteAddress.split(':').pop();
        console.log(`Connection received on port ${port} from IP: ${srcIp}`);

        socket.on('data', (data) => {
            const parsedObjects = parseData(data); // Parse incoming data into JSON objects
            if (parsedObjects.length > 0) {
                handleParsedData(dataType, parsedObjects, port, srcIp); // Process each parsed JSON object
            } else {
                console.error('No valid JSON objects found in the received data.');
            }
        });

        socket.on('error', (err) => {
            console.error('Socket error:', err.message);
        });
    }).listen(port, () => {
        console.log(`TCP server listening on port ${port} for ${dataType}`);
    });
}
//////////////////////////////////////////////////////////////////////////////////////////////

app.post('/sync-time', (req, res) => {
  const { ips } = req.body;

  if (!Array.isArray(ips) || ips.length === 0) {
    console.error("❌ No IPs provided for time sync.");
    return res.status(400).json({ error: "No IPs provided for time sync." });
  }

  const ipList = ips.join(','); // ✅ Convert array to comma-separated string

  const command = `powershell.exe -ExecutionPolicy Bypass -File "./public/scripts/sync-time.ps1" -ips ${ipList}`;

  exec(command, (error, stdout, stderr) => {
    if (error) {
      console.error("❌ Time sync failed:", error.message);
      return res.status(500).json({ error: error.message });
    }

    console.log("🕒 Time sync output:\n", stdout);
    res.json({ message: "Time sync completed", output: stdout });
  });
});


app.post('/updateSettings', async (req, res) => {
    const { projectName, deviceId, recordMin, pauseMin, wakeTime, sleepTime, ipAddress, userId, password } = req.body;

    console.log(`Received settings:`);
    console.log(`Project Name: ${projectName}`);
    console.log(`Device ID: ${deviceId}`);
    console.log(`Record Time (Mins): ${recordMin}`);
    console.log(`Pause Time (Mins): ${pauseMin}`);
    console.log(`Wake Time: ${wakeTime}`);
    console.log(`Sleep Time: ${sleepTime}`);
    console.log(`IP Address: ${ipAddress}`);
    console.log(`User ID: ${userId}`);
    console.log(`Password: ${password}`);

    if (!userId || typeof userId !== 'string') {
        return res.status(400).json({ error: 'userId must be a valid string' });
    }
    
    // Save to global variables
    globalProjectName = projectName;
    globalDeviceId = deviceId;
    

    // Save to global variables
    const combinedCommand = `python3 /home/chatak/ChatakGUI/update_settings.py ${projectName} ${deviceId} ${recordMin} ${pauseMin} ${wakeTime} ${sleepTime}`;

      try {
          console.log(`Connecting to ${ipAddress} with user ${userId}...`);
          await ssh.connect({
              host: ipAddress,
              username: userId,
              password: password,
          });

          console.log('SSH connection established. Executing combinedCommand...');
          console.log(`Command: ${combinedCommand}`);

          const result = await ssh.execCommand(combinedCommand);

          if (result.stderr) {
              console.error(`Command execution error: ${result.stderr}`);
              return res.status(500).json({ error: result.stderr });
          } else {
              console.log(`Commands executed successfully: ${result.stdout}`);
              return res.status(200).json({ 
                  success: true, 
                  message: 'Settings updated successfully!',
                  stdout: result.stdout 
              });
          }
      } catch (error) {
          console.error(`exec error: ${error.message}`);
          return res.status(500).json({ error: error.message });
      } finally {
          ssh.dispose();
      }
  });

app.get('/global-settings', (req, res) => {
    res.json({
        projectName: globalProjectName,
        deviceId: globalDeviceId
    });
});



app.post('/run-command', async (req, res) => {
    const { ipAddress, userId, password, commandType,filterValue } = req.body;

    // Generate the current date and time in the format %d%m%y%H%M
    const now = new Date();
    const formattedDate = 
        ("0" + now.getDate()).slice(-2) +
        ("0" + (now.getMonth() + 1)).slice(-2) +
        now.getFullYear().toString().slice(-2) +
        ("0" + now.getHours()).slice(-2) +
        ("0" + now.getMinutes()).slice(-2);


        function getLocalIp() {
        const networkInterfaces = os.networkInterfaces();
        let wifiAddress = null;

        for (const interfaceName in networkInterfaces) {
            const iface = networkInterfaces[interfaceName];
            for (let i = 0; i < iface.length; i++) {
                const alias = iface[i];
                if (alias.family === 'IPv4' && !alias.internal) {
                    if (interfaceName.includes('Wi-Fi') || interfaceName.includes('wlan')) {
                        return alias.address; // Return the Wi-Fi IP address immediately
                    }
                    if (!wifiAddress) {
                        wifiAddress = alias.address; // Store the first found IP address
                    }
                }
            }
        }
        return wifiAddress || '0.0.0.0';
    }

    const localIp = getLocalIp();
    console.log(`Formatted date: ${formattedDate}`);
    console.log(`Local IP address: ${localIp}`);

    // Use the localIp in your command
    const LocalIP = localIp;

    try {
        console.log(`Connecting to ${ipAddress} as ${userId}...`);
        await ssh.connect({ host: ipAddress, username: userId, password: password });
        console.log(`Connected to ${ipAddress}.`);

        let StartDeviceSyncCommand;
        let StartDummyCommand;
        let StartViewerCommand;
        let StartAudioCommand;
        let StartRecorderCommand;
        let combinedCommand;
        let startMessage;

        if (commandType === 'SyncDevices') {
            
            StartDeviceSyncCommand = `python3 /home/chatak/ChatakGUI/update_ip.py ${LocalIP}`;
            StartDummyCommand = 'true';
            combinedCommand = `${StartDeviceSyncCommand} & ${StartDummyCommand}`;
            
            // Debugging: Log the commands
            console.log(`StartDeviceSyncCommand: ${StartDeviceSyncCommand}`);
            console.log(`StartDummyCommand: ${StartDummyCommand}`);
            console.log(`Combined Command: ${combinedCommand}`);

            // Execute the combined command
            const result = await ssh.execCommand(combinedCommand);

            if (result.stderr) {
                console.error(`Command execution error: ${result.stderr}`);
                if (!res.headersSent) {
                    res.status(500).send(`Error: ${result.stderr}`);
                }
            } else {
                console.log(`Commands executed successfully: ${result.stdout}`);
                startMessage = `Local IP Detected as: ${LocalIP}.....Synching Devices`;
                res.send(startMessage);
            }
        } else if (commandType === 'live3d_forest_view') {
            let band = "All Pass!!";
            PortForSession = await assignPortToIp(ipAddress);
            startViewerFlag = true;
            
            // Set commands based on the filterValue:
            switch (filterValue) {
                case '0': // All (default)
                    StartViewerCommand = '/home/chatak/odas/build/bin/odaslive -c /home/chatak/odas/build/bin/config/Forest_DTNSC_respeaker_usb_4_mic_array.cfg -v';
                    StartRecorderCommand = `arecord -D plug:multi_capture -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX.raw`;    
                break;
                case '1': // All (default)
                    StartViewerCommand = '/home/chatak/odas/build/bin/odaslive -c /home/chatak/odas/build/bin/config/1_band_pass_10_300.cfg -v';
                    StartRecorderCommand = `arecord -D plug:bandpass_10_300 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_10_300.raw`;
                    band = "10-300 hz";
                break;
                case '2': // 10_300
                    StartViewerCommand = '/home/chatak/odas/build/bin/odaslive -c /home/chatak/odas/build/bin/config/2_band_pass_300_700.cfg -v';
                    StartRecorderCommand = `arecord -D plug:bandpass_300_700 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_300_700.raw`;
                    band = "300-700 hz";
                break;
                case '3': // 300_700
                    StartViewerCommand = '/home/chatak/odas/build/bin/odaslive -c /home/chatak/odas/build/bin/config/3_band_pass_700_1500.cfg -v';
                    StartRecorderCommand = `arecord -D plug:bandpass_700_1500 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_700_1500.raw`;
                    band = "700-1500 hz";    
                break;
                case '4': // 700_2K
                    StartViewerCommand = '/home/chatak/odas/build/bin/odaslive -c /home/chatak/odas/build/bin/config/4_band_pass_1500_4000.cfg -v';
                    StartRecorderCommand = `arecord -D plug:bandpass_1500_4000 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_1500_4k.raw`;
                    band = "1500-4k hz";
                break;
                case '5': // 2K_4K
                    StartViewerCommand = '/home/chatak/odas/build/bin/odaslive -c /home/chatak/odas/build/bin/config/5_band_pass_4000_8000.cfg -v';
                    StartRecorderCommand = `arecord -D plug:bandpass_4000_8000 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_4k_8k.raw`;
                    band = "4k-8k hz";
                break;
                case '6': // 4K_8K
                    StartViewerCommand = '/home/chatak/odas/build/bin/odaslive -c /home/chatak/odas/build/bin/config/6_band_pass_8000_15000.cfg -v';
                    StartRecorderCommand = `arecord -D plug:bandpass_300_700 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_8K_15K.raw`;
                    band = "8k-15k hz";
                break;
                default:
                    // Fallback to default commands
                    StartViewerCommand = '/home/chatak/odas/build/bin/odaslive -c /home/chatak/odas/build/bin/config/Forest_DTNSC_respeaker_usb_4_mic_array.cfg -v';
                    StartRecorderCommand = `arecord -D plug:multi_capture -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX.raw`;
                    band = "All Pass!!"
                    break;}
            
            combinedCommand = `${StartViewerCommand} & ${StartRecorderCommand}`;
            console.log(`Combined Command: ${combinedCommand}`);
            const viewerUrl = `http://localhost:${PortForSession}/html/sphere.html`;
            startMessage = `Started ChatakX Viewer in "Forest Mode"! (${band})
(If visualizer does not open automatically, copy link in browser-->  http://localhost:${PortForSession}/html/sphere.html     )  `;
            res.setHeader('Content-Type', 'application/json');
            res.send(JSON.stringify({
            viewerUrl,
            message: startMessage
            }));

        } else if (commandType === 'live3d_city_view') {
            band = "All Pass!";
            PortForSession = await assignPortToIp(ipAddress);
            startViewerFlag = true;
            StartViewerCommand = '/home/chatak/odas/build/bin/odaslive -c /home/chatak/odas/build/bin/config/City_DTNSC_respeaker_usb_4_mic_array.cfg -v';
            StartRecorderCommand = `arecord -D plug:multi_capture -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX1.raw`;
            combinedCommand = `${StartViewerCommand} & ${StartRecorderCommand}`;
            console.log(combinedCommand);

            const viewerUrl = `http://localhost:${PortForSession}/html/sphere.html`;
            startMessage = `Started ChatakX Viewer in "City Mode"! (${band})
(If visualizer does not open automatically, copy link in browser-->  http://localhost:${PortForSession}/html/sphere.html     )  `;
            res.setHeader('Content-Type', 'application/json');
            res.send(JSON.stringify({
            viewerUrl,
            message: startMessage
            }));

        }else if (commandType === 'launch_archiver_viewer') { 
        }else if (commandType === 'audio_stream') {
            switch (filterValue) {
                case '0': // All (default)
                StartRecorderCommand = `arecord -D plug:multi_capture -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX.wav`;
                band = "All Pass!";
                break;
                case '1': // All (default)
                    StartRecorderCommand = `arecord -D plug:bandpass_10_300 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_10_300.wav`;
                    band = "10-300 hz";
                    break;
                case '2': // 300_700
                    StartRecorderCommand = `arecord -D plug:bandpass_300_700 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_700_1500.wav`;
                    band = "300-700 hz";
                    break;
                case '3': // 700_1.5K
                    StartRecorderCommand = `arecord -D plug:bandpass_700_1500 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_1500_4k.wav`;
                    band = "700-1500 hz";
                    break;
                case '4': // 1.5K_4K
                    StartRecorderCommand = `arecord -D plug:bandpass_1500_4000 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_4k_8k.wav`;
                    band = "1.5k-4k hz";
                    break;
                case '5': // 4K_8K
                    StartRecorderCommand = `arecord -D plug:bandpass_4000_8000 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_8K_15K.wav`;
                    band = "4k-8k hz";
                    break;
                case '6': // 8K_15K
                    StartRecorderCommand = `arecord -D plug:bandpass_8000_15000 -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX_8K_15K.wav`;
                    band = "8k-15k hz";
                default:
                    // Fallback to default commands
                    StartRecorderCommand = `arecord -D plug:multi_capture -c 6 -r 16000 -f S16_LE /mnt/CHATAK_VM/Live_Audio/${formattedDate}_ChatakX.wav`;
                    break;
            }
            StartAudioCommand = `python3 /home/chatak/audio_stream/chatak_audio_stream.py ${filterValue}`;
             // Set commands based on the filterValue:
            combinedCommand = `${StartAudioCommand} & ${StartRecorderCommand}`;
            console.log(combinedCommand);
            startMessage = `Started Audio Streaming!! (${band}).`;
            res.send(startMessage);

            function checkAudioStream() {
                const streamUrl = `http://${ipAddress}:5100/audio_stream.wav`;

                
            
                http.get(streamUrl, (res) => {
                  if (res.statusCode === 200) {
                        console.log("Audio stream is ready and accessible at:", streamUrl);


                                // Execute VLC
                                 const vlcCommand = `"C:\\Program Files\\VideoLAN\\VLC\\vlc.exe" ${streamUrl}`;
                                console.log(`Executing VLC: ${vlcCommand}`);
                                exec(vlcCommand, (error, stdout, stderr) => {
                                if (error) {
                               console.error(`Error launching VLC: ${error}`);
                              } else {
                          console.log(`VLC output: ${stdout}`);
                      }
                   });

                            // Resolve absolute Windows path to the binary
                            const windowsBinaryPath = path.resolve(__dirname, 'vtlivesgram', 'build', 'vtlivesgram');

                            // Convert to WSL-compatible path
                            const wslBinaryPath = windowsBinaryPath
                                .replace(/^([A-Za-z]):/, (_, drive) => `/mnt/${drive.toLowerCase()}`)
                                .replace(/\\/g, '/');

                            // Build the WSL command
                            const spectrogramCommand = `wsl -d Ubuntu -- bash -c "curl -s ${streamUrl} | '${wslBinaryPath}' -r 16000 -w"`;

                            console.log(`Launching vtlivesgram: ${spectrogramCommand}`);

                            exec(spectrogramCommand, (error, stdout, stderr) => {
                                if (error) {
                                    console.error(`Error launching vtlivesgram: ${error}`);
                                } else {
                                console.log(`vtlivesgram launched successfully: ${stdout}`);
                            }
                        });
                          
                    } else {
                        console.log("Waiting for audio streaming to start...");
                        setTimeout(checkAudioStream, 2000); // Retry in 2 seconds
                    }
                }).on('error', (err) => {
                    console.log("Error accessing stream. Retrying...");
                    setTimeout(checkAudioStream, 2000); // Retry in 2 seconds
                });
            }
            
            // Start checking for the stream
            checkAudioStream();
        } else if(commandType === 'stop_audio_stream') {
            const StopAudioCommand = 'pkill -9 -f chatak_audio_stream';
            const StopRecorderCommand = 'pkill -9 -f arecord';
            combinedCommand = `${StopAudioCommand} & ${StopRecorderCommand}`;
            console.log(combinedCommand);
            startMessage = "Streaming Ended.";
            res.send(startMessage);
        }

        // Log the combined command
        console.log('Combined command:', combinedCommand);
        console.log(`StartDeviceSyncCommand: ${StartDeviceSyncCommand}`);
        console.log(`StartViewerCommand: ${StartAudioCommand}`);
        console.log(`StartRecorderCommand: ${StartRecorderCommand}`);


        const { exec } = require("child_process");
        
        if (startViewerFlag) {
            const link = `http://localhost:${PortForSession}/html/sphere.html`;
            console.log(`3D Viewer available at: ${link}`);
            // Note: The frontend will handle displaying the 3D viewer within the popup
            // No need to open a new browser tab since it's already integrated
            startViewerFlag = false;
        }

        // Execute the combined command        
        const result = await ssh.execCommand(combinedCommand);
        console.log('Executing combinedCommand...');
        if (result.stderr) {
            console.error(`Command execution error: ${result.stderr}`);
            if (!res.headersSent) {
                res.status(500).send(`Error: ${result.stderr}`);
            }
        } else {
        // After the command is executed, check command type again

            console.log(`Commands executed successfully: ${result.stdout}`);
            console.log(startMessage);
        }
     } catch (error) {
        console.error(`exec error: ${error.message}`);
        if (!res.headersSent) {
            res.status(500).send(`Error: ${error.message}`);
        }


    } finally {
        ssh.dispose();
    }
   
   if (commandType === 'triangulate_live') {
    
        const combinedCommand = 'python3 /home/chatak/ChatakGUI/odas_manager.py';
        const ipList = Array.isArray(ipAddress) ? ipAddress : [ipAddress];
        console.log("🧠 Executing triangulation command:", combinedCommand);

        for (const ipAddress of ipList) {
        const ssh = new NodeSSH();

      try {
            console.log(`🔌 Connecting to ${ipAddress} as ${userId}...`);
            await ssh.connect({
              host: ipAddress,
              username: userId,
              password: password,
            });
            console.log(`✅ Connected to ${ipAddress}`);

            const result = await ssh.execCommand(combinedCommand);
            console.log(`📤 Command result from ${ipAddress}:`, result.stdout || result.stderr);
          } catch (error) {
            console.error(`❌ SSH failed on ${ipAddress}:`, error.message);
          } finally {
            ssh.dispose();
          }
        }

      }

});

  app.post('/stop-triangulation', async (req, res) => {
      const { ipAddress, userId, password } = req.body;
      console.log("hello");

      const ipList = Array.isArray(ipAddress) ? ipAddress : [ipAddress];
      const results = [];

      for (const ip of ipList) {
        const ssh = new NodeSSH();

        try {
          await ssh.connect({
            host: ip,
            username: userId,
            password: password,
          });

          const resultManager = await ssh.execCommand("pkill -f odas_manager.py");
          const resultOdas = await ssh.execCommand("pkill -f odas");
          const resultRecorder = await ssh.execCommand("pkill -f arecord.py");

          console.log(`🛑 Stopped triangulation on ${ip}`);
          results.push({
            ipAddress: ip,
            success: true,
              odas_manager: {
              stdout: resultManager.stdout,
              stderr: resultManager.stderr,
            },
            odas: {
              stdout: resultOdas.stdout,
              stderr: resultOdas.stderr,
            },
            arecord: {
              stdout: resultRecorder.stdout,
              stderr: resultRecorder.stderr,
            },
          });
        } catch (error) {
          console.error(`❌ SSH failed on ${ip}:`, error.message);
          results.push({
            ipAddress: ip,
            success: false,
            error: error.message,
          });
        } finally {
          ssh.dispose();
        }
      }

      return res.json({
        message: 'Stop command attempted sequentially on all IPs',
        results,
      });
    });



app.post('/stop-command', async (req, res) => {
    const { ipAddress, userId, password } = req.body;
    try {
        await ssh.connect({ host: ipAddress, username: userId, password: password });

        // Stop ODAS process
        const stopOdasCommand = 'pkill -9 -f odas';
        const resultOdas = await ssh.execCommand(stopOdasCommand);
        if (resultOdas.stderr) {
            console.error(`ODAS stop error: ${resultOdas.stderr}`);
            if (!res.headersSent) {
                res.status(500).send(`Error: ${resultOdas.stderr}`);
                return;
            }
        } else {
            console.log('ODAS process stopped successfully.');
        }

        // Stop arecord process
        const stopArecordCommand = 'pkill -9 -f arecord';
        const resultArecord = await ssh.execCommand(stopArecordCommand);
        if (resultArecord.stderr) {
            console.error(`arecord stop error: ${resultArecord.stderr}`);
            if (!res.headersSent) {
                res.status(500).send(`Error: ${resultArecord.stderr}`);
                return;
            }

        } else {
            console.log('arecord process stopped successfully.');
        }

        if (!res.headersSent) {
            res.send('ChatakX stopped successfully.');
        }
    } catch (error) {
        console.error(`connect or exec error: ${error.message}`);
        if (!res.headersSent) {
            res.status(500).send(`Error: ${error.message}`);
        }
    } finally {
        ssh.dispose();
    }
});



// Device Simulation Endpoints - REMOVED
// Simulation functionality has been removed to prevent automatic data parsing

// Project Management Endpoints
app.post('/save-project', (req, res) => {
  try {
    // Reload database to get latest data
    database.reloadDatabase();
    
    const { name } = req.body;
    console.log('Received project creation request:', { name });
    const projectData = {
      name: name,
      description: `Project created on ${new Date().toLocaleDateString()}`,
      baseLocation: null, // Will be set when GPS is detected
      micLocations: [],
      settings: {
        recordingDuration: null,
        pauseDuration: null,
        wakeTime: null,
        sleepTime: null,
        coverageRadius: null,
        micRange: null
      }
    };

    const project = database.saveProject(projectData);
    res.json({ success: true, projectId: project.id, project });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/projects', (req, res) => {
  try {
    // Reload database to get latest data
    database.reloadDatabase();
    const projects = database.getAllProjects();
    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/project/:projectId', (req, res) => {
  try {
    // Reload database to get latest data
    database.reloadDatabase();
    const { projectId } = req.params;
    const project = database.getProject(projectId);

    if (project) {
      res.json(project);
    } else {
      res.status(404).json({ error: 'Project not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/project/:projectId', (req, res) => {
  try {
    const { projectId } = req.params;
    database.deleteProject(projectId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mic Location Management Endpoints
app.post('/save-mic-location', (req, res) => {
  try {
    const micData = req.body;
    const mic = database.saveMicLocation(micData);
    res.json({ success: true, mic });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/mic-locations', (req, res) => {
  try {
    const { projectId } = req.query;
    const micLocations = projectId 
      ? database.getMicLocationsByProject(projectId)
      : database.getAllMicLocations();
    res.json(micLocations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/mic-location/:micId', (req, res) => {
  try {
    const { micId } = req.params;
    const mic = database.getMicLocation(micId);

    if (mic) {
      res.json(mic);
    } else {
      res.status(404).json({ error: 'Mic location not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/mic-location/:micId', (req, res) => {
  try {
    const { micId } = req.params;
    database.deleteMicLocation(micId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Device Configuration Management Endpoints
app.post('/save-device-config', (req, res) => {
  try {
    const deviceData = req.body;
    const device = database.saveDeviceConfig(deviceData);
    res.json({ success: true, device });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/device-configs', (req, res) => {
  try {
    const deviceConfigs = database.getAllDeviceConfigs();
    res.json(deviceConfigs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/device-config/:deviceId', (req, res) => {
  try {
    const { deviceId } = req.params;
    const device = database.getDeviceConfig(deviceId);

    if (device) {
      res.json(device);
    } else {
      res.status(404).json({ error: 'Device config not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update project settings when devices are connected
app.post('/update-project-settings', (req, res) => {
  try {
    const { projectId, settings, baseLocation, micLocations } = req.body;
    
    // Get existing project
    const project = database.getProject(projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Update project with real data
    const updatedProject = {
      ...project,
      settings: { ...project.settings, ...settings },
      baseLocation: baseLocation || project.baseLocation,
      micLocations: micLocations || project.micLocations,
      updatedAt: new Date().toISOString()
    };
    
    // Save updated project
    database.data.projects = database.data.projects.map(p => 
      p.id === projectId ? updatedProject : p
    );
    database.saveDatabase(database.data);
    
    res.json({ success: true, project: updatedProject });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Global Settings Endpoints - REMOVED
// All settings are now project-based

// Database Statistics
app.get('/database-stats', (req, res) => {
  try {
    const stats = database.getDatabaseStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reload Database from File
app.post('/reload-database', (req, res) => {
  try {
    const data = database.reloadDatabase();
    res.json({ success: true, message: 'Database reloaded from file', stats: database.getDatabaseStats() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Search Endpoints
app.get('/search/projects', (req, res) => {
  try {
    const { q } = req.query;
    const results = database.searchProjects(q);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/search/mic-locations', (req, res) => {
  try {
    const { q } = req.query;
    const results = database.searchMicLocations(q);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/search/device-configs', (req, res) => {
  try {
    const { q } = req.query;
    const results = database.searchDeviceConfigs(q);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
    app.post('/list-archives', async (req, res) => {
      const { ipAddress } = req.body;
      const ssh = new NodeSSH();

      try {
        await ssh.connect({
          host: ipAddress,
          username: 'chatak',
          password: 'chatak',
        });

        const result = await ssh.execCommand('ls -lh /mnt/CHATAK_VM/');
        if (result.stderr) {
          console.error('SSH error:', result.stderr);
          return res.status(500).send(result.stderr);
        }

        res.send(result.stdout); // or parse into structured list if needed
      } catch (err) {
        console.error('Connection error:', err.message);
        res.status(500).send(`SSH failed: ${err.message}`);
      } finally {
        ssh.dispose();
      }
    });

app.post('/browse-archive', async (req, res) => {
    const { ipAddress, relativePath = '' } = req.body;

    // 🧠 Resolve path safely
    const basePath = '/mnt/CHATAK_VM/';
    const targetPath = relativePath.startsWith('/')
      ? relativePath
      : path.posix.join(basePath, relativePath);

    console.log('📥 /browse-archive hit');
    console.log('🔗 IP:', ipAddress);
    console.log('📂 Target path:', targetPath);

    try {
      await ssh.connect({
        host: ipAddress,
        username: 'chatak',
        password: 'chatak',
      });

      const result = await ssh.execCommand(`ls -lA "${targetPath}"`);

      if (result.stderr) {
        console.error('❌ SSH stderr:', result.stderr);
        return res.status(500).send(result.stderr);
      }

      const entries = result.stdout
        .split('\n')
        .filter(line => line.trim())
        .map(line => {
          const parts = line.trim().split(/\s+/);
          const name = parts.slice(parts.length - 1).join(' '); // ✅ safer for filenames with spaces
          const isDir = line.startsWith('d');
          return { name, isDir };
        });

      res.json({ path: targetPath, entries });
    } catch (err) {
      console.error('❌ SSH failed:', err.message);
      res.status(500).send(`SSH failed: ${err.message}`);
    } finally {
      ssh.dispose();
    }
  });





// Create servers for "tracks" and "pots"
createTcpServer(9002, 'tracks');
createTcpServer(9003, 'pots');
