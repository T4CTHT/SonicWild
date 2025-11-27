// Simple test script to verify backend connectivity
const API_BASE_URL = 'http://localhost:3000';

async function testBackend() {
  console.log('Testing backend connectivity...');
  
  try {
    // Test global settings endpoint
    console.log('1. Testing /global-settings endpoint...');
    const settingsResponse = await fetch(`${API_BASE_URL}/global-settings`);
    const settings = await settingsResponse.text();
    console.log('Global settings response:', settings);
    
    // Test sync-values endpoint with sample data
    console.log('2. Testing /sync-values endpoint...');
    const syncResponse = await fetch(`${API_BASE_URL}/sync-values`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ipAddress: '192.168.1.100',
        userId: 'admin',
        password: 'password'
      })
    });
    const syncResult = await syncResponse.text();
    console.log('Sync values response:', syncResult);
    
    console.log('Backend test completed!');
  } catch (error) {
    console.error('Backend test failed:', error);
  }
}

// Run the test
testBackend();
