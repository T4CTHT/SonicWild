import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import SoundHemisphere from "@/components/three/SoundHemisphere";
import { useDeviceManagement } from "@/hooks/useDeviceManagement";
import { useRealTimeData } from "@/hooks/useRealTimeData";
import { 
  Play, 
  Pause, 
  Square,
  Volume2, 
  ChevronLeft,
  ChevronRight,
  Archive,
  FileAudio,
  Loader2
} from "lucide-react";

const ArchiveViewer = () => {
  const { globalSettings } = useDeviceManagement();
  const { tracks, pots, isConnected } = useRealTimeData();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(15);
  const [totalTime] = useState(300); // 5 minutes
  const [selectedProject, setSelectedProject] = useState(globalSettings?.projectName || "No Project");
  const [selectedDevice, setSelectedDevice] = useState(globalSettings?.deviceId || "No Device");
  const [selectedFile, setSelectedFile] = useState("");
  const [sensitivity, setSensitivity] = useState([50]);
  const [lowerFreq, setLowerFreq] = useState([20]);
  const [upperFreq, setUpperFreq] = useState([20000]);
  const [zRotation, setZRotation] = useState([0]);
  const [xRotation, setXRotation] = useState([45]);
  const [zoom, setZoom] = useState([1]);
  const [showControls, setShowControls] = useState(true);
  const [showCharts, setShowCharts] = useState(true);
  const [plotPotentials, setPlotPotentials] = useState(true);
  const [plotAllSources, setPlotAllSources] = useState(false);
  const [archivedTracks, setArchivedTracks] = useState<any[]>([]);
  const [archivedPots, setArchivedPots] = useState<any[]>([]);

  // Update project and device when global settings change
  useEffect(() => {
    if (globalSettings) {
      setSelectedProject(globalSettings.projectName);
      setSelectedDevice(globalSettings.deviceId);
    }
  }, [globalSettings]);

  // Simulate archived data loading (in real app, this would come from backend)
  useEffect(() => {
    if (selectedFile) {
      // Simulate loading archived data
      setArchivedTracks(tracks.slice(0, 5)); // Use some current tracks as archived
      setArchivedPots(pots.slice(0, 10)); // Use some current pots as archived
    }
  }, [selectedFile, tracks, pots]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const recordedFiles = [
    "2023-10-27_14-30_Forest.wav",
    "2023-10-27_13-15_Forest.wav", 
    "2023-10-27_12-00_Forest.wav",
    "2023-10-26_16-45_Forest.wav"
  ];

  const projects = globalSettings?.projectName ? [globalSettings.projectName] : ["No Project"];
  const devices = globalSettings?.deviceId ? [globalSettings.deviceId] : ["No Device"];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Archive Viewer</h1>
          <p className="text-muted-foreground mt-2">
            Load and analyze previously recorded audio data
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="flex items-center gap-2">
            <Archive className="w-4 h-4" />
            Archive Mode
          </Badge>
          <Badge variant="secondary">
            {archivedTracks.length} Tracks, {archivedPots.length} Pots
          </Badge>
        </div>
      </div>

      {/* Recording Selection */}
      <Card className="card-professional">
        <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
          <FileAudio className="w-5 h-5 text-primary" />
          Recording Selection
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <Label htmlFor="project-select">Select Project</Label>
            <Select value={selectedProject} onValueChange={setSelectedProject}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {projects.map(project => (
                  <SelectItem key={project} value={project}>{project}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div>
            <Label htmlFor="device-select">Select Device ID</Label>
            <Select value={selectedDevice} onValueChange={setSelectedDevice}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {devices.map(device => (
                  <SelectItem key={device} value={device}>{device}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div>
            <Label htmlFor="file-select">Select Recording File</Label>
            <Select value={selectedFile} onValueChange={setSelectedFile}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {recordedFiles.map(file => (
                  <SelectItem key={file} value={file}>{file}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-end">
            <Button className="button-professional w-full">
              Load Recording
            </Button>
          </div>
        </div>
        
        <div className="mt-4 p-3 bg-muted/30 rounded-lg border border-border">
          <p className="text-sm text-muted-foreground">
            <strong>Currently Loaded:</strong> {selectedFile} from {selectedProject} - {selectedDevice}
          </p>
        </div>
      </Card>

      {/* Playback Controls */}
      <Card className="card-professional">
        <h2 className="text-xl font-semibold mb-6">Playback Controls</h2>
        
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Button 
              onClick={() => setIsPlaying(!isPlaying)}
              className={isPlaying ? "bg-destructive hover:bg-destructive/90" : "button-professional"}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </Button>
            
            <Button variant="outline">
              <Square className="w-4 h-4" />
            </Button>
            
            <div className="flex-1">
              <Slider
                value={[currentTime]}
                onValueChange={(value) => setCurrentTime(value[0])}
                max={totalTime}
                step={1}
                className="w-full"
              />
            </div>
            
            <div className="text-sm text-muted-foreground min-w-fit">
              {formatTime(currentTime)} / {formatTime(totalTime)}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-12 gap-6">
        {/* Left Sidebar - Charts */}
        {showCharts && (
          <div className="col-span-3 space-y-6">
            <Card className="card-professional">
              <h3 className="text-lg font-semibold mb-4">Azimuth Chart</h3>
              <div className="h-48 bg-muted/30 rounded-lg flex items-center justify-center border border-border">
                <span className="text-muted-foreground">Time vs. Azimuth</span>
              </div>
            </Card>

            <Card className="card-professional">
              <h3 className="text-lg font-semibold mb-4">Elevation Chart</h3>
              <div className="h-48 bg-muted/30 rounded-lg flex items-center justify-center border border-border">
                <span className="text-muted-foreground">Time vs. Elevation</span>
              </div>
            </Card>
          </div>
        )}

        {/* Main Content - Visualization */}
        <div className={`${showCharts && showControls ? 'col-span-6' : showCharts || showControls ? 'col-span-9' : 'col-span-12'} space-y-6`}>
          <Card className="card-professional">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Sound Localization Playback</h3>
              <div className="text-sm text-muted-foreground">
                Recording: {selectedDevice} | {formatTime(currentTime)}
              </div>
            </div>
            
            <div className="flex justify-center">
              <SoundHemisphere 
                width={600}
                height={400}
                sensitivity={sensitivity[0] / 100}
                zRotation={zRotation[0]}
                xRotation={xRotation[0]}
                zoom={zoom[0]}
                tracks={archivedTracks}
                pots={archivedPots}
              />
            </div>
            
            {archivedTracks.length > 0 && (
              <div className="mt-4 p-3 bg-accent/10 rounded-lg border border-accent/20">
                <div className="text-sm text-accent">
                  <strong>Archived Event:</strong> {archivedTracks.length} Track{archivedTracks.length > 1 ? 's' : ''} • {archivedPots.length} Pot{archivedPots.length > 1 ? 's' : ''}
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Right Sidebar - Controls */}
        {showControls && (
          <div className="col-span-3 space-y-6">
            <Card className="card-professional">
              <h3 className="text-lg font-semibold mb-4">UI Controls</h3>
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="plot-potentials-archive" 
                    checked={plotPotentials}
                    onCheckedChange={(checked) => setPlotPotentials(checked === true)}
                  />
                  <Label htmlFor="plot-potentials-archive" className="text-sm">Plot Potentials</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="plot-all-sources-archive" 
                    checked={plotAllSources}
                    onCheckedChange={(checked) => setPlotAllSources(checked === true)}
                  />
                  <Label htmlFor="plot-all-sources-archive" className="text-sm">Plot All Sources</Label>
                </div>
              </div>
            </Card>

            <Card className="card-professional">
              <h3 className="text-lg font-semibold mb-4">Mic Sensitivity</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4" />
                  <Slider
                    value={sensitivity}
                    onValueChange={setSensitivity}
                    max={100}
                    step={1}
                    className="flex-1"
                  />
                </div>
                <div className="text-xs text-muted-foreground">
                  {sensitivity[0] < 30 ? 'Quiet' : sensitivity[0] > 70 ? 'Loud' : 'Normal'}
                </div>
                <p className="text-xs text-muted-foreground">
                  Only sounds louder than this will be plotted
                </p>
              </div>
            </Card>

            <Card className="card-professional">
              <h3 className="text-lg font-semibold mb-4">Band Pass Filter</h3>
              <div className="space-y-4">
                <div>
                  <Label className="text-sm">Lower Frequency (Hz)</Label>
                  <Slider
                    value={lowerFreq}
                    onValueChange={setLowerFreq}
                    min={20}
                    max={20000}
                    step={100}
                    className="mt-2"
                  />
                  <div className="text-xs text-muted-foreground mt-1">{lowerFreq[0]} Hz</div>
                </div>
                <div>
                  <Label className="text-sm">Upper Frequency (Hz)</Label>
                  <Slider
                    value={upperFreq}
                    onValueChange={setUpperFreq}
                    min={20}
                    max={20000}
                    step={100}
                    className="mt-2"
                  />
                  <div className="text-xs text-muted-foreground mt-1">{upperFreq[0]} Hz</div>
                </div>
              </div>
            </Card>

            <Card className="card-professional">
              <h3 className="text-lg font-semibold mb-4">Viewer Orientation</h3>
              <div className="space-y-4">
                <div>
                  <Label className="text-sm">Z-Rotation (°)</Label>
                  <Slider
                    value={zRotation}
                    onValueChange={setZRotation}
                    min={0}
                    max={360}
                    step={1}
                    className="mt-2"
                  />
                  <div className="text-xs text-muted-foreground mt-1">{zRotation[0]}°</div>
                </div>
                <div>
                  <Label className="text-sm">X-Rotation (°)</Label>
                  <Slider
                    value={xRotation}
                    onValueChange={setXRotation}
                    min={0}
                    max={90}
                    step={1}
                    className="mt-2"
                  />
                  <div className="text-xs text-muted-foreground mt-1">{xRotation[0]}°</div>
                </div>
                <div>
                  <Label className="text-sm">Zoom</Label>
                  <Slider
                    value={zoom}
                    onValueChange={setZoom}
                    min={0.5}
                    max={5}
                    step={0.1}
                    className="mt-2"
                  />
                  <div className="text-xs text-muted-foreground mt-1">{zoom[0]}x</div>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Toggle Buttons */}
      <div className="flex justify-center gap-4">
        <Button 
          variant="outline" 
          onClick={() => setShowCharts(!showCharts)}
          className="flex items-center gap-2"
        >
          <ChevronLeft className="w-4 h-4" />
          Toggle Charts
        </Button>
        <Button 
          variant="outline" 
          onClick={() => setShowControls(!showControls)}
          className="flex items-center gap-2"
        >
          Toggle Controls
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

export default ArchiveViewer;