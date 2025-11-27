import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useDeviceManagement } from "@/hooks/useDeviceManagement";
import { 
  MapPin, 
  Wifi, 
  WifiOff, 
  Battery, 
  HardDrive,
  Settings,
  Play,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Loader2
} from "lucide-react";

const DeviceManagement = () => {
  const {
    isConnecting,
    connectionError,
    globalSettings,
    isSettingsLoading,
    settingsError,
    isCommandRunning,
    commandOutput,
    commandError,
    connectDevices,
    updateSettings,
    runCommand,
    stopCommand,
    clearErrors
  } = useDeviceManagement();

  const [baseCamp, setBaseCamp] = useState({
    lat: "34.0522",
    lng: "-118.2437"
  });
  
  const [micLocations, setMicLocations] = useState([
    { id: "MA-001", lat: "34.0523", lng: "-118.2438", deployed: true },
    { id: "MA-002", lat: "34.0521", lng: "-118.2436", deployed: true },
    { id: "MA-003", lat: "34.0524", lng: "-118.2439", deployed: false }
  ]);

  const [recorderSettings, setRecorderSettings] = useState({
    projectName: "Forest Watch",
    deviceId: "MA-001",
    recordTime: "60",
    pauseTime: "10",
    wakeTime: "06:00",
    sleepTime: "18:00"
  });

  const [connectionData, setConnectionData] = useState({
    ipAddress: "192.168.1.100",
    userId: "admin",
    password: ""
  });

  const [deviceStatuses, setDeviceStatuses] = useState([
    { 
      id: "MA-001", 
      online: false, 
      battery: 0, 
      memory: 0, 
      signal: "N/A",
      lastSeen: "Never"
    },
    { 
      id: "MA-002", 
      online: false, 
      battery: 0, 
      memory: 0, 
      signal: "N/A",
      lastSeen: "Never"
    },
    { 
      id: "MA-003", 
      online: false, 
      battery: 0, 
      memory: 0, 
      signal: "N/A",
      lastSeen: "Never"
    }
  ]);

  // Update device statuses when global settings change
  useEffect(() => {
    if (globalSettings) {
      setDeviceStatuses(prev => 
        prev.map(device => ({
          ...device,
          online: true,
          battery: Math.floor(Math.random() * 100),
          memory: Math.floor(Math.random() * 100),
          signal: ['Strong', 'Medium', 'Weak'][Math.floor(Math.random() * 3)],
          lastSeen: "Just now"
        }))
      );
    }
  }, [globalSettings]);

  const handleConnectDevices = async () => {
    try {
      clearErrors();
      const settings = await connectDevices(connectionData);
      console.log('Connected successfully:', settings);
    } catch (error) {
      console.error('Connection failed:', error);
    }
  };

  const handleUpdateSettings = async () => {
    try {
      clearErrors();
      const settings = {
        ...recorderSettings,
        recordMin: parseInt(recorderSettings.recordTime),
        pauseMin: parseInt(recorderSettings.pauseTime),
        ...connectionData
      };
      const result = await updateSettings(settings);
      console.log('Settings updated:', result);
    } catch (error) {
      console.error('Settings update failed:', error);
    }
  };

  const handleRunTest = async () => {
    try {
      clearErrors();
      const result = await runCommand({
        ...connectionData,
        commandType: 'live3d_forest_view',
        filterValue: '0'
      });
      console.log('Test started:', result);
    } catch (error) {
      console.error('Test start failed:', error);
    }
  };

  const handleStopTest = async () => {
    try {
      clearErrors();
      const result = await stopCommand(connectionData);
      console.log('Test stopped:', result);
    } catch (error) {
      console.error('Test stop failed:', error);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Device Management</h1>
        <p className="text-muted-foreground mt-2">
          Configure, deploy, and manage your mic array network
        </p>
      </div>

      {/* Section 1: Base Camp & Mic Placement */}
      <Card className="card-professional">
        <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
          <MapPin className="w-5 h-5 text-primary" />
          Base Camp & Mic Placement
        </h2>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-4">
            <h3 className="font-medium text-foreground">Set Base Camp Location</h3>
            <div className="space-y-3">
              <div>
                <Label htmlFor="latitude">Latitude</Label>
                <Input 
                  id="latitude"
                  value={baseCamp.lat}
                  onChange={(e) => setBaseCamp(prev => ({ ...prev, lat: e.target.value }))}
                  placeholder="e.g., 34.0522"
                  className="input-professional"
                />
              </div>
              <div>
                <Label htmlFor="longitude">Longitude</Label>
                <Input 
                  id="longitude"
                  value={baseCamp.lng}
                  onChange={(e) => setBaseCamp(prev => ({ ...prev, lng: e.target.value }))}
                  placeholder="e.g., -118.2437"
                  className="input-professional"
                />
              </div>
              <Button variant="outline" className="w-full">
                <MapPin className="w-4 h-4 mr-2" />
                Detect My Location
              </Button>
            </div>
          </div>
          
          <div className="lg:col-span-2">
            <h3 className="font-medium text-foreground mb-4">Interactive Terrain Map</h3>
            <div className="h-64 bg-muted/30 rounded-lg border border-border flex items-center justify-center relative">
              <div className="text-center space-y-2">
                <MapPin className="w-8 h-8 text-primary mx-auto" />
                <p className="text-muted-foreground">Terrain Map</p>
                <p className="text-xs text-muted-foreground">
                  Blue dot: Base Camp | Shaded area: WiFi Range (100m)
                </p>
              </div>
              
              {/* Simulated mic positions */}
              <div className="absolute top-4 left-4 space-y-1">
                {micLocations.map((mic, index) => (
                  <div key={mic.id} className="flex items-center gap-2 text-xs">
                    <div className={`w-2 h-2 rounded-full ${mic.deployed ? 'bg-secondary' : 'bg-muted-foreground'}`} />
                    <span className={mic.deployed ? 'text-secondary' : 'text-muted-foreground'}>
                      {mic.id}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="flex gap-2 mt-4">
              <Button variant="outline" size="sm">Zoom to All Mics</Button>
              <Button variant="outline" size="sm">Zoom to Entire Grid</Button>
              <Button className="button-professional">Confirm Mic Locations</Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Section 2: Device Connection & Status */}
      <Card className="card-professional">
        <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
          <Wifi className="w-5 h-5 text-primary" />
          Device Connection & Status
        </h2>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="font-medium text-foreground">Login to Mic Arrays</h3>
            <div className="space-y-3">
              <div>
                <Label htmlFor="ip-address">Mic-IP Address</Label>
                <Input 
                  id="ip-address"
                  value={connectionData.ipAddress}
                  onChange={(e) => setConnectionData(prev => ({ ...prev, ipAddress: e.target.value }))}
                  placeholder="192.168.1.100"
                  className="input-professional"
                />
              </div>
              <div>
                <Label htmlFor="user-id">User ID</Label>
                <Input 
                  id="user-id"
                  value={connectionData.userId}
                  onChange={(e) => setConnectionData(prev => ({ ...prev, userId: e.target.value }))}
                  placeholder="admin"
                  className="input-professional"
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input 
                  id="password"
                  type="password"
                  value={connectionData.password}
                  onChange={(e) => setConnectionData(prev => ({ ...prev, password: e.target.value }))}
                  placeholder="Enter password"
                  className="input-professional"
                />
              </div>
              <Button 
                className="button-professional w-full"
                onClick={handleConnectDevices}
                disabled={isConnecting || !connectionData.ipAddress || !connectionData.userId || !connectionData.password}
              >
                {isConnecting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4 mr-2" />
                )}
                {isConnecting ? 'Connecting...' : 'Scan & Connect Devices'}
              </Button>
              
              {connectionError && (
                <Alert className="mt-4">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Connection Error: {connectionError}
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </div>
          
          <div className="space-y-4">
            <h3 className="font-medium text-foreground">Device Status Overview</h3>
            <div className="space-y-3">
              {deviceStatuses.map((device) => (
                <div key={device.id} className="p-4 rounded-lg bg-muted/30 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-medium">{device.id}</h4>
                    <Badge className={device.online ? "status-online" : "status-offline"}>
                      {device.online ? <Wifi className="w-3 h-3 mr-1" /> : <WifiOff className="w-3 h-3 mr-1" />}
                      {device.online ? "Online" : "Offline"}
                    </Badge>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="flex items-center gap-2">
                      <Battery className={`w-4 h-4 ${device.battery > 50 ? 'text-secondary' : device.battery > 20 ? 'text-warning' : 'text-destructive'}`} />
                      <span>Battery: {device.battery || 'N/A'}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-primary" />
                      <span>Memory: {device.memory || 'N/A'}%</span>
                    </div>
                    <div className="text-xs text-muted-foreground col-span-2">
                      Signal: {device.signal} • Last seen: {device.lastSeen}
                    </div>
                  </div>
                  
                  <Button variant="outline" size="sm" className="w-full mt-3">
                    <Settings className="w-4 h-4 mr-2" />
                    Edit Device Details
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Section 3: Recorder Settings */}
      <Card className="card-professional">
        <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
          <Settings className="w-5 h-5 text-primary" />
          Recorder Settings
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div>
            <Label htmlFor="project-name">Project Name</Label>
            <Input 
              id="project-name"
              value={recorderSettings.projectName}
              onChange={(e) => setRecorderSettings(prev => ({ ...prev, projectName: e.target.value }))}
              className="input-professional"
            />
          </div>
          <div>
            <Label htmlFor="device-id">Device ID</Label>
            <Input 
              id="device-id"
              value={recorderSettings.deviceId}
              onChange={(e) => setRecorderSettings(prev => ({ ...prev, deviceId: e.target.value }))}
              className="input-professional"
            />
          </div>
          <div>
            <Label htmlFor="record-time">Record Time (Minutes)</Label>
            <Input 
              id="record-time"
              value={recorderSettings.recordTime}
              onChange={(e) => setRecorderSettings(prev => ({ ...prev, recordTime: e.target.value }))}
              className="input-professional"
            />
          </div>
          <div>
            <Label htmlFor="pause-time">Pause Time (Minutes)</Label>
            <Input 
              id="pause-time"
              value={recorderSettings.pauseTime}
              onChange={(e) => setRecorderSettings(prev => ({ ...prev, pauseTime: e.target.value }))}
              className="input-professional"
            />
          </div>
          <div>
            <Label htmlFor="wake-time">Wake Time</Label>
            <Input 
              id="wake-time"
              type="time"
              value={recorderSettings.wakeTime}
              onChange={(e) => setRecorderSettings(prev => ({ ...prev, wakeTime: e.target.value }))}
              className="input-professional"
            />
          </div>
          <div>
            <Label htmlFor="sleep-time">Sleep Time</Label>
            <Input 
              id="sleep-time"
              type="time"
              value={recorderSettings.sleepTime}
              onChange={(e) => setRecorderSettings(prev => ({ ...prev, sleepTime: e.target.value }))}
              className="input-professional"
            />
          </div>
        </div>
        
        <Button 
          className="button-professional mt-6"
          onClick={handleUpdateSettings}
          disabled={isSettingsLoading || !globalSettings}
        >
          {isSettingsLoading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <CheckCircle className="w-4 h-4 mr-2" />
          )}
          {isSettingsLoading ? 'Updating...' : 'Update Settings on Devices'}
        </Button>
        
        {settingsError && (
          <Alert className="mt-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Settings Error: {settingsError}
            </AlertDescription>
          </Alert>
        )}
      </Card>

      {/* Section 4: Test & Deployment */}
      <Card className="card-professional">
        <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
          <Play className="w-5 h-5 text-primary" />
          Test & Deployment
        </h2>
        
        <div className="space-y-6">
          <div>
            <h3 className="font-medium text-foreground mb-4">Enter Actual GPS Locations After Deployment</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {micLocations.map((mic) => (
                <div key={mic.id} className="space-y-2">
                  <Label htmlFor={`${mic.id}-location`}>{mic.id} GPS Location</Label>
                  <Input 
                    id={`${mic.id}-location`}
                    placeholder="Lat, Long"
                    value={`${mic.lat}, ${mic.lng}`}
                    className="input-professional"
                  />
                </div>
              ))}
            </div>
            <Button variant="outline" className="mt-4">
              <MapPin className="w-4 h-4 mr-2" />
              Update Deployed GPS Locations
            </Button>
          </div>
          
          <div>
            <div className="flex items-center gap-4 mb-4">
              <Button 
                className="button-professional"
                onClick={handleRunTest}
                disabled={isCommandRunning || !globalSettings}
              >
                {isCommandRunning ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 mr-2" />
                )}
                {isCommandRunning ? 'Starting...' : 'Run Test-Setup'}
              </Button>
              
              <Button 
                variant="outline"
                onClick={handleStopTest}
                disabled={!isCommandRunning}
              >
                <AlertTriangle className="w-4 h-4 mr-2" />
                Stop Test
              </Button>
              
              <span className="text-sm text-muted-foreground">
                Starts Live Audio Module & Diagnostics
              </span>
            </div>
            
            <div className="bg-muted/30 rounded-lg p-4 font-mono text-sm border border-border">
              <div className="text-accent mb-2">Command Output / Diagnostics Log:</div>
              <div className="space-y-1 text-muted-foreground">
                {commandOutput ? (
                  <div className="text-accent">{commandOutput}</div>
                ) : (
                  <>
                    <div>[14:32:15] Initializing test setup...</div>
                    <div>[14:32:16] Connecting to MA-001... <span className="text-secondary">SUCCESS</span></div>
                    <div>[14:32:17] Connecting to MA-002... <span className="text-secondary">SUCCESS</span></div>
                    <div>[14:32:18] Connecting to MA-003... <span className="text-destructive">FAILED</span></div>
                    <div>[14:32:19] Starting live audio module...</div>
                    <div>[14:32:20] Audio stream active on 2/3 devices</div>
                    <div className="text-accent">[14:32:21] Test setup complete. 2 devices ready for deployment.</div>
                  </>
                )}
              </div>
            </div>
            
            {commandError && (
              <Alert className="mt-4">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Command Error: {commandError}
                </AlertDescription>
              </Alert>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
};

export default DeviceManagement;