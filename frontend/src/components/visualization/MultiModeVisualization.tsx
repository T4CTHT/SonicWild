import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import SoundHemisphere from "../three/SoundHemisphere";
import TerrainMap from "../terrain/TerrainMap";
import IntegratedSphereVisualizer from "./IntegratedSphereVisualizer";
import { 
  Radio,
  Map,
  Circle,
  Target,
  Layers
} from "lucide-react";

interface VisualizationModeProps {
  activeMics: string[];
  onModeChange?: (mode: '1-mic' | '2-mic' | '3-mic') => void;
  sensitivity?: number;
  zRotation?: number;
  xRotation?: number;
  zoom?: number;
}

const MultiModeVisualization = ({
  activeMics,
  onModeChange,
  sensitivity = 50,
  zRotation = 0,
  xRotation = 45,
  zoom = 1
}: VisualizationModeProps) => {
  const [selectedMode, setSelectedMode] = useState<'1-mic' | '2-mic' | '3-mic' | 'auto'>('auto');
  
  // Determine actual mode based on active mics
  const actualMode = selectedMode === 'auto' 
    ? activeMics.length >= 3 ? '3-mic' 
      : activeMics.length === 2 ? '2-mic' 
      : '1-mic'
    : selectedMode;

  // Mock data for different modes
  const baseCamp = { lat: 34.0522, lng: -118.2437 };
  const micLocations = [
    { id: 'MA-001', position: { lat: 34.0523, lng: -118.2438 }, deployed: true, signalStrength: 'strong' as const },
    { id: 'MA-002', position: { lat: 34.0521, lng: -118.2436 }, deployed: true, signalStrength: 'medium' as const },
    { id: 'MA-003', position: { lat: 34.0524, lng: -118.2439 }, deployed: activeMics.length >= 3, signalStrength: 'weak' as const }
  ];

  const handleModeChange = (mode: '1-mic' | '2-mic' | '3-mic' | 'auto') => {
    setSelectedMode(mode);
    if (mode !== 'auto' && onModeChange) {
      onModeChange(mode);
    }
  };

  const renderVisualization = () => {
    switch (actualMode) {
      case '3-mic':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold">3D Triangulation with Google Maps</h4>
              <Badge className="status-online">3-Mic Mode: Full 3D Localization</Badge>
            </div>
            <IntegratedSphereVisualizer
              width={800}
              height={600}
              onDataUpdate={(data) => {
                console.log('Data updated:', data);
              }}
            />
            <div className="p-3 bg-accent/10 rounded-lg border border-accent/20">
              <div className="text-sm text-accent">
                <strong>3D Event:</strong> Real-time sound localization with Google Maps ground plane integration
              </div>
            </div>
          </div>
        );
        
      case '2-mic':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold">2D Localization with Sphere Visualization</h4>
              <Badge className="status-warning">2-Mic Mode: 2D Localization Only</Badge>
            </div>
            
            <IntegratedSphereVisualizer
              width={800}
              height={500}
              onDataUpdate={(data) => {
                console.log('Data updated:', data);
              }}
            />
            
            <div className="p-3 bg-warning/10 rounded-lg border border-warning/20">
              <div className="text-sm text-warning">
                <strong>2D Event:</strong> Sound localization with limited elevation data
              </div>
            </div>
          </div>
        );
        
      default: // 1-mic
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold">Hemispherical DOA Analysis</h4>
              <Badge variant="outline">1-Mic Mode: Direction Only</Badge>
            </div>
            <div className="flex justify-center">
              <SoundHemisphere 
                width={600}
                height={400}
                sensitivity={sensitivity / 100}
                zRotation={zRotation}
                xRotation={xRotation}
                zoom={zoom}
              />
            </div>
            <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
              <div className="text-sm text-primary">
                <strong>DOA Event:</strong> Bird Chirp @ 45° Azimuth, 30° Elevation (distance unknown)
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <Card className="card-professional">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-primary" />
          <h3 className="text-lg font-semibold">Multi-Mode Sound Localization</h3>
        </div>
        
        <div className="flex items-center gap-2">
          <Badge variant="outline">
            {activeMics.length} Active Mic{activeMics.length !== 1 ? 's' : ''}
          </Badge>
          
          <div className="flex gap-1">
            <Button
              variant={selectedMode === 'auto' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleModeChange('auto')}
            >
              Auto
            </Button>
            <Button
              variant={selectedMode === '1-mic' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleModeChange('1-mic')}
            >
              <Circle className="w-3 h-3 mr-1" />
              1-Mic
            </Button>
            <Button
              variant={selectedMode === '2-mic' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleModeChange('2-mic')}
              disabled={activeMics.length < 2}
            >
              <Radio className="w-3 h-3 mr-1" />
              2-Mic
            </Button>
            <Button
              variant={selectedMode === '3-mic' ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleModeChange('3-mic')}
              disabled={activeMics.length < 3}
            >
              <Map className="w-3 h-3 mr-1" />
              3-Mic
            </Button>
          </div>
        </div>
      </div>

      {renderVisualization()}

      {/* Mode Information */}
      <div className="mt-6 p-4 bg-muted/30 rounded-lg">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="space-y-1">
            <div className="font-medium flex items-center gap-2">
              <Circle className="w-4 h-4" />
              1-Mic Mode
            </div>
            <p className="text-muted-foreground">
              Direction of arrival (DOA) only. Shows azimuth and elevation but no distance.
            </p>
          </div>
          
          <div className="space-y-1">
            <div className="font-medium flex items-center gap-2">
              <Radio className="w-4 h-4" />
              2-Mic Mode
            </div>
            <p className="text-muted-foreground">
              2D localization on horizontal plane. Shows bearing but no elevation or precise distance.
            </p>
          </div>
          
          <div className="space-y-1">
            <div className="font-medium flex items-center gap-2">
              <Map className="w-4 h-4" />
              3-Mic Mode
            </div>
            <p className="text-muted-foreground">
              Full 3D triangulation. Shows precise location with azimuth, elevation, and distance.
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default MultiModeVisualization;