import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { 
  MapPin,
  Wifi,
  Signal,
  Battery,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Navigation2,
  Zap
} from "lucide-react";

interface MicArray {
  id: string;
  targetLocation: { lat: number; lng: number };
  actualLocation?: { lat: number; lng: number };
  signalStrength: 'strong' | 'medium' | 'weak' | 'none';
  deployed: boolean;
  battery: number;
  ledStatus: 'green-fast' | 'green-slow' | 'yellow' | 'red' | 'off';
}

interface DeploymentGuidanceProps {
  micArrays: MicArray[];
  onLocationUpdate: (micId: string, location: { lat: number; lng: number }) => void;
}

const DeploymentGuidance = ({ micArrays, onLocationUpdate }: DeploymentGuidanceProps) => {
  const [activeDeployment, setActiveDeployment] = useState<string | null>(null);
  const [isTestingConnectivity, setIsTestingConnectivity] = useState(false);

  const getSignalIcon = (strength: string) => {
    switch (strength) {
      case 'strong': return <Signal className="w-4 h-4 text-secondary" />;
      case 'medium': return <Signal className="w-4 h-4 text-warning" />;
      case 'weak': return <Signal className="w-4 h-4 text-destructive" />;
      default: return <Signal className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getLEDIndicator = (status: string) => {
    const baseClasses = "w-3 h-3 rounded-full border-2";
    switch (status) {
      case 'green-fast':
        return <div className={`${baseClasses} bg-secondary border-secondary animate-pulse`} />;
      case 'green-slow':
        return <div className={`${baseClasses} bg-secondary border-secondary animate-ping`} style={{ animationDuration: '2s' }} />;
      case 'yellow':
        return <div className={`${baseClasses} bg-warning border-warning`} />;
      case 'red':
        return <div className={`${baseClasses} bg-destructive border-destructive animate-pulse`} />;
      default:
        return <div className={`${baseClasses} bg-muted border-muted`} />;
    }
  };

  const calculateDistance = (loc1: { lat: number; lng: number }, loc2: { lat: number; lng: number }) => {
    // Simple distance calculation (in meters, approximate)
    const latDiff = (loc1.lat - loc2.lat) * 111000;
    const lngDiff = (loc1.lng - loc2.lng) * 111000 * Math.cos(loc1.lat * Math.PI / 180);
    return Math.sqrt(latDiff * latDiff + lngDiff * lngDiff);
  };

  const runConnectivityTest = async () => {
    setIsTestingConnectivity(true);
    // Simulate connectivity test
    await new Promise(resolve => setTimeout(resolve, 3000));
    setIsTestingConnectivity(false);
  };

  return (
    <Card className="card-professional">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Navigation2 className="w-5 h-5 text-primary" />
          Deployment Guidance System
        </h3>
        <Button
          onClick={runConnectivityTest}
          disabled={isTestingConnectivity}
          className="button-professional"
        >
          {isTestingConnectivity ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Zap className="w-4 h-4 mr-2" />
          )}
          Test Connectivity
        </Button>
      </div>

      <div className="space-y-4">
        {micArrays.map((mic) => {
          const distance = mic.actualLocation 
            ? calculateDistance(mic.targetLocation, mic.actualLocation)
            : 0;
          
          return (
            <div
              key={mic.id}
              className={`p-4 rounded-lg border-2 transition-all ${
                activeDeployment === mic.id 
                  ? 'border-primary bg-primary/10' 
                  : 'border-border bg-muted/20'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <h4 className="font-medium text-lg">{mic.id}</h4>
                  <Badge variant={mic.deployed ? "default" : "outline"}>
                    {mic.deployed ? "Deployed" : "Ready for Deployment"}
                  </Badge>
                  {getLEDIndicator(mic.ledStatus)}
                </div>
                
                <div className="flex items-center gap-2">
                  {getSignalIcon(mic.signalStrength)}
                  <Battery className={`w-4 h-4 ${
                    mic.battery > 70 ? 'text-secondary' :
                    mic.battery > 30 ? 'text-warning' : 'text-destructive'
                  }`} />
                  <span className="text-sm font-medium">{mic.battery}%</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Target Location</Label>
                  <div className="text-sm text-muted-foreground">
                    Lat: {mic.targetLocation.lat.toFixed(6)}<br/>
                    Lng: {mic.targetLocation.lng.toFixed(6)}
                  </div>
                </div>
                
                {mic.actualLocation && (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Actual Location</Label>
                    <div className="text-sm text-muted-foreground">
                      Lat: {mic.actualLocation.lat.toFixed(6)}<br/>
                      Lng: {mic.actualLocation.lng.toFixed(6)}
                    </div>
                  </div>
                )}
                
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Deployment Status</Label>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      {mic.signalStrength === 'strong' ? (
                        <CheckCircle className="w-4 h-4 text-secondary" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-warning" />
                      )}
                      <span className="text-sm">
                        Signal: {mic.signalStrength}
                      </span>
                    </div>
                    {distance > 0 && (
                      <div className="text-xs text-muted-foreground">
                        Distance from target: {distance.toFixed(1)}m
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* LED Status Guide */}
              <div className="p-3 bg-muted/30 rounded-lg mb-4">
                <div className="text-sm font-medium mb-2">LED Signal Guide:</div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-secondary rounded-full animate-pulse"></div>
                    <span>Green Fast = Strong Signal</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-secondary rounded-full"></div>
                    <span>Green Slow = Good Signal</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-warning rounded-full"></div>
                    <span>Yellow = Weak Signal</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-destructive rounded-full animate-pulse"></div>
                    <span>Red = No Signal</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveDeployment(
                    activeDeployment === mic.id ? null : mic.id
                  )}
                >
                  <MapPin className="w-4 h-4 mr-1" />
                  {activeDeployment === mic.id ? "Stop" : "Start"} Deployment
                </Button>
                
                {mic.deployed && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      // Simulate GPS update
                      const newLat = mic.targetLocation.lat + (Math.random() - 0.5) * 0.0001;
                      const newLng = mic.targetLocation.lng + (Math.random() - 0.5) * 0.0001;
                      onLocationUpdate(mic.id, { lat: newLat, lng: newLng });
                    }}
                  >
                    Update GPS Location
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {isTestingConnectivity && (
        <div className="mt-6 p-4 bg-primary/10 border border-primary/20 rounded-lg">
          <div className="flex items-center gap-3 mb-3">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            <span className="font-medium">Running Connectivity Test...</span>
          </div>
          <div className="space-y-2">
            {micArrays.map((mic) => (
              <div key={mic.id} className="flex items-center justify-between text-sm">
                <span>{mic.id}</span>
                <div className="flex items-center gap-2">
                  <Progress value={mic.battery} className="w-20 h-2" />
                  <span className={`${
                    mic.signalStrength === 'strong' ? 'text-secondary' :
                    mic.signalStrength === 'medium' ? 'text-warning' : 'text-destructive'
                  }`}>
                    {mic.signalStrength}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
};

export default DeploymentGuidance;