import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { useRef } from 'react';
import { Progress } from '@/components/ui/progress';
import { 
  Wifi, 
  WifiOff, 
  CheckCircle, 
  XCircle, 
  Loader2, 
  RefreshCw,
  Settings,
  MapPin,
  Clock,
  Battery,
  Signal,
  HardDrive,
  Eye
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { apiService } from '@/services/api';
import DevicePopup from '@/components/DevicePopup';
import { useDeviceManagement } from '@/hooks/useDeviceManagement';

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

const DeviceConnection: React.FC = () => {
  const { isConnected, connectedDevices: hookConnectedDevices, loadConnectionState, saveConnectionState } = useDeviceManagement();
  
  const handleDeviceClick = (device: DeviceInfo) => {
    setSelectedDevice(device);
    setIsPopupOpen(true);
  };

  const [scanCompleted, setScanCompleted] = useState(false);



  const navigate = useNavigate();
  const location = useLocation();
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [manualConnection, setManualConnection] = useState(false);
  const [connectionData, setConnectionData] = useState({
    ipAddress: '',
    userId: 'chatak',
    password: 'chatak'
  });
  // Remove local connectedDevices state - use hook state instead
  const [logs, setLogs] = useState<string[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<DeviceInfo | null>(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isInitialConnection, setIsInitialConnection] = useState(false);
  const [refreshingDevices, setRefreshingDevices] = useState<{ [key: string]: boolean }>({});

  const refreshDeviceValues = async (device: DeviceInfo) => {
    try {
      setRefreshingDevices(prev => ({ ...prev, [device.ip]: true }));
      addLog(`🔄 Refreshing values for device ${device.ip}...`);

      const response = await fetch('http://localhost:3000/sync-values', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: connectionData.userId,
          password: connectionData.password
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to refresh: ${await response.text()}`);
      }

      const deviceData = await response.json();
      const updatedDevice: DeviceInfo = {
        ...device,
        config: {
          device_id: deviceData.deviceId || device.config.device_id,
          project_name: deviceData.projectName || device.config.project_name,
          record: deviceData.recordMin || device.config.record,
          pause: deviceData.pauseMin || device.config.pause,
          wake: deviceData.wakeTime || device.config.wake,
          sleep: deviceData.sleepTime || device.config.sleep
        },
        battery: deviceData.battery || device.battery,
        signal: deviceData.signal || device.signal,
        memory: deviceData.memory || device.memory,
        status: 'connected'
      };

      const updatedDevices = hookConnectedDevices.map(d => 
        d.ip === device.ip ? updatedDevice : d
      );
      
      saveConnectionState(updatedDevices);
      addLog(`✅ Successfully refreshed values for device ${device.ip}`);
    } catch (error: any) {
      addLog(`❌ Error refreshing device ${device.ip}: ${error.message}`);
    } finally {
      setRefreshingDevices(prev => ({ ...prev, [device.ip]: false }));
    }
  };

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, `[${timestamp}] ${message}`]);
  };

  const closePopup = async () => {
    try {
      if (selectedDevice) {
        addLog(`🔄 Refreshing values for ${selectedDevice.ip} after popup close...`);
        const response = await fetch('http://localhost:3000/sync-values', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ipAddress: selectedDevice.ip,
            userId: connectionData.userId,
            password: connectionData.password
          })
        });

        if (response.ok) {
          const deviceData = await response.json();
          const updatedDevice: DeviceInfo = {
            ...selectedDevice,
            config: {
              device_id: deviceData.deviceId || selectedDevice.config.device_id,
              project_name: deviceData.projectName || selectedDevice.config.project_name,
              record: deviceData.recordMin || selectedDevice.config.record,
              pause: deviceData.pauseMin || selectedDevice.config.pause,
              wake: deviceData.wakeTime || selectedDevice.config.wake,
              sleep: deviceData.sleepTime || selectedDevice.config.sleep
            },
            battery: deviceData.battery || selectedDevice.battery,
            signal: deviceData.signal || selectedDevice.signal,
            memory: deviceData.memory || selectedDevice.memory,
            status: 'connected'
          };

          // Update the device in the connected devices list
          const updatedDevices = hookConnectedDevices.map(d => 
            d.ip === selectedDevice.ip ? updatedDevice : d
          );
          saveConnectionState(updatedDevices);
          addLog(`✅ Device values refreshed successfully for ${selectedDevice.ip}`);
        }
      }
    } catch (error) {
      addLog(`❌ Error refreshing device values: ${error.message}`);
    } finally {
      setIsPopupOpen(false);
      setSelectedDevice(null);
    }
  };

  // Load connection state on component mount
  useEffect(() => {
    loadConnectionState();
  }, [loadConnectionState]);

  // Verify connections after devices are loaded (with delay to allow connection to stabilize)
  useEffect(() => {
    if (hookConnectedDevices.length > 0 && !isInitialConnection) {
      // Add delay to allow connections to stabilize before verification
      const timeoutId = setTimeout(() => {
        verifyConnectedDevices();
      }, 3000); // 3 second delay
      
      return () => clearTimeout(timeoutId);
    }
  }, [hookConnectedDevices.length, isInitialConnection]);

  // Verify that loaded devices are actually still connected
  const verifyConnectedDevices = async () => {
    if (hookConnectedDevices.length === 0) return;
    
    setIsVerifying(true);
    addLog(`🔍 Verifying ${hookConnectedDevices.length} device connections...`);
    const verifiedDevices: DeviceInfo[] = [];
    
    for (const device of hookConnectedDevices) {
      try {
        addLog(`🔍 Checking device ${device.ip}...`);
        const response = await fetch('http://localhost:3000/sync-values', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ipAddress: device.ip,
            userId: connectionData.userId,
            password: connectionData.password
          })
        });
        
        if (response.ok) {
          const deviceData = await response.json();
          const verifiedDevice: DeviceInfo = {
            ...device,
            config: {
              device_id: deviceData.deviceId || device.config.device_id,
              project_name: deviceData.projectName || device.config.project_name,
              record: deviceData.recordMin || device.config.record,
              pause: deviceData.pauseMin || device.config.pause,
              wake: deviceData.wakeTime || device.config.wake,
              sleep: deviceData.sleepTime || device.config.sleep
            },
            status: 'connected'
          };
          verifiedDevices.push(verifiedDevice);
          addLog(`✅ Device ${device.ip} verified and still connected`);
        } else {
          const errorText = await response.text();
          addLog(`❌ Device ${device.ip} verification failed: ${response.status} - ${errorText}`);
        }
      } catch (error) {
        addLog(`❌ Device ${device.ip} verification error: ${error}`);
      }
      
      // Add small delay between verifications to avoid overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    // Only update if there's a difference
    if (verifiedDevices.length !== hookConnectedDevices.length) {
      addLog(`📊 Verification complete: ${verifiedDevices.length} out of ${hookConnectedDevices.length} devices verified`);
      saveConnectionState(verifiedDevices);
    } else {
      addLog(`📊 All ${verifiedDevices.length} devices verified successfully`);
    }
    
    setIsVerifying(false);
  };

  // Load selected project from localStorage or URL params
  useEffect(() => {
    const loadSelectedProject = () => {
      try {
        // Try to get project from URL params first
        const urlParams = new URLSearchParams(location.search);
        const projectId = urlParams.get('projectId');
        
        if (projectId) {
          console.log('Loading project from URL params:', projectId);
          // Skip database call - create project with the ID
          const project = {
            id: projectId,
            name: 'Project from URL',
            description: 'Project loaded from URL parameters',
            baseLocation: null,
            micLocations: [],
            settings: {
              recordingDuration: 30,
              pauseDuration: 10,
              wakeTime: '06:00',
              sleepTime: '18:00',
              coverageRadius: 100,
              micRange: 50
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          setSelectedProject(project);
          localStorage.setItem('selectedProject', JSON.stringify(project));
        } else {
          // Fallback to localStorage
          const savedProject = localStorage.getItem('selectedProject');
          if (savedProject) {
            const project = JSON.parse(savedProject);
            console.log('Loading project from localStorage:', project);
            setSelectedProject(project);
          } else {
            // No project selected, create a default project
            console.log('No project found, creating default project');
            const defaultProject = {
              id: Date.now().toString(),
              name: 'Default Project',
              description: 'Auto-created project',
              baseLocation: null,
              micLocations: [],
              settings: {
                recordingDuration: 30,
                pauseDuration: 10,
                wakeTime: '06:00',
                sleepTime: '18:00',
                coverageRadius: 100,
                micRange: 50
              },
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
            setSelectedProject(defaultProject);
            localStorage.setItem('selectedProject', JSON.stringify(defaultProject));
            addLog('📋 Created default project for device connection');
          }
        }
      } catch (error) {
        console.error('Error loading project:', error);
        navigate('/');
      }
    };

    loadSelectedProject();
  }, [location.search, navigate]);

  // Log hook state changes for debugging
  useEffect(() => {
    console.log('🔄 Hook connected devices changed:', hookConnectedDevices);
    if (hookConnectedDevices.length > 0) {
      addLog(`📱 Hook state updated: ${hookConnectedDevices.length} connected devices`);
    }
  }, [hookConnectedDevices]);

  // Auto-scan for devices when project is loaded (only if no devices are already connected)
  useEffect(() => {
    if (selectedProject && !isConnected) {
      addLog('🔍 No connected devices found, starting device scan...');
      scanForDevices();
    } else if (selectedProject && isConnected) {
      addLog(`✅ Using existing connection state with ${hookConnectedDevices.length} devices`);
    }
  }, [selectedProject, isConnected, hookConnectedDevices.length]);

const discoveredDevicesRef = useRef<DeviceInfo[]>([]);
const connectedDevicesCountRef = useRef<number>(0);

  // Update ref when hook connectedDevices changes
  useEffect(() => {
    connectedDevicesCountRef.current = hookConnectedDevices.length;
    console.log('📊 Connected devices count updated:', hookConnectedDevices.length);
  }, [hookConnectedDevices]);

  const scanForDevices = () => {
    setIsScanning(true);
    setIsInitialConnection(true);
    setConnectionError(null);
    addLog('🔍 Starting device scan...');

    discoveredDevicesRef.current = [];

    const eventSource = new EventSource('http://localhost:3001/api/devices');

    eventSource.onmessage = (event) => {
      const rawDevice = JSON.parse(event.data);

      const scannedDevice: DeviceInfo = {
        ip: rawDevice.ip,
        config: {
          device_id: rawDevice.config.device_id || 'Unknown',
          project_name: rawDevice.config.project_name || 'Unknown',
          record: rawDevice.config.record || '0',
          pause: rawDevice.config.pause || '0',
          wake: rawDevice.config.wake || '00:00',
          sleep: rawDevice.config.sleep || '23:59'
        },
        battery: rawDevice.battery || 'N/A',
        signal: rawDevice.signal || 'N/A',
        memory: rawDevice.memory || 'N/A',
        status: 'disconnected'
      };

      discoveredDevicesRef.current.push(JSON.parse(JSON.stringify(scannedDevice)));
      setDevices(prev => {
        const updated = [...prev, scannedDevice];
        localStorage.setItem('discoverredDevices', JSON.stringify(updated));
        return updated;
    })
      addLog(`📡 Found device ${scannedDevice.ip}`);
    };

    eventSource.onerror = () => {
      addLog('❌ Scanner stream error');
      eventSource.close();
      setIsScanning(false);
    };

    setTimeout(async () => {
      eventSource.close();
      setIsScanning(false);
      setScanCompleted(true);
      addLog('✅ Scan complete');

      for (const rawDevice of discoveredDevicesRef.current) {
        const deviceCopy: DeviceInfo = JSON.parse(JSON.stringify(rawDevice));

        let attempts = 0;
        let connected = false;

        while (attempts < 3 && !connected) {
          attempts++;
          addLog(`🔌 Attempt ${attempts} to connect ${deviceCopy.ip}`);
          connected = await connectToDevice(deviceCopy);

          if (!connected && attempts < 3) {
            await new Promise(res => setTimeout(res, 1000)); // delay before retry
          }
        }

        if (!connected) {
          addLog(`🚫 Device ${deviceCopy.ip} failed to connect after 3 attempts`);
        } else {
          addLog(`✅ Successfully connected to ${deviceCopy.ip}`);
        }

        await new Promise(res => setTimeout(res, 1000)); // increased delay between devices
      }

      discoveredDevicesRef.current = [];
      
      // Final summary
      setTimeout(() => {
        addLog(`📊 Device connection process completed. Total connected devices: ${connectedDevicesCountRef.current}`);
        console.log('Final connected devices count:', connectedDevicesCountRef.current);
        setIsInitialConnection(false); // Allow verification to run now
      }, 1000);
    }, 15000);
  };


    const connectToDevice = async (device: DeviceInfo): Promise<boolean> => {
      
      
      addLog(`Connecting to device ${device.ip}...`);

      try {
        const response = await fetch('http://localhost:3000/sync-values', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ipAddress: device.ip,
            userId: connectionData.userId,
            password: connectionData.password
          })
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Failed to connect: ${errorText}`);
        }

        const deviceData = await response.json();

        const connectedDevice: DeviceInfo = {
          ...device,
          config: {
            device_id: deviceData.deviceId || device.config.device_id,
            project_name: deviceData.projectName || device.config.project_name,
            record: deviceData.recordMin || device.config.record,
            pause: deviceData.pauseMin || device.config.pause,
            wake: deviceData.wakeTime || device.config.wake,
            sleep: deviceData.sleepTime || device.config.sleep
          },
          battery: deviceData.battery || device.battery,
          signal: deviceData.signal || device.signal,
          memory: deviceData.memory || device.memory,
          status: 'connected'
        };

        //Read from localStorage to ensure we have the latest state
        const savedState = localStorage.getItem('deviceConnectionState');
        let currentDevices = [];

        if(savedState){
          try{
            const parsed = JSON.parse(savedState);
            currentDevices = Array.isArray(parsed.connectedDevices) ? parsed.connectedDevices : [];
          } catch (e){
            console.error('Error parsing saved connection state:', e);
            currentDevices = [];
          }
        }

        // Check if device is already connected and add to state
        const alreadyExists = currentDevices.some(d => d.ip === connectedDevice.ip);
        if (alreadyExists) {
          addLog(`🔁 Skipping duplicate connection for ${device.ip}`);
          return true;
        }
        
        addLog(`✅ Connected to device ${device.ip} - ${connectedDevice.config.project_name}`);
        const newConnectedDevices = [...currentDevices, connectedDevice];
        
        console.log(`📊 Total connected devices: ${newConnectedDevices.length}`, newConnectedDevices);
        
        // Update ref for accurate count
        connectedDevicesCountRef.current = newConnectedDevices.length;
        
        // Save connection state immediately
        saveConnectionState(newConnectedDevices);

        //Update discovered devices list with connected status
        const discoveredDevices = JSON.parse(localStorage.getItem('discoveredDevices') || '[]');
        const updatedDiscovered = discoveredDevices.map((d: DeviceInfo) => 
          d.ip === device.ip ? { ...d, status: 'connected' } : d
        );
        localStorage.setItem('discoveredDevices', JSON.stringify(updatedDiscovered));

      // Trigger SyncDevices
      const syncResponse = await fetch('http://localhost:3000/run-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: connectionData.userId,
          password: connectionData.password,
          commandType: 'SyncDevices',
          filterValue: '0'
        })
      });

      const syncResult = await syncResponse.text();
      addLog(`🔄 SyncDevices response: ${syncResult}`);
      return true;

      } catch (error: any) {
        addLog(`❌ Connection error for ${device.ip}: ${error.message}`);
        return false;
      }
    };



  const connectToManualDevice = async () => {
    if (!connectionData.ipAddress) {
      setConnectionError('Please enter an IP address');
      return;
    }

    const device: DeviceInfo = {
      ip: connectionData.ipAddress,
      config: {
        device_id: 'Unknown',
        project_name: 'Unknown',
        record: '0',
        pause: '0',
        wake: '00:00',
        sleep: '23:59'
      },
      battery: 'N/A',
      signal: 'N/A',
      memory: 'N/A',
      status: 'disconnected'
    };

    try {
      console.log(`🔌 Connecting to manual device at ${device.ip}...`);
      await connectToDevice(device);

      // 🔁 Trigger SyncDevices command after connection
      const syncResponse = await fetch('http://localhost:3000/run-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: device.ip,
          userId: connectionData.userId,
          password: connectionData.password,
          commandType: 'SyncDevices',
          filterValue: '0'
        })
      });

      const syncResult = await syncResponse.text();
      console.log(`🔄 SyncDevices response: ${syncResult}`);
    } catch (error: any) {
      console.error(`❌ Manual connection error: ${error.message}`);
      setConnectionError(`Manual connection error: ${error.message}`);
    }
  };

  const proceedToSetup = async () => {
    if (hookConnectedDevices.length > 0) {
      try {
        console.log('Selected project:', selectedProject);
        console.log('Project ID:', selectedProject?.id);
        console.log('Project name:', selectedProject?.name);
        
        if (!selectedProject?.id) {
          setConnectionError('No project selected or project ID missing');
          addLog('❌ Error: Project ID is missing. Please go back and select a project.');
          return;
        }
        
        addLog(`🚀 Skipping database verification - proceeding directly to setup`);
        addLog(`📋 Project: ${selectedProject.name} (ID: ${selectedProject.id})`);
        addLog(`📱 Connected devices: ${hookConnectedDevices.length}`);
        
        // Save connected devices to localStorage for setup page
        localStorage.setItem('connectedDevices', JSON.stringify(hookConnectedDevices));
        localStorage.setItem('selectedProject', JSON.stringify(selectedProject));
        
        addLog(`🚀 Redirecting to setup page...`);
        navigate('/setup');
      } catch (error) {
        console.error('Error proceeding to setup:', error);
        addLog(`❌ Error proceeding to setup: ${error.message}`);
        setConnectionError(`Failed to proceed to setup: ${error.message}`);
      }
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'connected':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'connecting':
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <WifiOff className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'connected':
        return <Badge variant="default" className="bg-green-500">Connected</Badge>;
      case 'connecting':
        return <Badge variant="secondary">Connecting...</Badge>;
      case 'error':
        return <Badge variant="destructive">Error</Badge>;
      default:
        return <Badge variant="outline">Disconnected</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-gray-900">
            Connect to ZODAS Devices
          </h1>
        </div>

        {/* Connection Status */}
        {isConnected && (
          <Alert className="border-green-200 bg-green-50">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <AlertDescription className="text-green-800">
              <strong>Devices Already Connected!</strong> You have {hookConnectedDevices.length} device(s) connected from a previous session. 
              No need to reconnect unless you want to add more devices.
            </AlertDescription>
          </Alert>
        )}

        {/* Connection Methods */}
        <div className="grid grid-cols-1 lg:grid-cols-2 flex items-center justify-center gap-6">
          {/* Auto Scan */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wifi className="w-5 h-5" />
                Auto Device Discovery
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-600">
                Automatically scan for ZODAS devices on your network
              </p>
              
              <Button 
                onClick={scanForDevices} 
                disabled={isScanning}
                className="w-full"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Re-Scan for Devices...
                  </>
                )}
              </Button>

            </CardContent>
          </Card>

          {/* Manual Connection */}
          {scanCompleted && devices.length === 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Manual Connection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-600">
                Connect to a specific device using IP address
              </p>
              
              <div className="space-y-3">
                <div>
                  <Label htmlFor="ipAddress">IP Address</Label>
                  <Input
                    id="ipAddress"
                    value={connectionData.ipAddress}
                    onChange={(e) => setConnectionData(prev => ({ 
                      ...prev, 
                      ipAddress: e.target.value 
                    }))}
                    placeholder="192.168.1.100"
                  />
                </div>
                
                <div>
                  <Label htmlFor="userId">User ID</Label>
                  <Input
                    id="userId"
                    value={connectionData.userId}
                    onChange={(e) => setConnectionData(prev => ({ 
                      ...prev, 
                      userId: e.target.value 
                    }))}
                    placeholder="chatak"
                  />
                </div>
                
                <div>
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={connectionData.password}
                    onChange={(e) => setConnectionData(prev => ({ 
                      ...prev, 
                      password: e.target.value 
                    }))}
                    placeholder="Enter password"
                  />
                </div>
              </div>

              <Button 
                onClick={connectToManualDevice}
                disabled={isConnecting}
                className="w-full"
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  'Connect to Device'
                )}
              </Button>
            </CardContent>
          </Card>
          )}
        </div>

        {/* Connected Devices */}
        {hookConnectedDevices.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-500" />
                Connected Devices ({hookConnectedDevices.length})
                {isVerifying && (
                  <Badge variant="outline" className="ml-2">
                    <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                    Verifying...
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                 {hookConnectedDevices.map((device, index) => (
              <div
                key={index}
                className="w-full p-4 border rounded hover:bg-gray-100 transition"
              >
                <div className="flex justify-between items-center">
                  <div className="flex-grow cursor-pointer" onClick={() => handleDeviceClick(device)}>
                    <div className="font-mono text-sm">{device.ip}</div>
                    <div className="text-xs text-gray-500">
                      Project: {device.config.project_name} • ID: {device.config.device_id}
                    </div>
                    <div className="text-xs text-gray-500">
                      Wake: {device.config.wake} | Sleep: {device.config.sleep}
                    </div>
                    <div className="text-xs text-gray-500">
                      Battery: {device.battery} • Signal: {device.signal}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="text-green-600 font-semibold">✓ Connected</div>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        refreshDeviceValues(device);
                      }}
                      disabled={refreshingDevices[device.ip]}
                    >
                      {refreshingDevices[device.ip] ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4 mr-1" />
                      )}
                      {refreshingDevices[device.ip] ? 'Refreshing...' : 'Refresh'}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
 
              </div>
            </CardContent>
          </Card>
        )}



        {/* Error Display */}
        {connectionError && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription>{connectionError}</AlertDescription>
          </Alert>
        )}

        {/* Action Buttons */}
        <div className="flex justify-between">
          <div className="flex gap-2">
            {hookConnectedDevices.length > 0 && (
              <Button 
                onClick={verifyConnectedDevices}
                disabled={isVerifying}
                variant="outline"
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Refresh Connections
                  </>
                )}
              </Button>
            )}
          </div>
          
          <div>
            {hookConnectedDevices.length > 0 && (
              <Button onClick={proceedToSetup}>
                Proceed to Setup ({hookConnectedDevices.length} devices)
              </Button>
            )}
          </div>
        </div>

        {/* Connection Logs Toggle */}
        {logs.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Connection Logs</CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowLogs(!showLogs)}
                >
                  {showLogs ? 'Hide Logs' : 'Show Logs'}
                </Button>
              </div>
            </CardHeader>
            {showLogs && (
              <CardContent>
                <div className="bg-gray-900 text-green-400 p-4 rounded font-mono text-sm max-h-40 overflow-y-auto">
                  {logs.map((log, index) => (
                    <div key={index}>{log}</div>
                  ))}
                </div>
              </CardContent>
            )}
          </Card>
        )}
      </div>

      {/* Device Popup */}
      {selectedDevice && (
        <DevicePopup
          device={selectedDevice}
          isOpen={isPopupOpen}
          onClose={closePopup}
        />
      )}
    </div>
  );
};

export default DeviceConnection;