import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Settings, 
  Eye, 
  Play, 
  Square,
  Volume2,
  BarChart3,
  MapPin,
  Wifi,
  Battery,
  HardDrive,
  Loader2,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';

interface DeviceActionsProps {
  device: {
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
    online: boolean;
  };
  onAction: (action: 'setup' | 'viewing' | 'viewing+streaming', device: any) => void;
}

const DeviceActions: React.FC<DeviceActionsProps> = ({ device, onAction }) => {
  const [isLoading, setIsLoading] = useState<string | null>(null);

  const handleAction = async (action: 'setup' | 'viewing' | 'viewing+streaming') => {
    setIsLoading(action);
    
    try {
      // Simulate action processing
      await new Promise(resolve => setTimeout(resolve, 1000));
      onAction(action, device);
    } catch (error) {
      console.error(`Error performing ${action}:`, error);
    } finally {
      setIsLoading(null);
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
    <Card className="p-6">
      <div className="space-y-6">
        {/* Device Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full ${
              device.online ? 'bg-green-500' : 'bg-gray-400'
            }`}></div>
            <div>
              <h3 className="text-lg font-semibold">{device.config.device_id}</h3>
              <p className="text-sm text-muted-foreground">{device.ip}</p>
            </div>
            <Badge className="status-online">
              Real Device
            </Badge>
          </div>
          <Badge className={device.online ? "status-online" : "status-offline"}>
            {device.online ? 'Online' : 'Offline'}
          </Badge>
        </div>

        {/* Device Status */}
        <div className="grid grid-cols-3 gap-4">
          <div className="flex items-center gap-2">
            <Battery className="w-4 h-4 text-secondary" />
            <span className="text-sm">Battery: {getBatteryLevel(device.battery)}%</span>
          </div>
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-accent" />
            <span className="text-sm">Signal: {getSignalStrength(device.signal)}</span>
          </div>
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-primary" />
            <span className="text-sm">Memory: {getMemoryUsage(device.memory)}%</span>
          </div>
        </div>

        {/* Project Info */}
        <div className="bg-muted/30 p-4 rounded-lg">
          <h4 className="font-medium mb-2">Project Configuration</h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Project:</span>
              <div className="font-medium">{device.config.project_name}</div>
            </div>
            <div>
              <span className="text-muted-foreground">Record Time:</span>
              <div className="font-medium">{device.config.record} min</div>
            </div>
            <div>
              <span className="text-muted-foreground">Pause Time:</span>
              <div className="font-medium">{device.config.pause} min</div>
            </div>
            <div>
              <span className="text-muted-foreground">Schedule:</span>
              <div className="font-medium">{device.config.wake} - {device.config.sleep}</div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-4">
          <h4 className="font-medium">Available Actions</h4>
          
          {/* Setup Action */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg">
            <div className="flex items-center gap-3">
              <Settings className="w-5 h-5 text-primary" />
              <div>
                <div className="font-medium">Device Setup</div>
                <div className="text-sm text-muted-foreground">
                  Configure recording settings, GPS location, and project parameters
                </div>
              </div>
            </div>
            <Button
              onClick={() => handleAction('setup')}
              disabled={isLoading === 'setup' || !device.online}
              className="button-professional"
            >
              {isLoading === 'setup' ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Settings className="w-4 h-4 mr-2" />
              )}
              Setup
            </Button>
          </div>

          {/* Viewing Action */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg">
            <div className="flex items-center gap-3">
              <Eye className="w-5 h-5 text-accent" />
              <div>
                <div className="font-medium">3D Visualization</div>
                <div className="text-sm text-muted-foreground">
                  View real-time 3D sphere plot with sound source tracking
                </div>
              </div>
            </div>
            <Button
              onClick={() => handleAction('viewing')}
              disabled={isLoading === 'viewing' || !device.online}
              className="button-professional"
            >
              {isLoading === 'viewing' ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Eye className="w-4 h-4 mr-2" />
              )}
              View
            </Button>
          </div>

          {/* Viewing + Streaming Action */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg">
            <div className="flex items-center gap-3">
              <Play className="w-5 h-5 text-green-600" />
              <div>
                <div className="font-medium">Live Monitoring</div>
                <div className="text-sm text-muted-foreground">
                  3D visualization + audio streaming + spectrogram analysis
                </div>
              </div>
            </div>
            <Button
              onClick={() => handleAction('viewing+streaming')}
              disabled={isLoading === 'viewing+streaming' || !device.online}
              className="button-professional bg-green-600 hover:bg-green-700"
            >
              {isLoading === 'viewing+streaming' ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Play className="w-4 h-4 mr-2" />
              )}
              Live Monitor
            </Button>
          </div>
        </div>

        {/* Status Indicators */}
        <div className="space-y-2">
          <h4 className="font-medium">System Status</h4>
          <div className="flex flex-wrap gap-2">
            <Badge className={device.online ? "status-online" : "status-offline"}>
              <Wifi className="w-3 h-3 mr-1" />
              Network
            </Badge>
            <Badge className={getBatteryLevel(device.battery) > 20 ? "status-online" : "status-warning"}>
              <Battery className="w-3 h-3 mr-1" />
              Power
            </Badge>
            <Badge className={getMemoryUsage(device.memory) < 80 ? "status-online" : "status-warning"}>
              <HardDrive className="w-3 h-3 mr-1" />
              Storage
            </Badge>
            <Badge className={getSignalStrength(device.signal) === 'strong' ? "status-online" : 
                              getSignalStrength(device.signal) === 'medium' ? "status-warning" : "status-offline"}>
              <MapPin className="w-3 h-3 mr-1" />
              Signal
            </Badge>
          </div>
        </div>

        {/* Quick Info */}
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Real device detected. All features available for live monitoring.
          </AlertDescription>
        </Alert>
      </div>
    </Card>
  );
};

export default DeviceActions;

