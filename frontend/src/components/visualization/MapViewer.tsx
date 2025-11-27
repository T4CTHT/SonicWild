import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import SimpleGoogleMaps from '@/components/terrain/SimpleGoogleMaps';
import DeviceActions from '@/components/device/DeviceActions';
import { 
  MapPin, 
  Radio, 
  CheckCircle, 
  AlertTriangle,
  Eye,
  Play,
  Settings,
  Wifi,
  Battery,
  HardDrive,
  Navigation
} from 'lucide-react';

interface MicLocation {
  id: string;
  lat: number;
  lng: number;
  deployed: boolean;
  signalStrength: 'strong' | 'medium' | 'weak';
  battery: number;
  memory: number;
  online: boolean;
  showRange: boolean;
  device?: {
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
    isRealDevice?: boolean;
  };
}

interface MapViewerProps {
  baseLocation: { lat: number; lng: number };
  micLocations: MicLocation[];
  projectSettings?: {
    coverageRadius?: number;
    micRange?: number;
  };
  onMicSelect: (mic: MicLocation) => void;
  onMicAction: (action: 'setup' | 'viewing' | 'viewing+streaming', mic: MicLocation) => void;
}

const MapViewer: React.FC<MapViewerProps> = ({ 
  baseLocation, 
  micLocations, 
  projectSettings,
  onMicSelect, 
  onMicAction 
}) => {
  const [selectedMic, setSelectedMic] = useState<MicLocation | null>(null);
  const [showCoverageZone, setShowCoverageZone] = useState(true);
  const [showMicRanges, setShowMicRanges] = useState(true);
  const [coverageRadius, setCoverageRadius] = useState(projectSettings?.coverageRadius || 100); // meters
  const [micRange, setMicRange] = useState(projectSettings?.micRange || 50); // meters

  const handleMicClick = (mic: MicLocation) => {
    setSelectedMic(mic);
    onMicSelect(mic);
  };

  const handleMicAction = (action: 'setup' | 'viewing' | 'viewing+streaming', mic: MicLocation) => {
    onMicAction(action, mic);
  };

  const getSignalColor = (strength: 'strong' | 'medium' | 'weak') => {
    switch (strength) {
      case 'strong': return 'text-green-500';
      case 'medium': return 'text-yellow-500';
      case 'weak': return 'text-red-500';
      default: return 'text-gray-500';
    }
  };

  const getStatusIcon = (online: boolean) => {
    return online ? (
      <CheckCircle className="w-4 h-4 text-green-500" />
    ) : (
      <AlertTriangle className="w-4 h-4 text-red-500" />
    );
  };

  return (
    <div className="space-y-6">
      {/* Map Controls */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Live Monitoring Map</h2>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCoverageZone(!showCoverageZone)}
            >
              <Wifi className="w-4 h-4 mr-2" />
              {showCoverageZone ? 'Hide' : 'Show'} Coverage
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowMicRanges(!showMicRanges)}
            >
              <Radio className="w-4 h-4 mr-2" />
              {showMicRanges ? 'Hide' : 'Show'} Mic Ranges
            </Button>
          </div>
        </div>

        {/* Coverage Settings */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="text-sm font-medium">Wi-Fi Coverage (m)</label>
            <input
              type="range"
              min="50"
              max="200"
              value={coverageRadius}
              onChange={(e) => setCoverageRadius(parseInt(e.target.value))}
              className="w-full"
            />
            <div className="text-xs text-muted-foreground">{coverageRadius}m radius</div>
          </div>
          <div>
            <label className="text-sm font-medium">Mic Range (m)</label>
            <input
              type="range"
              min="20"
              max="100"
              value={micRange}
              onChange={(e) => setMicRange(parseInt(e.target.value))}
              className="w-full"
            />
            <div className="text-xs text-muted-foreground">{micRange}m range</div>
          </div>
        </div>

        {/* Map */}
        <div className="h-96 rounded-lg overflow-hidden">
          <SimpleGoogleMaps
            center={baseLocation}
            micLocations={micLocations.map(mic => ({
              id: mic.id,
              position: { lat: mic.lat, lng: mic.lng },
              deployed: mic.deployed,
              signalStrength: mic.signalStrength,
              showRange: mic.showRange
            }))}
            onMicPositionChange={(micId, position) => {
              // Handle mic position changes if needed
            }}
            onMicSelect={handleMicClick}
            selectedMic={selectedMic?.id}
            showCoverageZone={showCoverageZone}
            coverageRadius={coverageRadius}
            showMicRanges={showMicRanges}
            micRange={micRange}
          />
        </div>
      </Card>

      {/* Mic Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {micLocations.map((mic) => (
          <Card 
            key={mic.id} 
            className={`p-4 cursor-pointer transition-all ${
              selectedMic?.id === mic.id 
                ? 'border-primary bg-primary/10' 
                : 'border-border hover:border-primary/50'
            }`}
            onClick={() => handleMicClick(mic)}
          >
            <div className="space-y-3">
              {/* Mic Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {getStatusIcon(mic.online)}
                  <span className="font-medium">{mic.id}</span>
                </div>
                <Badge className={mic.online ? "status-online" : "status-offline"}>
                  {mic.online ? 'Online' : 'Offline'}
                </Badge>
              </div>

              {/* Location */}
              <div className="flex items-center gap-2 text-sm">
                <MapPin className="w-4 h-4 text-muted-foreground" />
                <span>
                  {mic.lat.toFixed(6)}, {mic.lng.toFixed(6)}
                </span>
              </div>

              {/* Status Indicators */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="flex items-center gap-1">
                  <Battery className="w-3 h-3" />
                  <span>{mic.battery}%</span>
                </div>
                <div className="flex items-center gap-1">
                  <Wifi className={`w-3 h-3 ${getSignalColor(mic.signalStrength)}`} />
                  <span className={getSignalColor(mic.signalStrength)}>
                    {mic.signalStrength}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <HardDrive className="w-3 h-3" />
                  <span>{mic.memory}%</span>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMicAction('setup', mic);
                  }}
                  disabled={!mic.online}
                  className="flex-1"
                >
                  <Settings className="w-3 h-3 mr-1" />
                  Setup
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMicAction('viewing', mic);
                  }}
                  disabled={!mic.online}
                  className="flex-1"
                >
                  <Eye className="w-3 h-3 mr-1" />
                  View
                </Button>
                <Button
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMicAction('viewing+streaming', mic);
                  }}
                  disabled={!mic.online}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  <Play className="w-3 h-3 mr-1" />
                  Live
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Selected Mic Details */}
      {selectedMic && (
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Selected: {selectedMic.id}</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedMic(null)}
            >
              Close
            </Button>
          </div>
          
          {selectedMic.device ? (
            <DeviceActions
              device={selectedMic.device}
              onAction={(action, device) => handleMicAction(action, selectedMic)}
            />
          ) : (
            <div className="space-y-4">
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Device not connected. Click "Setup" to configure this microphone.
                </AlertDescription>
              </Alert>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium mb-2">Location Details</h4>
                  <div className="space-y-1 text-sm">
                    <div>Latitude: {selectedMic.lat.toFixed(6)}</div>
                    <div>Longitude: {selectedMic.lng.toFixed(6)}</div>
                    <div>Status: {selectedMic.deployed ? 'Deployed' : 'Not Deployed'}</div>
                  </div>
                </div>
                <div>
                  <h4 className="font-medium mb-2">System Status</h4>
                  <div className="space-y-1 text-sm">
                    <div>Signal: {selectedMic.signalStrength}</div>
                    <div>Battery: {selectedMic.battery}%</div>
                    <div>Memory: {selectedMic.memory}%</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* System Overview */}
      <Card className="p-4">
        <h3 className="font-semibold mb-3">System Overview</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {micLocations.filter(mic => mic.online).length}
            </div>
            <div className="text-muted-foreground">Online Mics</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {micLocations.filter(mic => mic.deployed).length}
            </div>
            <div className="text-muted-foreground">Deployed</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-yellow-600">
              {micLocations.filter(mic => mic.signalStrength === 'strong').length}
            </div>
            <div className="text-muted-foreground">Strong Signal</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">
              {Math.round(micLocations.reduce((acc, mic) => acc + mic.battery, 0) / micLocations.length)}%
            </div>
            <div className="text-muted-foreground">Avg Battery</div>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default MapViewer;

