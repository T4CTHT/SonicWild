import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import ArchiveFilePicker from '@/components/archive/ArchiveFilePicker';
import { 
  X, 
  Settings, 
  Play, 
  Square, 
  Volume2, 
  VolumeX,
  Eye,
  Loader2,
  RefreshCw,
  BarChart3
} from 'lucide-react';

interface DeviceInfo {
  ip: string;
  config: {
    device_id: string;
    project_name: string;
    record: string;
    pause: string;
    wake: string;
    sleep: string;
  };
  battery: string;
  signal: string;
  memory: string;
  status: 'connected' | 'disconnected' | 'connecting' | 'error';
}

interface DevicePopupProps {
  device: DeviceInfo;
  isOpen: boolean;
  onClose: () => void;
}

const DevicePopup: React.FC<DevicePopupProps> = ({ device, isOpen, onClose }) => {
  // Handles closing the popup and stopping streams
  const handleClosePopup = async () => {
    // Stop audio stream if active
    if (isAudioStreaming) {
      await stopAudioStream();
    }
    // Stop 3D viewer if open
    if (viewerUrl) {
      await stopChatakX();
    }
    onClose();
  };
  const [recorderSettings, setRecorderSettings] = useState({
    projectName: device.config.project_name || '',
    deviceId: device.config.device_id || '',
    recordMin: parseInt(device.config.record) || 30,
    pauseMin: parseInt(device.config.pause) || 5,
    wakeTime: device.config.wake || '07:00',
    sleepTime: device.config.sleep || '20:00'
  });

  const [frequencyRange, setFrequencyRange] = useState({ min: 20, max: 20000 }); // 20K to 20000K Hz
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isViewerLoading, setIsViewerLoading] = useState(false);
  const [isAudioStreaming, setIsAudioStreaming] = useState(false);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [isStoppingChatakX, setIsStoppingChatakX] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [isStartingAudio, setIsStartingAudio] = useState(false);
  const [isStoppingAudio, setIsStoppingAudio] = useState(false);
  const [showSpectrogram, setShowSpectrogram] = useState(false);
  const [showArchivePicker, setShowArchivePicker] = useState(false);
  const [archiveData, setArchiveData] = useState(null);


  // Cleanup timeouts and audio when component unmounts
  useEffect(() => {
    return () => {
      // Clean up viewer timeout
      if ((window as any).viewerLoadTimeout) {
        clearTimeout((window as any).viewerLoadTimeout);
        (window as any).viewerLoadTimeout = null;
      }
      
      // Clean up audio stream
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (isAudioStreaming) {
        stopAudioStream();
      }
    };
  }, []);

  // Helper function to convert frequency range to filter value for API
  const getFilterValue = () => {
    const { min, max } = frequencyRange;
    
    // Map frequency ranges to server filter values
    // Server expects: "0" (All), "1" (10_300), "2" (300_700), "3" (700_1.5K), "4" (1.5K_4K), "5" (4K_8K), "6" (8K_15K)
    
    if (min === 20 && max === 20000) {
      return "0"; // All frequencies
    } else if (min === 10 && max === 300) {
      return "1"; // 10-300 Hz
    } else if (min === 300 && max === 700) {
      return "2"; // 300-700 Hz
    } else if (min === 700 && max === 1500) {
      return "3"; // 700-1.5K Hz
    } else if (min === 1500 && max === 4000) {
      return "4"; // 1.5K-4K Hz
    } else if (min === 4000 && max === 8000) {
      return "5"; // 4K-8K Hz
    } else if (min === 8000 && max === 15000) {
      return "6"; // 8K-15K Hz
    } else {
      // For custom ranges, default to "All" (0)
      console.warn(`Custom frequency range ${min}-${max} not supported, using "All" filter`);
      return "0";
    }
  };

  // Function to refresh device data from server
  const refreshDeviceData = async () => {
    setIsRefreshing(true);
    try {
      console.log('🔄 Refreshing device data...');
      const response = await fetch('http://localhost:3000/sync-values', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: 'chatak',
          password: 'chatak'
        })
      });

      if (response.ok) {
        const deviceData = await response.json();
        console.log('📱 Refreshed device data:', deviceData);
        
        // Update recorder settings with fresh data
        setRecorderSettings({
          projectName: deviceData.projectName || device.config.project_name,
          deviceId: deviceData.deviceId || device.config.device_id,
          recordMin: deviceData.recordMin || parseInt(device.config.record) || 30,
          pauseMin: deviceData.pauseMin || parseInt(device.config.pause) || 5,
          wakeTime: deviceData.wakeTime || device.config.wake || '07:00',
          sleepTime: deviceData.sleepTime || device.config.sleep || '20:00'
        });
        
        console.log('✅ Device data refreshed successfully');
        setUpdateMessage('✅ Device data refreshed successfully!');
        setTimeout(() => setUpdateMessage(null), 2000);
      } else {
        console.error('❌ Failed to refresh device data:', response.statusText);
        setUpdateMessage('❌ Failed to refresh device data');
        setTimeout(() => setUpdateMessage(null), 3000);
      }
    } catch (error) {
      console.error('❌ Error refreshing device data:', error);
      setUpdateMessage('❌ Error refreshing device data');
      setTimeout(() => setUpdateMessage(null), 3000);
    } finally {
      setIsRefreshing(false);
    }
  };

  const launchViewer = async (mode: 'live3d_forest_view' | 'live3d_city_view') => {
    setIsViewerLoading(true);
    setViewerError(null);
    setRetryCount(0);
    setViewerUrl(null); // Clear previous viewer
    
    try {
      console.log(`🚀 Launching ${mode} for ${device.ip}...`);
      const response = await fetch('http://localhost:3000/run-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: 'chatak',
          password: 'chatak',
          commandType: mode,
          filterValue: getFilterValue()
        })
      });

      const result = await response.text();
      console.log(`🟢 Viewer response: ${result}`);

      // Extract port from response and set viewer URL
      const match = result.match(/http:\/\/localhost:(\d+)\/html\/sphere\.html/);
      if (match) {
        const port = match[1];
        const url = `http://localhost:${port}/html/sphere.html`;
        
        // Wait a bit for the server to be ready
        console.log(`⏳ Waiting for server to be ready...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        setViewerUrl(url);
        console.log(`🔗 Viewer URL set to: ${url}`);
        
        // Set up a timeout to handle iframe loading issues
        const loadTimeout = setTimeout(() => {
          if (isViewerLoading) {
            console.warn('⚠️ Viewer loading timeout, retrying...');
            handleViewerRetry(url);
          }
        }, 10000); // 10 second timeout
        
        // Store timeout ID for cleanup
        (window as any).viewerLoadTimeout = loadTimeout;
        
      } else {
        console.warn("⚠️ Viewer URL not found in response");
        setViewerError("Failed to get viewer URL from server response");
        setIsViewerLoading(false);
      }
    } catch (error: any) {
      console.log(`❌ Viewer launch error: ${error.message}`);
      setViewerError(`Failed to launch viewer: ${error.message}`);
      setIsViewerLoading(false);
    }
  };

  const handleViewerRetry = (url: string) => {
    if (retryCount < 3) {
      console.log(`🔄 Retrying viewer load (attempt ${retryCount + 1}/3)...`);
      setRetryCount(prev => prev + 1);
      
      // Clear current URL and reload
      setViewerUrl(null);
      setTimeout(() => {
        setViewerUrl(url);
      }, 1000);
    } else {
      console.error('❌ Max retries reached for viewer');
      setViewerError('Failed to load viewer after multiple attempts. Please try again.');
      setIsViewerLoading(false);
    }
  };

  const updateSettings = async () => {
    setIsUpdatingSettings(true);
    setUpdateMessage(null);
    
    // Validate required fields
    if (!recorderSettings.projectName || !recorderSettings.deviceId) {
      setUpdateMessage('❌ Project Name and Device ID are required!');
      setTimeout(() => setUpdateMessage(null), 3000);
      setIsUpdatingSettings(false);
      return;
    }
    
    try {
      console.log('Starting settings update process...');
      
      // First, sync devices (like in original HTML implementation)
      // Note: This may run concurrently with DeviceConnection sync, but that's safe
      console.log('Step 1: Syncing devices...');
      const syncResponse = await fetch('http://localhost:3000/run-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: 'chatak',
          password: 'chatak',
          commandType: 'SyncDevices',
          filterValue: getFilterValue()
        })
      });
      
      if (!syncResponse.ok) {
        throw new Error(`SyncDevices failed: ${syncResponse.statusText}`);
      }
      
      const syncResult = await syncResponse.text();
      console.log('SyncDevices result:', syncResult);
      
      // Fetch current values after sync (like in original HTML)
      console.log('Step 1.5: Fetching current values...');
      const syncValuesResponse = await fetch('http://localhost:3000/sync-values', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: 'chatak',
          password: 'chatak'
        })
      });
      
      if (syncValuesResponse.ok) {
        const currentValues = await syncValuesResponse.json();
        console.log('Current device values:', currentValues);
      }
      
      // Then update settings
      console.log('Step 2: Updating settings with data:', {
        ipAddress: device.ip,
        projectName: recorderSettings.projectName,
        deviceId: recorderSettings.deviceId,
        recordMin: recorderSettings.recordMin,
        pauseMin: recorderSettings.pauseMin,
        wakeTime: recorderSettings.wakeTime,
        sleepTime: recorderSettings.sleepTime
      });
      
      const response = await fetch('http://localhost:3000/updateSettings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: 'chatak',
          password: 'chatak',
          projectName: recorderSettings.projectName,
          deviceId: recorderSettings.deviceId,
          recordMin: recorderSettings.recordMin,
          pauseMin: recorderSettings.pauseMin,
          wakeTime: recorderSettings.wakeTime,
          sleepTime: recorderSettings.sleepTime
        })
      });

      if (response.ok) {
        const result = await response.json();
        console.log('Settings update completed successfully:', result);
        setUpdateMessage(`✅ ${result.message || 'Settings synced and updated successfully!'}`);
        
        // Refresh device data to show updated values
        await refreshDeviceData();
        
        // Clear message after 3 seconds
        setTimeout(() => setUpdateMessage(null), 3000);
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        console.error('Failed to update settings:', errorData);
        setUpdateMessage(`❌ Failed to update settings: ${errorData.error || 'Please try again.'}`);
        // Clear message after 5 seconds
        setTimeout(() => setUpdateMessage(null), 5000);
      }
    } catch (error) {
      console.error('Error in settings update process:', error);
      setUpdateMessage(`❌ Error updating settings: ${error.message || 'Please check your connection.'}`);
      // Clear message after 5 seconds
      setTimeout(() => setUpdateMessage(null), 5000);
    } finally {
      setIsUpdatingSettings(false);
    }
  };

    const startAudioStream = async () => {
    if (!device.ip || device.ip === 'N/A') {
      console.error('❌ Invalid device IP:', device.ip);
      return;
    }
    
    setIsStartingAudio(true);
    try {
      console.log('🎵 Starting audio stream for device:', device.ip);
      
      const filterValue = getFilterValue();
      console.log('🎵 Frequency range:', frequencyRange);
      console.log('🎵 Filter value:', filterValue);
      
      const response = await fetch('http://localhost:3000/run-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: 'chatak',
          password: 'chatak',
          commandType: 'audio_stream',
          filterValue: filterValue
        })
      });

      if (response.ok) {
        const result = await response.text();
        console.log('🎵 Audio stream response:', result);
        
        // Extract audio stream URL from response
        const urlMatch = result.match(/(http:\/\/localhost:\d+\/audio_stream)/);
        if (urlMatch) {
          const streamUrl = urlMatch[1];
          console.log('🎵 Found audio stream URL:', streamUrl);
          setAudioUrl(streamUrl);
          setIsAudioStreaming(true);
          
          // Create new Audio element and play
          if (audioRef.current) {
            audioRef.current.src = streamUrl;
            audioRef.current.play().catch(err => {
              console.error('Failed to play audio:', err);
              setUpdateMessage('❌ Failed to play audio stream');
            });
          }
          
          setUpdateMessage('✅ Audio streaming started successfully!');
        } else {
          console.error('❌ No audio stream URL found in response');
          setUpdateMessage('❌ No audio stream URL found in response');
        }
        setTimeout(() => setUpdateMessage(null), 3000);
      } else {
        console.error('❌ Failed to start audio stream:', response.statusText);
        setUpdateMessage('❌ Failed to start audio stream');
        setTimeout(() => setUpdateMessage(null), 3000);
      }
    } catch (error) {
      console.error('❌ Error starting audio stream:', error);
      setUpdateMessage(`❌ Error starting audio stream: ${error.message}`);
      setTimeout(() => setUpdateMessage(null), 3000);
    } finally {
      setIsStartingAudio(false);
    }
  };

  const stopAudioStream = async () => {
    setIsStoppingAudio(true);
    try {
      console.log('🛑 Stopping audio stream...');
      
      // Stop the audio playback immediately
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      setIsAudioStreaming(false); // Reset streaming state immediately
      
      // Send stop command to server
      const response = await fetch('http://localhost:3000/run-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: 'chatak',
          password: 'chatak',
          commandType: 'stop_audio_stream',
          filterValue: '0'
        })
      });

      if (response.ok) {
        const result = await response.text();
        console.log('🛑 Audio stream stop response:', result);
        setIsAudioStreaming(false);
        setUpdateMessage('✅ Audio streaming stopped successfully!');
        setTimeout(() => setUpdateMessage(null), 3000);
      } else {
        console.error('❌ Failed to stop audio stream:', response.statusText);
        setUpdateMessage('❌ Failed to stop audio stream');
        setTimeout(() => setUpdateMessage(null), 3000);
      }
    } catch (error) {
      console.error('❌ Error stopping audio stream:', error);
      setUpdateMessage(`❌ Error stopping audio stream: ${error.message}`);
      setTimeout(() => setUpdateMessage(null), 3000);
    } finally {
      setIsStoppingAudio(false);
    }
  };

  const stopChatakX = async () => {
    setIsStoppingChatakX(true);
    try {
      const response = await fetch('http://localhost:3000/stop-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: 'chatak',
          password: 'chatak'
        })
      });

      if (response.ok) {
        setViewerUrl(null);
        console.log('ChatakX stopped successfully');
        // Show success message
        alert('ChatakX stopped successfully!');
      } else {
        const errorText = await response.text();
        console.error('Failed to stop ChatakX:', errorText);
        alert(`Failed to stop ChatakX: ${errorText}`);
      }
    } catch (error) {
      console.error('Error stopping ChatakX:', error);
      alert(`Error stopping ChatakX: ${error.message}`);
    } finally {
      setIsStoppingChatakX(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h2 className="text-xl font-bold">Device Control Panel</h2>
            <p className="text-sm text-gray-600">
              {device.ip} • {device.config.project_name} • ID: {device.config.device_id}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={handleClosePopup}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex h-[calc(90vh-80px)]">
          {/* Left Panel - Controls */}
          <div className="w-80 bg-gray-50 p-4 overflow-y-auto">
            {/* Recorder Settings */}
            <Card className="mb-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Recorder Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label htmlFor="projectName" className="text-xs">Project Name:</Label>
                  <Input
                    id="projectName"
                    value={recorderSettings.projectName}
                    onChange={(e) => setRecorderSettings(prev => ({ ...prev, projectName: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label htmlFor="deviceId" className="text-xs">Device ID:</Label>
                  <Input
                    id="deviceId"
                    value={recorderSettings.deviceId}
                    onChange={(e) => setRecorderSettings(prev => ({ ...prev, deviceId: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label htmlFor="recordMin" className="text-xs">Record Time (Mins):</Label>
                  <Input
                    id="recordMin"
                    type="number"
                    value={recorderSettings.recordMin}
                    onChange={(e) => setRecorderSettings(prev => ({ ...prev, recordMin: parseInt(e.target.value) }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label htmlFor="pauseMin" className="text-xs">Pause Time (Mins):</Label>
                  <Input
                    id="pauseMin"
                    type="number"
                    value={recorderSettings.pauseMin}
                    onChange={(e) => setRecorderSettings(prev => ({ ...prev, pauseMin: parseInt(e.target.value) }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label htmlFor="wakeTime" className="text-xs">Wake Time (hh:mm):</Label>
                  <Input
                    id="wakeTime"
                    type="time"
                    value={recorderSettings.wakeTime}
                    onChange={(e) => setRecorderSettings(prev => ({ ...prev, wakeTime: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label htmlFor="sleepTime" className="text-xs">Sleep Time (hh:mm):</Label>
                  <Input
                    id="sleepTime"
                    type="time"
                    value={recorderSettings.sleepTime}
                    onChange={(e) => setRecorderSettings(prev => ({ ...prev, sleepTime: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <Button 
                    onClick={updateSettings} 
                    disabled={isUpdatingSettings}
                    className="flex-1 h-8 text-xs"
                  >
                    {isUpdatingSettings ? (
                      <>
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        Updating...
                      </>
                    ) : (
                      'Update Settings'
                    )}
                  </Button>
                  <Button 
                    onClick={refreshDeviceData}
                    disabled={isRefreshing}
                    variant="outline"
                    className="h-8 text-xs px-3"
                    title="Refresh device data"
                  >
                    {isRefreshing ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                  </Button>
                </div>
                {updateMessage && (
                  <div className={`text-xs p-2 rounded ${
                    updateMessage.includes('✅') 
                      ? 'bg-green-100 text-green-700 border border-green-200' 
                      : 'bg-red-100 text-red-700 border border-red-200'
                  }`}>
                    {updateMessage}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Bandpass Filters */}
            <Card className="mb-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Frequency Filter</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>20K Hz</span>
                      <span>20000K Hz</span>
                    </div>
                    
                    {/* Double Range Slider Container */}
                    <div className="relative">
                      <input
                        type="range"
                        min="20"
                        max="20000"
                        value={frequencyRange.min}
                        onChange={(e) => setFrequencyRange(prev => ({ 
                          ...prev, 
                          min: Math.min(parseInt(e.target.value), prev.max - 100) 
                        }))}
                        className="absolute w-full h-2 bg-transparent appearance-none cursor-pointer range-slider range-slider-min"
                      />
                      <input
                        type="range"
                        min="20"
                        max="20000"
                        value={frequencyRange.max}
                        onChange={(e) => setFrequencyRange(prev => ({ 
                          ...prev, 
                          max: Math.max(parseInt(e.target.value), prev.min + 100) 
                        }))}
                        className="absolute w-full h-2 bg-transparent appearance-none cursor-pointer range-slider range-slider-max"
                      />
                      
                      {/* Custom Track */}
                      <div className="relative w-full h-2 bg-gray-200 rounded-lg">
                        <div 
                          className="absolute h-2 bg-blue-500 rounded-lg"
                          style={{
                            left: `${((frequencyRange.min - 20) / (20000 - 20)) * 100}%`,
                            width: `${((frequencyRange.max - frequencyRange.min) / (20000 - 20)) * 100}%`
                          }}
                        />
                      </div>
                    </div>
                    
                    {/* Range Display */}
                    <div className="text-center">
                      <div className="text-sm font-medium text-primary">
                        {frequencyRange.min}K - {frequencyRange.max}K Hz
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Selected frequency range
                      </div>
                    </div>

                     <Button 
                onClick={() => {
                  fetch('http://localhost:3000/bandpass', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      ip: device.ip,
                      lowHz: frequencyRange.min,
                      highHz: frequencyRange.max
                    })
                  })
                  .then(res => {
                    if (res.ok) {
                      alert('Bandpass filter applied successfully');
                    } else {
                      res.text().then(text => {
                        alert(`Failed to apply bandpass: ${text}`);
                      });
                    }
                  })
                  .catch(err => {
                    alert(`Error applying bandpass: ${err.message}`);
                  });
                }}
                className="w-full h-8 text-xs mt-2"
              >
                Apply Bandpass Filter
              </Button>
                  </div>
                  
                  <style>{`
                    .range-slider {
                      -webkit-appearance: none;
                      appearance: none;
                      background: transparent;
                    }
                    
                    .range-slider::-webkit-slider-thumb {
                      -webkit-appearance: none;
                      appearance: none;
                      height: 20px;
                      width: 20px;
                      border-radius: 50%;
                      background: #3b82f6;
                      cursor: pointer;
                      border: 2px solid #ffffff;
                      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
                      position: relative;
                      z-index: 2;
                    }
                    
                    .range-slider::-moz-range-thumb {
                      height: 20px;
                      width: 20px;
                      border-radius: 50%;
                      background: #3b82f6;
                      cursor: pointer;
                      border: 2px solid #ffffff;
                      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
                      position: relative;
                      z-index: 2;
                    }
                    
                    .range-slider-min::-webkit-slider-thumb {
                      z-index: 3;
                    }
                    
                    .range-slider-max::-webkit-slider-thumb {
                      z-index: 3;
                    }
                  `}</style>
                </div>
              </CardContent>
            </Card>

            {/* Visualizer Controls */}
            <Card className="mb-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Visualizer Controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  onClick={() => launchViewer('live3d_forest_view')}
                  disabled={isViewerLoading}
                  className="w-full h-8 text-xs"
                >
                  {isViewerLoading ? (
                    <>
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      Starting...
                    </>
                  ) : (
                    'Start Viewer: Forest-Mode'
                  )}
                </Button>
                <Button
                  onClick={() => launchViewer('live3d_city_view')}
                  disabled={isViewerLoading}
                  className="w-full h-8 text-xs"
                >
                  {isViewerLoading ? (
                    <>
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      Starting...
                    </>
                  ) : (
                    'Start Viewer: City-Mode'
                  )}
                </Button>
                <Button
                  onClick={stopChatakX}
                  disabled={isStoppingChatakX}
                  className="w-full h-8 text-xs"
                >
                  {isStoppingChatakX ? (
                    <>
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      Stopping...
                    </>
                  ) : (
                    'Stop ChatakX'
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="default"
                  className="w-full h-8 text-xs"
                  onClick={async () => {
                    console.log('🧪 Archive button clicked');

                    if (!device?.ip || device.ip === 'N/A') {
                      console.warn('⚠️ Invalid device IP:', device?.ip);
                      return;
                    }

                    try {
                      console.log('📡 Fetching archive for IP:', device.ip);
                      const response = await fetch('http://localhost:3000/browse-archive', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ipAddress: device.ip }),
                      });

                      const data = await response.json();
                      console.log('📁 Archive root:', data);
                      setArchiveData(data);
                      setShowArchivePicker(true);
                    } catch (error) {
                      console.error('❌ Failed to load archive:', error);
                    }
                  }}
                >
                  Launch Archive Viewer
                </Button>
                {showArchivePicker && archiveData && (
                  <ArchiveFilePicker
                    isOpen={showArchivePicker}
                    onClose={() => setShowArchivePicker(false)}
                    ip={device.ip}
                    initialPath={archiveData.root || "/"}
                    archiveData={archiveData}
                  />
                )}

              </CardContent>
            </Card>

            {/* Live Audio Streaming */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Live Audio Streaming</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={startAudioStream}
                  disabled={!device.ip || isStartingAudio || isAudioStreaming}
                  className="w-full h-8 text-xs"
                >
                  {isStartingAudio ? (
                    <>
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      Starting...
                    </>
                  ) : isAudioStreaming ? (
                    <>
                      <Volume2 className="w-3 h-3 mr-1" />
                      Streaming
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3 h-3 mr-1" />
                      Stream Audio
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={stopAudioStream}
                  disabled={!device.ip || !isAudioStreaming || isStoppingAudio}
                  className="w-full h-8 text-xs text-destructive hover:bg-destructive/10"
                >
                  {isStoppingAudio ? (
                    <>
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      Stopping...
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3 h-3 mr-1" />
                      Stop Stream
                    </>
                  )}
                </Button>
                
              </CardContent>
            </Card>
          </div>

          {/* Right Panel - 3D Visualizer */}
          <div className="flex-1 p-4">
            <div className="h-full flex flex-col space-y-4">
              {/* 3D Sphere Container */}
              <div className="flex-1 border rounded-lg overflow-hidden">
                {viewerUrl ? (
                  <div className="relative h-full">
                    {isViewerLoading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-gray-100 z-10">
                        <div className="text-center">
                          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                          <p className="text-sm text-gray-600">
                            Loading 3D Viewer...
                            {retryCount > 0 && ` (Retry ${retryCount}/3)`}
                          </p>
                        </div>
                      </div>
                    )}
                    
                    {viewerError && !isViewerLoading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-red-50 z-10">
                        <div className="text-center p-4">
                          <div className="text-red-500 mb-4">
                            <Eye className="w-12 h-12 mx-auto mb-2" />
                            <p className="text-sm font-medium">Viewer Error</p>
                          </div>
                          <p className="text-xs text-gray-600 mb-4 max-w-sm">
                            {viewerError}
                          </p>
                          <div className="flex gap-2 justify-center">
                            <Button
                              onClick={() => handleViewerRetry(viewerUrl)}
                              size="sm"
                              variant="outline"
                              disabled={retryCount >= 3}
                            >
                              <RefreshCw className="w-3 h-3 mr-1" />
                              Retry
                            </Button>
                            <Button
                              onClick={() => {
                                setViewerUrl(null);
                                setViewerError(null);
                                setRetryCount(0);
                              }}
                              size="sm"
                              variant="ghost"
                            >
                              Close
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    <iframe
                      key={`${viewerUrl}-${retryCount}`} // Force reload when URL or retry count changes
                      src={viewerUrl}
                      title="3D Visualizer"
                      width="100%"
                      height="100%"
                      frameBorder="0"
                      allowFullScreen
                      onLoad={() => {
                        console.log('3D Viewer loaded successfully');
                        setIsViewerLoading(false);
                        setViewerError(null);
                        
                        // Clear any existing timeout
                        if ((window as any).viewerLoadTimeout) {
                          clearTimeout((window as any).viewerLoadTimeout);
                          (window as any).viewerLoadTimeout = null;
                        }
                      }}
                      onError={(e) => {
                        console.error('3D Viewer failed to load:', e);
                        setViewerError('Failed to load 3D viewer. The server might not be ready yet.');
                        handleViewerRetry(viewerUrl);
                      }}
                    />
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center bg-gray-100">
                    <div className="text-center text-gray-500">
                      <Eye className="w-12 h-12 mx-auto mb-2" />
                      <p>Click "Start Viewer" to launch 3D visualization</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Audio Player and Spectrogram - Below 3D Sphere */}
              {isAudioStreaming && (
                <div className="space-y-3">
                  {/* Embedded Audio Player */}
                  <div className="p-3 border rounded-lg bg-gray-50">
                    <div className="text-sm font-medium text-gray-700 mb-2 flex items-center">
                      <Volume2 className="w-4 h-4 mr-2" />
                      Live Audio Stream
                    </div>
                    <audio
                      ref={audioRef}
                      controls
                      autoPlay
                      className="w-full h-10"
                      style={{ height: '40px' }}
                    >
                      Your browser does not support the audio element.
                    </audio>
                    {audioRef.current?.src && (
                      <div className="text-xs text-gray-500 mt-1">
                        Stream URL: {audioRef.current.src}
                      </div>
                    )}
                  </div>
                  
                  {/* Spectrogram Status */}
                  <div className="p-3 border rounded-lg bg-blue-50 border-blue-200">
                    <div className="text-sm font-medium text-blue-800 mb-2 flex items-center">
                      <BarChart3 className="w-4 h-4 mr-2" />
                      Live Spectrogram (vtlivesgram)
                    </div>
                    <div className="text-xs text-blue-700 space-y-1">
                      <p>✅ vtlivesgram opened in separate window</p>
                      <p>📊 Real-time frequency analysis</p>
                      <p>🎛️ Interactive spectrogram controls</p>
                    </div>
                    <div className="mt-2 p-2 bg-blue-100 rounded text-xs text-blue-800">
                      <strong>Note:</strong> vtlivesgram runs in its own window for optimal performance and full feature access.
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DevicePopup;
