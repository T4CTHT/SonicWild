import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { useDevice } from '@/contexts/DeviceContext';
import { 
  Search, 
  Wifi, 
  CheckCircle, 
  XCircle, 
  Loader2,
  MapPin,
  Battery,
  HardDrive,
  Settings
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
  error?: string;
}

interface DeviceScannerProps {
  onDeviceSelect: (device: DeviceInfo) => void;
  onConnect: (ip: string, userId: string, password: string) => void;
}

const DeviceScanner: React.FC<DeviceScannerProps> = ({ onDeviceSelect, onConnect }) => {
  const { setConnectedDevice, setDeviceSettings, setIsConnected } = useDevice();
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [scanLog, setScanLog] = useState<string[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<DeviceInfo | null>(null);

  const addLog = (message: string) => {
    setScanLog(prev => [...prev, `${new Date().toLocaleTimeString()}: ${message}`]);
  };

  const scanDevices = async () => {
    setIsScanning(true);
    setScanProgress(0);
    setDevices([]);
    setScanLog([]);
    addLog('Starting device scan...');

    try {
      // First, try to find real devices
      addLog('Scanning for real ZODAS devices...');
      setScanProgress(10);
      
      // Try common IP ranges for ZODAS devices
      const knownIPs = [
        '192.168.28.244',
        '192.168.1.30', 
        '192.168.1.34',
        '192.168.1.93'
      ];
      
      // Also try some common ranges
      const commonIPs = [
        '192.168.1.100', '192.168.1.101', '192.168.1.102', '192.168.1.103',
        '192.168.1.104', '192.168.1.105', '192.168.1.106', '192.168.1.107'
      ];
      
      const allIPs = [...knownIPs, ...commonIPs];
      const discoveredDevices = [];
      let realDevicesFound = 0;
      
      for (let i = 0; i < allIPs.length; i++) {
        const ip = allIPs[i];
        addLog(`Checking ${ip}...`);
        setScanProgress(10 + (i / allIPs.length) * 40);
        
        try {
          const response = await fetch('http://localhost:3000/sync-values', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              ipAddress: ip, 
              userId: 'chatak', 
              password: 'chatak' 
            })
          });
          
          if (response.ok) {
            const deviceData = await response.json();
            discoveredDevices.push({
              ip,
              config: {
                device_id: deviceData.deviceId || 'Unknown',
                project_name: deviceData.projectName || 'Unknown',
                record: deviceData.recordMin || '0',
                pause: deviceData.pauseMin || '0',
                wake: deviceData.wakeTime || '00:00',
                sleep: deviceData.sleepTime || '00:00'
              },
              battery: 'N/A',
              signal: 'N/A',
              memory: 'N/A',
              isRealDevice: true
            });
            realDevicesFound++;
            addLog(`✅ Found real device at ${ip}`);
          } else {
            addLog(`❌ ${ip} not responding`);
          }
        } catch (error) {
          addLog(`❌ ${ip} connection failed`);
        }
        
        // Add small delay to avoid overwhelming the network
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      if (realDevicesFound === 0) {
        addLog('❌ No real devices found');
        addLog('💡 Make sure your ZODAS devices are connected to the network');
      } else {
        addLog(`✅ Found ${realDevicesFound} real device(s)`);
      }
      
      setDevices(discoveredDevices);
      setScanProgress(100);
      addLog(`Scan completed - found ${discoveredDevices.length} total devices`);
      
    } catch (error) {
      console.error('Scan error:', error);
      addLog(`Scan failed: ${error.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  const connectToDevice = async (device: DeviceInfo) => {
    setSelectedDevice(device);
    onDeviceSelect(device);

    try {
      // Connect to real device using sync-values
      addLog(`Connecting to device ${device.ip}...`);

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
        const deviceSettings = {
          deviceId: deviceData.deviceId || device.config.device_id,
          projectName: deviceData.projectName || device.config.project_name,
          recordMin: parseInt(deviceData.recordMin || device.config.record),
          pauseMin: parseInt(deviceData.pauseMin || device.config.pause),
          wakeTime: deviceData.wakeTime || device.config.wake,
          sleepTime: deviceData.sleepTime || device.config.sleep,
          ipAddress: device.ip,
          userId: 'chatak',
          password: 'chatak'
        };

        // Store device info and settings in context
        setConnectedDevice(device);
        setDeviceSettings(deviceSettings);
        setIsConnected(true);

        addLog(`✅ Connected to device ${device.ip} - ${deviceSettings.projectName}`);
        onConnect(device.ip, 'chatak', 'chatak');
      } else {
        addLog(`❌ Failed to connect to device ${device.ip}`);
      }
    } catch (error) {
      addLog(`❌ Connection error: ${error.message}`);
    }
  };

  const getSignalStrength = (signal: string): 'strong' | 'medium' | 'weak' => {
    if (signal.includes('N/A')) return 'weak';
    if (signal.includes('Signal level=')) {
      const match = signal.match(/Signal level=(-?\d+)/);
      if (match) {
        const level = parseInt(match[1]);
        if (level > -50) return 'strong';
        if (level > -70) return 'medium';
      }
    }
    return 'weak';
  };

  const getBatteryLevel = (battery: string): number => {
    if (battery.includes('N/A')) return 0;
    const match = battery.match(/(\d+)%/);
    return match ? parseInt(match[1]) : 0;
  };

  const getMemoryUsage = (memory: string): number => {
    const lines = memory.split('\n');
    if (lines.length > 1) {
      const memLine = lines[1].split(/\s+/);
      if (memLine.length > 2) {
        const total = parseInt(memLine[1]);
        const used = parseInt(memLine[2]);
        return total > 0 ? Math.round((used / total) * 100) : 0;
      }
    }
    return 0;
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold">Device Scanner</h3>
            <p className="text-sm text-muted-foreground">
              Automatically discover and connect to ZODAS devices
            </p>
          </div>
          <Button 
            onClick={scanDevices}
            disabled={isScanning}
            className="button-professional"
          >
            {isScanning ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Search className="w-4 h-4 mr-2" />
            )}
            {isScanning ? 'Scanning...' : 'Scan & Connect'}
          </Button>
        </div>

        {isScanning && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Scanning devices...</span>
              <span>{scanProgress}%</span>
            </div>
            <Progress value={scanProgress} className="w-full" />
          </div>
        )}

        {scanLog.length > 0 && (
          <div className="mt-4 p-3 bg-muted/30 rounded-lg">
            <h4 className="text-sm font-medium mb-2">Scan Log</h4>
            <div className="text-xs space-y-1 max-h-32 overflow-y-auto">
              {scanLog.map((log, index) => (
                <div key={index} className="text-muted-foreground">{log}</div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {devices.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Discovered Devices</h3>
          <div className="grid gap-4">
            {devices.map((device, index) => (
              <div 
                key={device.ip}
                className={`p-4 border rounded-lg cursor-pointer transition-all ${
                  selectedDevice?.ip === device.ip 
                    ? 'border-primary bg-primary/10' 
                    : 'border-border hover:border-primary/50'
                }`}
                onClick={() => connectToDevice(device)}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${
                      device.error ? 'bg-red-500' : 'bg-green-500'
                    }`}></div>
                    <span className="font-medium">{device.ip}</span>
                    <Badge variant="outline">
                      {device.config.device_id}
                    </Badge>
                    <Badge className="status-online">
                      Real Device
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    {device.error ? (
                      <XCircle className="w-4 h-4 text-red-500" />
                    ) : (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    )}
                    <Badge className={
                      getSignalStrength(device.signal) === 'strong' ? 'status-online' :
                      getSignalStrength(device.signal) === 'medium' ? 'status-warning' :
                      'status-offline'
                    }>
                      {getSignalStrength(device.signal)}
                    </Badge>
                  </div>
                </div>

                {!device.error && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <Battery className="w-4 h-4 text-secondary" />
                      <span>Battery: {getBatteryLevel(device.battery)}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-primary" />
                      <span>Memory: {getMemoryUsage(device.memory)}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-accent" />
                      <span>Project: {device.config.project_name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-muted-foreground" />
                      <span>Record: {device.config.record}min</span>
                    </div>
                  </div>
                )}

                {device.error && (
                  <Alert>
                    <XCircle className="h-4 w-4" />
                    <AlertDescription>
                      Connection failed: {device.error}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {selectedDevice && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Selected Device</h3>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Wifi className="w-4 h-4 text-primary" />
              <span className="font-medium">{selectedDevice.ip}</span>
              <Badge variant="outline">{selectedDevice.config.device_id}</Badge>
            </div>
            <div className="text-sm text-muted-foreground">
              Project: {selectedDevice.config.project_name} | 
              Record: {selectedDevice.config.record}min | 
              Pause: {selectedDevice.config.pause}min
            </div>
            <div className="text-sm text-muted-foreground">
              Wake: {selectedDevice.config.wake} | 
              Sleep: {selectedDevice.config.sleep}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};

export default DeviceScanner;
