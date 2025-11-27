// Test script to verify the complete ZODAS system
// Using built-in fetch (Node.js 18+)

const API_BASE_URL = 'http://localhost:3000';

async function testSystem() {
  console.log('🧪 Testing ZODAS System Integration');
  console.log('=====================================\n');

  try {
    // Test 1: Check if server is running
    console.log('1️⃣ Testing server connectivity...');
    const serverResponse = await fetch(`${API_BASE_URL}/global-settings`);
    if (serverResponse.ok) {
      console.log('✅ Server is running');
    } else {
      console.log('❌ Server not responding');
      return;
    }

    // Test 2: Test device simulation
    console.log('\n2️⃣ Testing device simulation...');
    const devicesResponse = await fetch(`${API_BASE_URL}/simulate-devices`);
    if (devicesResponse.ok) {
      const devices = await devicesResponse.json();
      console.log(`✅ Found ${devices.length} simulated devices`);
      devices.forEach(device => {
        console.log(`   - ${device.ip} (${device.config.device_id}) - ${device.config.project_name}`);
      });
    } else {
      console.log('❌ Failed to get simulated devices');
    }

    // Test 3: Test device simulation start
    console.log('\n3️⃣ Testing device simulation start...');
    const startSimResponse = await fetch(`${API_BASE_URL}/start-device-simulation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        deviceIp: '192.168.1.100',
        ports: { pots: 9003, tracks: 9002 }
      })
    });
    
    if (startSimResponse.ok) {
      const result = await startSimResponse.json();
      console.log('✅ Device simulation started:', result.message);
    } else {
      console.log('❌ Failed to start device simulation');
    }

    // Test 4: Test running devices
    console.log('\n4️⃣ Testing running devices...');
    const runningResponse = await fetch(`${API_BASE_URL}/running-devices`);
    if (runningResponse.ok) {
      const runningDevices = await runningDevices.json();
      console.log(`✅ ${runningDevices.length} devices currently running`);
    } else {
      console.log('❌ Failed to get running devices');
    }

    // Test 5: Test project management
    console.log('\n5️⃣ Testing project management...');
    const projectData = {
      projectName: 'Test Project',
      micLocations: [
        { id: 'MA-001', lat: 12.950339, lng: 77.688126 },
        { id: 'MA-002', lat: 12.950500, lng: 77.688300 }
      ],
      settings: {
        recordMin: 30,
        pauseMin: 5,
        wakeTime: '06:00',
        sleepTime: '18:00'
      }
    };

    const saveProjectResponse = await fetch(`${API_BASE_URL}/save-project`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(projectData)
    });

    if (saveProjectResponse.ok) {
      const result = await saveProjectResponse.json();
      console.log('✅ Project saved with ID:', result.projectId);
    } else {
      console.log('❌ Failed to save project');
    }

    // Test 6: Test project retrieval
    console.log('\n6️⃣ Testing project retrieval...');
    const projectsResponse = await fetch(`${API_BASE_URL}/projects`);
    if (projectsResponse.ok) {
      const projects = await projectsResponse.json();
      console.log(`✅ Retrieved ${projects.length} projects`);
      projects.forEach(project => {
        console.log(`   - ${project.name} (${project.id})`);
      });
    } else {
      console.log('❌ Failed to retrieve projects');
    }

    console.log('\n🎉 System test completed successfully!');
    console.log('\n📋 Next steps:');
    console.log('1. Start the frontend: cd frontend && npm run dev');
    console.log('2. Open http://localhost:5173');
    console.log('3. Click "Scan & Connect" to test device detection');
    console.log('4. The system will try real devices first, then fall back to simulation');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testSystem();
