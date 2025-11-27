export interface StoredDevice {
  ip: string;
  config: {
    device_id: string;
    project_name: string;
    record: string;
    pause: string;
    wake: string;
    sleep: string;
  };
  location?: {
    lat: number;
    lng: number;
  };
}

export const getStoredDevices = (): StoredDevice[] => {
  try {
    // Get devices and their base info
    const devices = localStorage.getItem('connectedDevices');
    const deviceData = devices ? JSON.parse(devices) : [];

    // Get location data from setupSettings
    const setupData = localStorage.getItem('setupSettings');
    const setupSettings = setupData ? JSON.parse(setupData) : {};
    const micLocations = setupSettings.micLocations || [];
	
	   // Combine the data
    return deviceData.map(device => {
      // Find matching location data
      const locationData = micLocations.find(mic => 
        mic.ip === device.ip || mic.deviceId === device.config.device_id
      );

      return {
        ip: device.ip,
        config: device.config,
        location: locationData ? {
          lat: locationData.position?.lat || 0,
          lng: locationData.position?.lng || 0
        } : undefined
      };
    });
  } catch (error) {
    console.error('Error reading devices from localStorage:', error);
    return [];
  }
};

export const getDeviceByIp = (ip: string): StoredDevice | null => {
  const devices = getStoredDevices();
  return devices.find(device => device.ip === ip) || null;
};

export const getDeviceById = (deviceId: string): StoredDevice | null => {
  const devices = getStoredDevices();
  return devices.find(device => device.config.device_id === deviceId) || null;
};

 Example usage:
 const allDevices = getStoredDevices();
 const device = getDeviceByIp('192.168.1.100');
 const deviceById = getDeviceById('DEVICE_001');