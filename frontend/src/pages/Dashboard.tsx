import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import StatusCard from "@/components/dashboard/StatusCard";
import QuickActions from "@/components/dashboard/QuickActions";
import DeviceScanner from "@/components/device/DeviceScanner";
import DeviceActions from "@/components/device/DeviceActions";
import MapViewer from "@/components/visualization/MapViewer";
import ArchiveViewer from "@/components/archive/ArchiveViewer";
import { useDeviceManagement } from "@/hooks/useDeviceManagement";
import { useRealTimeData } from "@/hooks/useRealTimeData";
import { useDevice } from "@/contexts/DeviceContext";
import { apiService } from "@/services/api";
import { 
  Activity, 
  Wifi, 
  WifiOff, 
  Battery, 
  HardDrive,
  Clock,
  AlertTriangle,
  Loader2,
  MapPin,
  Eye,
  Play,
  Pause,
  Settings,
  Archive,
  BarChart3
} from "lucide-react";

const Dashboard = () => {
  const { isSettingsLoading } = useDeviceManagement();
  const { isConnected, tracks, pots } = useRealTimeData();
  const { connectedDevice, deviceSettings, isConnected: deviceConnected } = useDevice();
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<any>(null);
  const [currentView, setCurrentView] = useState<'devices' | 'map' | 'archive'>('devices');
  // Removed all project-related state
  const [micLocations, setMicLocations] = useState<Array<{
    id: string;
    lat: number;
    lng: number;
    deployed: boolean;
    signalStrength: 'strong' | 'medium' | 'weak';
    battery: number;
    memory: number;
    online: boolean;
    showRange: boolean;
    device?: any;
  }>>([]);
  const [baseLocation, setBaseLocation] = useState<{ lat: number; lng: number } | null>(null);

  // Initialize default mic locations
  useEffect(() => {
    // Set default mic locations for testing
    const defaultMicLocations = [
      {
        id: 'MA-001',
        lat: 12.950339,
        lng: 77.688126,
        deployed: true,
        signalStrength: 'strong' as const,
        battery: 85,
        memory: 45,
        online: true,
        showRange: true
      },
      {
        id: 'MA-002',
        lat: 12.950500,
        lng: 77.688300,
        deployed: true,
        signalStrength: 'strong' as const,
        battery: 92,
        memory: 38,
        online: true,
        showRange: true
      }
    ];
    setMicLocations(defaultMicLocations);
  }, []);

  // Update activity log when new data arrives
  useEffect(() => {
    if (tracks.length > 0 || pots.length > 0) {
      const newActivity = {
        time: new Date().toLocaleTimeString('en-US', { hour12: false }).slice(0, 5),
        device: 'ZODAS System',
        action: `Sound event detected - ${tracks.length} tracks, ${pots.length} pots`,
        type: 'success'
      };
      setRecentActivity(prev => [newActivity, ...prev.slice(0, 9)]);
    }
  }, [tracks, pots]);

  // Initialize base location and mic locations
  useEffect(() => {
    if (!baseLocation) {
      // Set default location (Bangalore)
      setBaseLocation({ lat: 12.950339, lng: 77.688126 });
      
      // Initialize mic locations
      const defaultMicLocations = [
        {
          id: 'MA-001',
          lat: 12.950339,
          lng: 77.688126,
          deployed: true,
          signalStrength: 'strong' as const,
          battery: 85,
          memory: 45,
          online: true,
          showRange: true
        },
        {
          id: 'MA-002',
          lat: 12.950500,
          lng: 77.688300,
          deployed: true,
          signalStrength: 'strong' as const,
          battery: 92,
          memory: 38,
          online: true,
          showRange: true
        },
        {
          id: 'MA-003',
          lat: 12.950200,
          lng: 77.688500,
          deployed: true,
          signalStrength: 'medium' as const,
          battery: 78,
          memory: 52,
          online: true,
          showRange: true
        }
      ];
      setMicLocations(defaultMicLocations);
    }
  }, [baseLocation]);

  // Handle device selection
  const handleDeviceSelect = (device: any) => {
    setSelectedDevice(device);
    
    // Update mic locations with device info
    setMicLocations(prev => prev.map(mic => {
      if (mic.id === device.config.device_id) {
        return {
          ...mic,
          device: device,
          online: true
        };
      }
      return mic;
    }));
  };

  // Handle device actions
  const handleDeviceAction = (action: 'setup' | 'viewing' | 'viewing+streaming', device: any) => {
    console.log(`Performing ${action} on device:`, device);
    
    switch (action) {
      case 'setup':
        // Navigate to setup page or open setup modal
        window.location.href = '/setup';
        break;
      case 'viewing':
        // Open 3D visualization
        window.location.href = '/live';
        break;
      case 'viewing+streaming':
        // Open live monitoring with streaming
        window.location.href = '/live';
        break;
    }
  };

  // Handle mic selection in map view
  const handleMicSelect = (mic: any) => {
    setSelectedDevice(mic.device);
  };

  // Handle mic actions in map view
  const handleMicAction = (action: 'setup' | 'viewing' | 'viewing+streaming', mic: any) => {
    handleDeviceAction(action, mic.device || mic);
  };

  // Handle archive playback
  const handleArchivePlayback = (file: any) => {
    console.log('Playing archive file:', file);
    // Implement archive playback logic
  };

  // Handle archive data view
  const handleArchiveDataView = (file: any) => {
    console.log('Viewing archive data:', file);
    // Implement archive data view logic
  };

  // Direct device connection
  const handleConnectDevices = () => {
    console.log('Connecting to devices...');
    window.location.href = '/device-connection';
  };

  // Load all devices from localStorage (both discovered and connected)
  const getAllDevices = () => {
    const discoveredDevices = JSON.parse(localStorage.getItem('discoveredDevices') || '[]');
    const connectedDevices = JSON.parse(localStorage.getItem('deviceConnectionState') || '{"connectedDevices": []}').connectedDevices || [];
    
    // Merge discovered and connected devices
    const allDevices = [...discoveredDevices];
    
    // Update status for connected devices
    connectedDevices.forEach((connected: any) => {
      const index = allDevices.findIndex(d => d.ip === connected.ip);
      if (index !== -1) {
        allDevices[index] = { ...allDevices[index], ...connected, status: 'connected' };
      } else {
        allDevices.push({ ...connected, status: 'connected' });
      }
    });
    
    return allDevices;
  };

  const [allDevices, setAllDevices] = useState<any[]>(getAllDevices());

  // Update devices when localStorage changes
  useEffect(() => {
    const interval = setInterval(() => {
      setAllDevices(getAllDevices());
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  // Load device statuses from all devices
  const deviceStatuses = allDevices.map((device: any) => ({
    id: device.config?.device_id || device.id || 'Unknown',
    name: device.config?.device_id || device.id || 'Unknown',
    ip: device.ip || 'N/A',
    online: device.status === 'connected',
    battery: device.battery || 0,
    memory: device.memory || 0,
    signal: device.signal || 'N/A',
    lastSeen: device.status === 'connected' ? "Just now" : "Never",
    recordMin: parseInt(device.config?.record || '0'),
    pauseMin: parseInt(device.config?.pause || '0'),
    wakeTime: device.config?.wake || 'N/A',
    sleepTime: device.config?.sleep || 'N/A'
  }));

  // Load device statuses from mic locations
  // const deviceStatuses = micLocations.map((mic: any) => ({
  //   id: mic.id || 'Unknown',
  //   name: mic.id || 'Unknown',
  //   ip: 'N/A',
  //   online: mic.online || false,
  //   battery: mic.battery || 0,
  //   memory: mic.memory || 0,
  //   signal: mic.signalStrength || 'N/A',
  //   lastSeen: mic.online ? "Just now" : "Never",
  //   recordMin: 0,
  //   pauseMin: 0,
  //   wakeTime: 'N/A',
  //   sleepTime: 'N/A'
  // }));

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
          Welcome to ZODAS
        </h1>
        <p className="text-muted-foreground max-w-xl mx-auto">
          Wilderness sound intelligence platform for acoustic monitoring and analysis.
        </p>
      </div>

      {/* Device Connection */}
      <Card className="p-6">
        <div className="text-center space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Device Connection</h2>
            <p className="text-sm text-muted-foreground">
              Connect to ZODAS devices to start monitoring
            </p>
          </div>
          <Button
            onClick={handleConnectDevices}
            className="bg-primary hover:bg-primary/90"
            size="lg"
          >
            <Wifi className="w-4 h-4 mr-2" />
            Connect Devices
          </Button>
        </div>
      </Card>


      {/* Main Interface Tabs */}
      <Tabs value={currentView} onValueChange={(value) => setCurrentView(value as any)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="devices" className="flex items-center gap-2">
            <Wifi className="w-4 h-4" />
            Devices
          </TabsTrigger>
          <TabsTrigger value="map" className="flex items-center gap-2">
            <MapPin className="w-4 h-4" />
            Map View
          </TabsTrigger>
          <TabsTrigger value="archive" className="flex items-center gap-2">
            <Archive className="w-4 h-4" />
            Archive
          </TabsTrigger>
        </TabsList>

        {/* Devices Tab */}
        <TabsContent value="devices" className="space-y-6">
      {/* Device Scanner */}
      <section>
        <h2 className="text-lg font-semibold mb-3 text-foreground">Device Discovery</h2>
        <DeviceScanner 
              onDeviceSelect={handleDeviceSelect}
          onConnect={(ip, userId, password) => {
            console.log('Connecting to:', ip, userId, password);
          }}
        />
      </section>

          {/* Selected Device Actions */}
          {selectedDevice && (
            <section>
              <h2 className="text-lg font-semibold mb-3 text-foreground">Device Actions</h2>
              <DeviceActions
                device={selectedDevice}
                onAction={handleDeviceAction}
              />
            </section>
          )}

      {/* Quick Actions */}
      <section>
        <h2 className="text-lg font-semibold mb-3 text-foreground">Quick Actions</h2>
        <QuickActions />
      </section>
        </TabsContent>

        {/* Map View Tab */}
        <TabsContent value="map">
          {baseLocation ? (
            <MapViewer
              baseLocation={baseLocation}
              micLocations={micLocations}
              projectSettings={{
                coverageRadius: 100,
                micRange: 50
              }}
              onMicSelect={handleMicSelect}
              onMicAction={handleMicAction}
            />
          ) : (
            <Card className="p-8 text-center">
              <MapPin className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No Base Location Set</h3>
              <p className="text-muted-foreground mb-4">
                Please set up your base camp location first.
              </p>
              <Button onClick={() => window.location.href = '/setup'}>
                Go to Setup
              </Button>
            </Card>
          )}
        </TabsContent>

        {/* Archive Tab */}
        <TabsContent value="archive">
          <ArchiveViewer
            onPlayback={handleArchivePlayback}
            onViewData={handleArchiveDataView}
          />
        </TabsContent>
      </Tabs>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* System Status */}
        <StatusCard title="System Status Overview">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Last Connected Device:</span>
              <div className="flex items-center gap-2">
                <Badge className={isConnected ? "status-online" : "status-offline"}>
                  {isConnected ? <Wifi className="w-3 h-3 mr-1" /> : <WifiOff className="w-3 h-3 mr-1" />}
                  ZODAS System {isConnected ? 'Online' : 'Offline'}
                </Badge>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Active Live Streams:</span>
              <Badge variant="secondary">{isConnected ? '1' : '0'}</Badge>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Real-time Data:</span>
              <Badge variant="outline">{tracks.length} tracks, {pots.length} pots</Badge>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">System Health:</span>
              <Badge className={isConnected ? "status-online" : "status-offline"}>
                <Activity className="w-3 h-3 mr-1" />
                {isConnected ? 'All systems nominal' : 'System offline'}
              </Badge>
            </div>
          </div>
        </StatusCard>

        {/* Device Status */}
        <StatusCard title="Device Status">
          <div className="space-y-4">
            {deviceStatuses.length > 0 ? (
              deviceStatuses.map((device) => (
              <div key={device.id} className="p-4 rounded-lg bg-muted/30 border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h4 className="font-medium text-foreground">{device.name}</h4>
                      <p className="text-xs text-muted-foreground">ID: {device.id} • IP: {device.ip}</p>
                    </div>
                  <Badge className={device.online ? "status-online" : "status-offline"}>
                    {device.online ? <Wifi className="w-3 h-3 mr-1" /> : <WifiOff className="w-3 h-3 mr-1" />}
                    {device.online ? 'Online' : 'Offline'}
                  </Badge>
                </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm mb-3">
                    <div className="flex items-center gap-2">
                      <Battery className="w-4 h-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Battery:</span>
                      <span className="font-medium">{device.battery}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Memory:</span>
                      <span className="font-medium">{device.memory}%</span>
                    </div>
                  <div className="flex items-center gap-2">
                      <Wifi className="w-4 h-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Signal:</span>
                      <span className="font-medium">{device.signal}</span>
                  </div>
                  <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Last Seen:</span>
                      <span className="font-medium">{device.lastSeen}</span>
                    </div>
                  </div>

                  {/* Device Configuration */}
                  <div className="pt-2 border-t border-border">
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div className="flex items-center gap-2">
                        <Settings className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Record:</span>
                        <span className="font-medium">{device.recordMin}min</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Pause className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Pause:</span>
                        <span className="font-medium">{device.pauseMin}min</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Wake:</span>
                        <span className="font-medium">{device.wakeTime}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Sleep:</span>
                        <span className="font-medium">{device.sleepTime}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <Wifi className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No Devices Connected</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Connect to ZODAS devices to see their status
                </p>
                <Button onClick={handleConnectDevices}>
                  Connect Devices
                </Button>
              </div>
            )}
          </div>
        </StatusCard>

        {/* Connected Device Information */}
        {deviceConnected && connectedDevice && deviceSettings && (
          <StatusCard title="Connected Device Details">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Device IP:</span>
                <Badge variant="outline">{connectedDevice.ip}</Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Device ID:</span>
                <Badge variant="secondary">{deviceSettings.deviceId}</Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Project Name:</span>
                <span className="font-medium">{deviceSettings.projectName}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Record Time:</span>
                <span className="text-sm">{deviceSettings.recordMin} minutes</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Pause Time:</span>
                <span className="text-sm">{deviceSettings.pauseMin} minutes</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Wake Time:</span>
                <span className="text-sm">{deviceSettings.wakeTime}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Sleep Time:</span>
                <span className="text-sm">{deviceSettings.sleepTime}</span>
              </div>
              
              {deviceSettings.PortForSession && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Assigned Port:</span>
                  <Badge variant="outline">{deviceSettings.PortForSession}</Badge>
                </div>
              )}
            </div>
          </StatusCard>
        )}
      </div>

      {/* Recent Activity */}
      <StatusCard title="Recent Activity Log">
        <div className="space-y-3">
          {recentActivity.length > 0 ? (
            recentActivity.map((log, index) => (
              <div key={index} className="flex items-center gap-4 p-3 rounded-lg bg-muted/20">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  {log.time}
                </div>
                <Badge variant="outline">{log.device}</Badge>
                <span className="text-sm text-foreground flex-1">{log.action}</span>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No recent activity</p>
              <p className="text-sm">Connect to a device to see activity logs</p>
            </div>
          )}
        </div>
      </StatusCard>
    </div>
  );
};

export default Dashboard;