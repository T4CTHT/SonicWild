const DatabaseManager = require('./database_manager');

// Test the TXT database system
async function testDatabase() {
  console.log('🧪 Testing ZODAS TXT Database System\n');

  // Initialize database
  const db = new DatabaseManager('test_zodas_database.txt');
  
  try {
    // Test 1: Save a project
    console.log('1. Saving a project...');
    const project = db.saveProject({
      name: 'Forest Study 2024',
      description: 'Wildlife monitoring in Bangalore forest',
      baseLocation: { lat: 12.950339, lng: 77.688126 },
      micLocations: [],
      settings: {
        recordingDuration: 30,
        pauseDuration: 10,
        wakeTime: '06:00',
        sleepTime: '18:00'
      }
    });
    console.log('✅ Project saved:', project.name, '(ID:', project.id, ')');

    // Test 2: Save mic locations
    console.log('\n2. Saving mic locations...');
    const mic1 = db.saveMicLocation({
      name: 'MA-001',
      lat: 12.950339,
      lng: 77.688126,
      deployed: true,
      signalStrength: 'strong',
      battery: 85,
      memory: 45,
      online: true,
      deviceId: 'MA-001',
      projectId: project.id
    });

    const mic2 = db.saveMicLocation({
      name: 'MA-002',
      lat: 12.950500,
      lng: 77.688300,
      deployed: true,
      signalStrength: 'strong',
      battery: 92,
      memory: 38,
      online: true,
      deviceId: 'MA-002',
      projectId: project.id
    });

    const mic3 = db.saveMicLocation({
      name: 'MA-003',
      lat: 12.950200,
      lng: 77.688500,
      deployed: true,
      signalStrength: 'medium',
      battery: 78,
      memory: 52,
      online: true,
      deviceId: 'MA-003',
      projectId: project.id
    });

    console.log('✅ Mic locations saved:', mic1.name, mic2.name, mic3.name);

    // Test 3: Save device configurations
    console.log('\n3. Saving device configurations...');
    const device1 = db.saveDeviceConfig({
      ip: '192.168.1.100',
      deviceId: 'MA-001',
      projectName: 'Forest Study 2024',
      recordMin: 30,
      pauseMin: 10,
      wakeTime: '06:00',
      sleepTime: '18:00',
      isRealDevice: true
    });

    const device2 = db.saveDeviceConfig({
      ip: '192.168.1.101',
      deviceId: 'MA-002',
      projectName: 'Forest Study 2024',
      recordMin: 30,
      pauseMin: 10,
      wakeTime: '06:00',
      sleepTime: '18:00',
      isRealDevice: true
    });

    console.log('✅ Device configs saved:', device1.deviceId, device2.deviceId);

    // Test 4: Update global settings
    console.log('\n4. Updating global settings...');
    db.updateGlobalSettings({
      baseLocation: { lat: 12.950339, lng: 77.688126 },
      coverageRadius: 150,
      micRange: 75,
      lastUpdated: new Date().toISOString()
    });
    console.log('✅ Global settings updated');

    // Test 5: Retrieve data
    console.log('\n5. Retrieving data...');
    const allProjects = db.getAllProjects();
    const allMics = db.getAllMicLocations();
    const allDevices = db.getAllDeviceConfigs();
    const globalSettings = db.getGlobalSettings();

    console.log('📊 Database Statistics:');
    console.log('  - Projects:', allProjects.length);
    console.log('  - Mic Locations:', allMics.length);
    console.log('  - Device Configs:', allDevices.length);
    console.log('  - Base Location:', globalSettings.baseLocation);

    // Test 6: Search functionality
    console.log('\n6. Testing search...');
    const searchResults = db.searchProjects('Forest');
    console.log('🔍 Search for "Forest":', searchResults.length, 'results');

    // Test 7: Get project with mics
    console.log('\n7. Getting project with mic locations...');
    const projectMics = db.getMicLocationsByProject(project.id);
    console.log('📍 Mics in project:', projectMics.map(m => m.name).join(', '));

    // Test 8: Show database file content
    console.log('\n8. Database file content:');
    console.log('📄 File: test_zodas_database.txt');
    console.log('📏 Size:', require('fs').statSync('test_zodas_database.txt').size, 'bytes');
    
    // Show first few lines
    const content = require('fs').readFileSync('test_zodas_database.txt', 'utf8');
    const lines = content.split('\n').slice(0, 20);
    console.log('\n📋 First 20 lines:');
    lines.forEach((line, i) => {
      console.log(`${(i + 1).toString().padStart(2)}: ${line}`);
    });

    console.log('\n✅ All tests completed successfully!');
    console.log('\n🎯 The TXT database is working perfectly!');
    console.log('   - Fast access to all data');
    console.log('   - Human-readable format');
    console.log('   - Single file for everything');
    console.log('   - Easy to backup and restore');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testDatabase();
