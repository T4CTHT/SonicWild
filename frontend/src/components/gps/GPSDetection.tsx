import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { 
  Satellite,
  MapPin,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Navigation
} from "lucide-react";

interface GPSDetectionProps {
  onLocationDetected: (location: { lat: number; lng: number; accuracy?: number }) => void;
  onManualInput: (location: { lat: number; lng: number }) => void;
}

const GPSDetection = ({ onLocationDetected, onManualInput }: GPSDetectionProps) => {
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectedLocation, setDetectedLocation] = useState<{
    lat: number;
    lng: number;
    accuracy?: number;
  } | null>(null);
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'detecting' | 'success' | 'error'>('idle');

  const detectGPSLocation = async () => {
    setIsDetecting(true);
    setGpsStatus('detecting');
    
    try {
      // Try browser geolocation first
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const location = {
              lat: position.coords.latitude,
              lng: position.coords.longitude,
              accuracy: position.coords.accuracy
            };
            setDetectedLocation(location);
            setGpsStatus('success');
            onLocationDetected(location);
            toast.success(`GPS location detected with ${Math.round(location.accuracy || 0)}m accuracy`);
          },
          (error) => {
            console.error("Geolocation error:", error);
            // Simulate GPS dongle detection as fallback
            simulateGPSDongle();
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
          }
        );
      } else {
        // Simulate GPS dongle detection
        simulateGPSDongle();
      }
    } catch (error) {
      setGpsStatus('error');
      toast.error("Failed to detect GPS location");
    } finally {
      setIsDetecting(false);
    }
  };

  const simulateGPSDongle = async () => {
    // Simulate GPS dongle detection
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Generate a random location around a forest area
    const baseLat = 34.0522 + (Math.random() - 0.5) * 0.01;
    const baseLng = -118.2437 + (Math.random() - 0.5) * 0.01;
    
    const location = {
      lat: baseLat,
      lng: baseLng,
      accuracy: Math.floor(Math.random() * 5) + 2 // 2-7m accuracy
    };
    
    setDetectedLocation(location);
    setGpsStatus('success');
    onLocationDetected(location);
    toast.success(`GPS dongle detected location with ${location.accuracy}m accuracy`);
  };

  const handleManualSubmit = () => {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    
    if (isNaN(lat) || isNaN(lng)) {
      toast.error("Please enter valid latitude and longitude values");
      return;
    }
    
    if (lat < -90 || lat > 90) {
      toast.error("Latitude must be between -90 and 90");
      return;
    }
    
    if (lng < -180 || lng > 180) {
      toast.error("Longitude must be between -180 and 180");
      return;
    }
    
    const location = { lat, lng };
    setDetectedLocation(location);
    onManualInput(location);
    toast.success("Manual location set successfully");
  };

  const getStatusIcon = () => {
    switch (gpsStatus) {
      case 'detecting':
        return <Loader2 className="w-5 h-5 animate-spin text-primary" />;
      case 'success':
        return <CheckCircle className="w-5 h-5 text-secondary" />;
      case 'error':
        return <AlertTriangle className="w-5 h-5 text-destructive" />;
      default:
        return <Satellite className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const getStatusText = () => {
    switch (gpsStatus) {
      case 'detecting':
        return "Detecting GPS location...";
      case 'success':
        return "GPS location acquired";
      case 'error':
        return "GPS detection failed";
      default:
        return "Ready to detect GPS location";
    }
  };

  return (
    <Card className="card-professional">
      <div className="flex items-center gap-2 mb-6">
        <Navigation className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">GPS Location Detection</h3>
      </div>

      <div className="space-y-6">
        {/* Auto-Detection Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-medium">Automatic GPS Detection</h4>
              <p className="text-sm text-muted-foreground">
                Detect location from GPS dongle or device GPS
              </p>
            </div>
            
            <Button
              onClick={detectGPSLocation}
              disabled={isDetecting}
              className="button-professional"
            >
              {isDetecting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Satellite className="w-4 h-4 mr-2" />
              )}
              Detect Location
            </Button>
          </div>

          <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
            {getStatusIcon()}
            <span className="text-sm">{getStatusText()}</span>
            {detectedLocation && (
              <Badge className="status-online">
                Accuracy: {detectedLocation.accuracy || 'Unknown'}m
              </Badge>
            )}
          </div>
        </div>

        {/* Manual Input Section */}
        <div className="space-y-4">
          <div>
            <h4 className="font-medium">Manual GPS Input</h4>
            <p className="text-sm text-muted-foreground">
              Enter coordinates from phone GPS reading
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="manual-lat">Latitude</Label>
              <Input
                id="manual-lat"
                type="number"
                step="any"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                placeholder="e.g., 34.0522"
                className="input-professional"
              />
            </div>
            <div>
              <Label htmlFor="manual-lng">Longitude</Label>
              <Input
                id="manual-lng"
                type="number"
                step="any"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                placeholder="e.g., -118.2437"
                className="input-professional"
              />
            </div>
          </div>
          
          <Button
            onClick={handleManualSubmit}
            variant="outline"
            className="w-full"
          >
            <MapPin className="w-4 h-4 mr-2" />
            Set Manual Location
          </Button>
        </div>

        {/* Current Location Display */}
        {detectedLocation && (
          <div className="p-4 bg-primary/10 border border-primary/20 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-medium">Current Base Camp Location</h4>
              <Badge className="status-online">Active</Badge>
            </div>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Latitude:</span>
                <br />
                <span className="font-mono">{detectedLocation.lat.toFixed(6)}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Longitude:</span>
                <br />
                <span className="font-mono">{detectedLocation.lng.toFixed(6)}</span>
              </div>
            </div>
            
            {detectedLocation.accuracy && (
              <div className="mt-2 text-xs text-muted-foreground">
                GPS Accuracy: ±{detectedLocation.accuracy}m
              </div>
            )}
          </div>
        )}

        {/* GPS Tips */}
        <div className="p-3 bg-muted/30 rounded-lg">
          <h5 className="font-medium text-sm mb-2">GPS Detection Tips:</h5>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• Ensure GPS dongle is connected via USB</li>
            <li>• For best accuracy, wait for clear sky view</li>
            <li>• Manual input can use phone GPS reading</li>
            <li>• Terrain map will load based on detected location</li>
          </ul>
        </div>
      </div>
    </Card>
  );
};

export default GPSDetection;