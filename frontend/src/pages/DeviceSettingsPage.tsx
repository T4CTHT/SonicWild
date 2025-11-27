import React, { useState, useEffect } from 'react';
import { useLocation, useParams } from 'react-router-dom';

const DeviceSettingsPage = () => {
  const { ip } = useParams();
  const location = useLocation();

  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [formData, setFormData] = useState({
    wake: '',
    sleep: '',
    record: '',
    pause: '',
    baseLocation: '',
    micLocations: ''
  });

  useEffect(() => {
  try {
    let parsedDevice: DeviceInfo | null = null;

    if (location.state?.device) {
      parsedDevice = location.state.device;
    } else {
      const query = new URLSearchParams(location.search);
      const encoded = query.get('state');

      if (encoded) {
        try {
          parsedDevice = JSON.parse(decodeURIComponent(encoded));
        } catch (decodeErr) {
          console.error('❌ Malformed URI in query string:', decodeErr);
        }
      }
    }

    if (parsedDevice && parsedDevice.config) {
      setDevice(parsedDevice);
      setFormData({
        wake: parsedDevice.config.wake,
        sleep: parsedDevice.config.sleep,
        record: parsedDevice.config.record,
        pause: parsedDevice.config.pause,
        baseLocation: '',
        micLocations: ''
      });
    }
  } catch (err) {
    console.error('❌ Failed to parse device info:', err);
  }
}, [location]);

  
  const handleUpdate = async () => {
    if (!device) return;

    try {
      const response = await fetch('http://localhost:3000/update-project-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: device.config.project_name,
          settings: {
            wake: formData.wake,
            sleep: formData.sleep,
            record: formData.record,
            pause: formData.pause
          },
          baseLocation: formData.baseLocation,
          micLocations: formData.micLocations
        })
      });

      const result = await response.json();
      console.log('✅ Updated project:', result.project);
    } catch (err) {
      console.error('❌ Failed to update project:', err);
    }
  };

  if (!device || !device.config) {
    return (
      <div className="p-6 text-red-600">
        ❌ Device info not found. Please return to the dashboard and select a device.
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto p-6 space-y-4">
      <h2 className="text-2xl font-bold">Edit Device Settings</h2>
      <div className="space-y-2">
        <label>Wake Time</label>
        <input
          value={formData.wake}
          onChange={(e) => setFormData({ ...formData, wake: e.target.value })}
          className="border p-2 w-full"
        />
        <label>Sleep Time</label>
        <input
          value={formData.sleep}
          onChange={(e) => setFormData({ ...formData, sleep: e.target.value })}
          className="border p-2 w-full"
        />
        <label>Record Minutes</label>
        <input
          value={formData.record}
          onChange={(e) => setFormData({ ...formData, record: e.target.value })}
          className="border p-2 w-full"
        />
        <label>Pause Minutes</label>
        <input
          value={formData.pause}
          onChange={(e) => setFormData({ ...formData, pause: e.target.value })}
          className="border p-2 w-full"
        />
        <label>Base Location</label>
        <input
          value={formData.baseLocation}
          onChange={(e) => setFormData({ ...formData, baseLocation: e.target.value })}
          className="border p-2 w-full"
        />
        <label>Mic Locations</label>
        <input
          value={formData.micLocations}
          onChange={(e) => setFormData({ ...formData, micLocations: e.target.value })}
          className="border p-2 w-full"
        />
      </div>
      <button
        onClick={handleUpdate}
        className="bg-green-600 text-white px-4 py-2 rounded"
      >
        Save Settings
      </button>
    </div>
  );
};

export default DeviceSettingsPage;
