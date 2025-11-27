

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import SimpleGoogleMaps from "@/components/terrain/SimpleGoogleMaps";
import { useRealTimeData } from "@/hooks/useRealTimeData";
import { useDeviceManagement } from "@/hooks/useDeviceManagement";
import { apiService } from "@/services/api";
import axios from 'axios';
import OfflineLeafletMap from "@/components/terrain/OfflineLeafMap";
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX,
  Settings,
  ChevronLeft,
  ChevronRight,
  Monitor,
  AlertTriangle,
  Loader2,
  ZoomIn,
  ZoomOut,
  Eye,
  EyeOff,
  CheckCircle,
  BarChart3,
  Wifi,
  Battery,
  Signal,
  HardDrive,
  FolderOpen,
  Upload,
  Trash2
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useTriangulationData } from "@/hooks/useTriangulationData";
import { Target, Crosshair } from "lucide-react";
import { TestTriangulationControls, useTestTriangulationData } from '@/components/TestTriangulationControls';



const userId = 'chatak';
const password = 'chatak';
const commandType = 'live3d_city_view';
const filterValue = '0';



const LiveMonitoring = () => {

  const [showTriangulation, setShowTriangulation] = useState(true);
  const [triangulationFadeDuration, setTriangulationFadeDuration] = useState(5); // seconds
  const { 
    activePoints: triangulationPoints, 
    allPoints: allTriangulationPoints,
    isConnected: isTriangulationConnected,
    connect: connectTriangulation,
    disconnect: disconnectTriangulation,
    clearPoints: clearTriangulationPoints,
    setFadeDuration: setTriangulationFade
  } = useTriangulationData(triangulationFadeDuration);
  const { 
    testPoints, 
    isTestMode, 
    setIsTestMode, 
    addTestPoints, 
    clearTestPoints 
  } = useTestTriangulationData();

    const displayPoints = isTestMode ? testPoints : triangulationPoints;



  const [ips, setIps] = useState<string[]>([]);

  // Stop 3D Sphere visualization
  const stop3DSphere = async () => {
    console.log('🛑 Stopping 3D sphere visualization...');
    if (!selectedMic) {
      console.log('❌ No mic selected');
      return;
    }
    const selectedMicData = micLocations.find(mic => mic.id === selectedMic);
    if (!selectedMicData || !selectedMicData.ip) {
      console.error('❌ No device IP found for selected mic:', selectedMic);
      return;
    }
    
    try {
      console.log(`🎯 Stopping 3D sphere for ${selectedMicData.name} (${selectedMicData.ip})...`);
      const response = await fetch('http://localhost:3000/stop-command', { // Changed to stop-command endpoint
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: selectedMicData.ip,
          userId: 'chatak',
          password: 'chatak'
        })
      });
      
      if (response.ok) {
        const result = await response.text();
        console.log('✅ 3D sphere stopped successfully:', result);
        setViewerUrl(null); // Clear the viewer URL
        setShow3DVisualization(false); // Hide the 3D visualization section

        // Clear stored port for this mic
        if(selectedMic){
          setMicPorts(prev => {
            const updated = { ...prev };
            delete updated[selectedMic];
            return updated;
          });
        }

      } else {
        console.error('❌ Failed to stop 3D sphere:', response.statusText);
      }
    } catch (error) {
      console.error('❌ Error stopping 3D sphere:', error);
    }
  };
  const { tracks, pots, isConnected, port, connectionError, connect, disconnect } = useRealTimeData();
  const { globalSettings, runCommand, stopCommand, isCommandRunning, commandOutput } = useDeviceManagement();
  
  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedMic, setSelectedMic] = useState("MA-001");
  
  // Audio streaming state
  const [isAudioStreaming, setIsAudioStreaming] = useState(false);
  const [isStartingAudio, setIsStartingAudio] = useState(false);
  const [isStoppingAudio, setIsStoppingAudio] = useState(false);
  const [audioStreamingDevice, setAudioStreamingDevice] = useState<string | null>(null);

  const [micPorts, setMicPorts] = useState<Record<string, number>>({});

  // Load data from localStorage instead of project
  const [baseCamp, setBaseCamp] = useState<{ lat: number; lng: number } | null>(null);
  const [micLocations, setMicLocations] = useState<Array<{
    id: string;
    position: { lat: number; lng: number };
    deployed: boolean;
    signalStrength: 'strong' | 'medium' | 'weak';
    battery: number;
    memory: number;
    online: boolean;
    showRange: boolean;
    // Device-specific data
    ip?: string;
    deviceId?: string;
    projectName?: string;
    recordMin?: number;
    pauseMin?: number;
    wakeTime?: string;
    sleepTime?: string;
    name?: string;
  }>>([]);
  const [wifiRange, setWifiRange] = useState(30);
  const [micRange, setMicRange] = useState(100);
  const [showWifiCoverage, setShowWifiCoverage] = useState(true);
  const [showMicRanges, setShowMicRanges] = useState(true);
  const [referenceMic, setReferenceMic] = useState<string | null>(null);

  // 3D Visualization state
  const [show3DVisualization, setShow3DVisualization] = useState(false);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [isViewerLoading, setIsViewerLoading] = useState(false);
  const [mapKey, setMapKey] = useState(0);

  useEffect(() => {
    console.log('🎯 Connecting to triangulation data stream...');
    connectTriangulation('http://localhost:3000');
    
    return () => {
      disconnectTriangulation();
    };
  }, [connectTriangulation, disconnectTriangulation]);

  // Log triangulation points when they update
    useEffect(() => {
      if (triangulationPoints.length > 0) {
        console.log(`📍 Active triangulation points: ${triangulationPoints.length}`);
        console.log('Points:', triangulationPoints);
      } else {
        console.log('⚠️ No triangulation data received yet.');
      }
    }, [triangulationPoints]);



  // Load project data on component mount and set up automatic refresh
  useEffect(() => {
    const loadSetupData = () => {
      try {
        // Load setup data from localStorage
        const setupData = localStorage.getItem('setupSettings');
        console.log('Raw setupSettings from localStorage:', setupData);
        
        if (setupData) {
          const data = JSON.parse(setupData);
          console.log('Parsed setup data:', data);
          console.log('micLocations from setup data:', data.micLocations);
          
          // Update base camp location
          if (data.baseLocation) {
            console.log('Setting base camp location:', data.baseLocation);
            setBaseCamp(data.baseLocation);
          }
          
          // Update mic locations
          if (data.micLocations && data.micLocations.length > 0) {
            console.log('Loading mic locations:', data.micLocations);
            
            // Also load connected devices for most recent data
            const connectedDevicesStr = localStorage.getItem('connectedDevices');
            const connectedDevices = connectedDevicesStr ? JSON.parse(connectedDevicesStr) : [];
            console.log('Loading connected devices:', connectedDevices);
            
            const formattedMicLocations = data.micLocations.map((mic: any) => {
              // Try to find matching connected device
              const connectedDevice = connectedDevices.find((dev: any) => 
                dev.config?.device_id === mic.deviceId || dev.ip === mic.ip
              );
              
              // Print debug information
              console.log('Processing mic from setupSettings:', mic);
              console.log('Found matching connected device:', connectedDevice);
              
              return {
                id: mic.id,
                position: { lat: mic.lat, lng: mic.lng },
                deployed: mic.deployed || false,
                signalStrength: mic.signalStrength || 'medium',
                battery: mic.battery || 'N/A',
                memory: mic.memory || 'N/A',
                online: mic.online || false,
                showRange: mic.showRange || true,
                // Device-specific data - use stored mic data first, then fall back to connected device
                ip: mic.ip || connectedDevice?.ip || 'N/A',
                deviceId: mic.deviceId || connectedDevice?.config?.device_id,
                projectName: mic.projectName || connectedDevice?.config?.project_name,
                recordMin: mic.recordMin || connectedDevice?.config?.record,
                pauseMin: mic.pauseMin || connectedDevice?.config?.pause,
                wakeTime: mic.wakeTime || connectedDevice?.config?.wake,
                sleepTime: mic.sleepTime || connectedDevice?.config?.sleep,
                name: mic.name || `Mic ${mic.id}`
              };
            });
            
            console.log('Formatted mic locations with connected device data:', formattedMicLocations);
            setMicLocations(formattedMicLocations);

          // Filter and send only online mics
          const saveMicLocationsToBackend = async (locations) => {
            try {
              // Filter only online mics
              const onlineMics = locations.filter(mic => mic.online === true);
              
              if (onlineMics.length === 0) {
                console.log('⚠️ No online mics to save');
                return;
              }

              const response = await fetch('http://localhost:3000/api/mic-locations', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  micLocations: onlineMics
                })
              });
              
              const data = await response.json();
              console.log('mic saved.....');
              
              if (response.ok) {
                console.log(`✅ ${onlineMics.length} online mic locations saved:`, data);
              } else {
                console.error('❌ Failed to save:', data.error);
              }
            } catch (error) {
              console.error('❌ Error:', error);
            }
          };

          saveMicLocationsToBackend(formattedMicLocations);
          console.log('Online mic locations sent to backend for saving', formattedMicLocations);

          }
          
          // Update Wi-Fi range and mic range from direct properties
          if (data.wifiRange !== undefined) {
            setWifiRange(data.wifiRange);
            console.log('Wi-Fi range loaded from setup:', data.wifiRange);
          }
          if (data.micRange !== undefined) {
            setMicRange(data.micRange);
            console.log('Mic range loaded from setup:', data.micRange);
          }
          
          // Update reference mic
          if (data.referenceMic) {
            setReferenceMic(data.referenceMic);
            console.log('Reference mic loaded from setup:', data.referenceMic);
            console.log('Reference mic data:', data);
          } else {
            console.log('No reference mic found in setup data');
          }
          
          // Fallback to settings if direct properties not available
          if (data.settings) {
            console.log('Loading settings:', data.settings);
            if (data.wifiRange === undefined && data.settings.coverageRadius) {
              setWifiRange(data.settings.coverageRadius);
              console.log('Wi-Fi range loaded from settings fallback:', data.settings.coverageRadius);
            }
            if (data.micRange === undefined && data.settings.micRange) {
              setMicRange(data.settings.micRange);
              console.log('Mic range loaded from settings fallback:', data.settings.micRange);
            }
          }
        } else {
          console.log('No setup data found in localStorage');
        }
      } catch (error) {
        console.error('Error loading project data:', error);
      }
    };

    // Load data once when component mounts
    loadSetupData();
  }, []);

  useEffect(() => {
    const onlineIps = micLocations
      .filter(mic => mic.online && mic.ip && mic.ip !== 'N/A')
      .map(mic => mic.ip);

    setIps(onlineIps);
    console.log("✅ IPs derived from micLocations:", onlineIps);
  }, [micLocations]);




  // Debug: Log when micLocations changes and force map re-render
  useEffect(() => {
    console.log('MicLocations state changed:', micLocations);
    console.log('BaseCamp state:', baseCamp);
    const validMics = micLocations.filter(mic => mic.position && mic.position.lat !== 0 && mic.position.lng !== 0);
    console.log('Valid mics for map:', validMics);
    
    // Force map re-render when data changes
    setMapKey(prev => prev + 1);
  }, [micLocations, baseCamp]);

  // Update mic status based on real-time data
  useEffect(() => {
    if (tracks.length > 0 || pots.length > 0) {
      setMicLocations(prev => prev.map(mic => ({
        ...mic,
        online: true,
        signalStrength: 'strong' as const
      })));
    }
  }, [tracks, pots]);

  const activeMics = micLocations.filter(mic => mic.deployed).map(mic => mic.id);

  const handleMicRangeToggle = (micId: string) => {
    setMicLocations(prev => prev.map(mic => 
      mic.id === micId ? { ...mic, showRange: !mic.showRange } : mic
    ));
  };

  // Handle mic selection for 3D visualization
  const handleMicSelect = (micId: string) => {
    setSelectedMic(micId);
    setShow3DVisualization(true);
    
    // Launch 3D viewer for the selected mic
    if (micId !== "all") {
      launch3DViewer();
    }
  };

  // Launch 3D viewer for selected mic
  const launch3DViewer = async () => {
    console.log('🚀 Launching 3D viewer for selected mic:', selectedMic);
    console.log('📊 Available mic locations:', micLocations);
    
    if (!selectedMic || selectedMic === "all") {
      console.log('❌ No valid mic selected or "all" selected');
      return;
    }
    
    setIsViewerLoading(true);
    setViewerUrl(null);
    
    try {
      // Find the selected mic's device info
      const selectedMicData = micLocations.find(mic => mic.id === selectedMic);
      console.log('🎤 Selected mic data:', selectedMicData);
      
      if (!selectedMicData || !selectedMicData.ip) {
        console.error('❌ No device IP found for selected mic:', selectedMic);
        console.error('Available mics with IPs:', micLocations.filter(mic => mic.ip));
        return;
      }

      console.log(`🚀 Launching 3D viewer for ${selectedMicData.name} (${selectedMicData.ip})...`);

      // Launch viewer for the selected device
      const response = await fetch('http://localhost:3000/run-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: selectedMicData.ip,
          userId: 'chatak',
          password: 'chatak',
          commandType: 'live3d_forest_view', // Default to forest view
          filterValue: '0', // All frequencies
        }),
      });

      const result = await response.text();
      console.log('🟢 3D Viewer response:', result);

      // Extract port from response and set viewer URL
      const match = result.match(/http:\/\/localhost:(\d+)\/html\/sphere\.html/);
      if (match) {
        const port = match[1];
        const url = `http://localhost:${port}/html/sphere.html`;
        setViewerUrl(url);
        console.log('🔗 3D Viewer URL set to:', url);

        //storre port for this mic
        setMicPorts(prev => ({ ...prev, [selectedMic]: parseInt(port) }));
      } else {
        console.warn('⚠️ 3D Viewer URL not found in response');
        console.log('Full response:', result);
      }
    } catch (error) {
      console.error('❌ Error launching 3D viewer:', error);
    } finally {
      setIsViewerLoading(false);
    }
  };



  // Connect to real-time data when component mounts
  useEffect(() => {
    // Connect to real device data based on globalSettings
    if (globalSettings?.PortForSession) {
      console.log('Connecting to real device port:', globalSettings.PortForSession);
      connect(globalSettings.PortForSession);
    } else {
      console.log('No device port available. Please ensure devices are connected first.');
    }
    
    return () => {
      disconnect();
    };
  }, [globalSettings?.PortForSession, connect, disconnect]);

  // In LiveMonitoring component, add this useEffect:
// useEffect(() => {
//   console.log('🔍 Triangulation Debug:', {
//     showTriangulation,
//     activePointsCount: triangulationPoints.length,
//     isConnected: isTriangulationConnected,
//     points: triangulationPoints
//   });
// }, [triangulationPoints, showTriangulation, isTriangulationConnected]);

  const handleStartStreaming = async () => {
    if (!globalSettings) return;
    
    try {
      const result = await runCommand({
        ipAddress: "192.168.1.100", // This should come from connection data
        userId: "admin",
        password: "",
        commandType: 'live3d_forest_view',
        filterValue: '0'
      });
      console.log('Streaming started:', result);
      setIsStreaming(true);
    } catch (error) {
      console.error('Failed to start streaming:', error);
    }
  };

  const handleStopStreaming = async () => {
    try {
      const result = await stopCommand({
        ipAddress: "192.168.1.100",
        userId: "admin", 
        password: ""
      });
      console.log('Streaming stopped:', result);
      setIsStreaming(false);
    } catch (error) {
      console.error('Failed to stop streaming:', error);
    }
  };

  const audioRef = useRef<HTMLAudioElement>(null);

  // Audio streaming functions
  const startAudioStream = async (deviceIp: string) => {
    if (!deviceIp || deviceIp === 'N/A') {
      console.error('❌ Invalid device IP:', deviceIp);
      return;
    }
    
    setIsStartingAudio(true);
    try {
      console.log('🎵 Starting audio stream for device:', deviceIp);
      
      // Get filter value from the radio buttons
      const filterRadio = document.querySelector('input[name="filter"]:checked') as HTMLInputElement;
      const filterValue = filterRadio ? filterRadio.value : '0';
      
      // Start the vtlivesgram and audio stream process
      const response = await fetch('http://localhost:3000/run-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: deviceIp,
          userId: 'chatak',
          password: 'chatak',
          commandType: 'audio_stream',
          filterValue: filterValue
        })
      });

      if (response.ok) {
        // Set the device as streaming - this will trigger the audio player to show
        console.log('🎵 Audio stream available at:', `http://${deviceIp}:5100/audio_stream.wav`);
        setIsAudioStreaming(true);
        setAudioStreamingDevice(deviceIp);

        // Auto-play audio in browser after a brief delay to allow stream to initialize
        setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.load();
            audioRef.current.play().catch(err => {
              console.log('Auto-play prevented by browser. User interaction required:', err);
            });
          }
        }, 1000);

      } else {
        console.error('❌ Failed to start audio stream process:', response.statusText);
      }
    } catch (error) {
      console.error('❌ Error in audio stream process:', error);
    } finally {
      setIsStartingAudio(false);
    }
  };

  // Stop audio stream and other visualization (DevicePopup logic)
  const stopAllStreams = async (deviceIp?: string) => {
    const ip = deviceIp || audioStreamingDevice;
    if (!ip) return;
    setIsStoppingAudio(true);
    try {
      // Stop audio stream
      console.log('🛑 Stopping all streams for device:', ip);
      const stopAudioResponse = await fetch('http://localhost:3000/run-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: ip,
          userId: 'chatak',
          password: 'chatak',
          commandType: 'stop_audio_stream',
          filterValue: '0'
        })
      });

      // Stop ChatakX (all visualizations)
      const stopAllResponse = await fetch('http://localhost:3000/stop-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ipAddress: ip,
          userId: 'chatak',
          password: 'chatak'
        })
      });

      if (stopAudioResponse.ok && stopAllResponse.ok) {
        const audioResult = await stopAudioResponse.text();
        const allResult = await stopAllResponse.text();
        console.log('🛑 Stop responses:', { audio: audioResult, all: allResult });
        setIsAudioStreaming(false);
        setAudioStreamingDevice(null);
        setShow3DVisualization(false);
        setViewerUrl(null);
      } else {
        console.error('❌ Failed to stop streams:', {
          audio: stopAudioResponse.statusText,
          all: stopAllResponse.statusText
        });
      }
    } catch (error) {
      console.error('❌ Error stopping streams:', error);
    } finally {
      setIsStoppingAudio(false);
    }
  };

  const [useOfflineMap, setUseOfflineMap] = useState(false);
  const handleMapClick = (location:{lat: number, lng: number}) => {  
    console.log('Map clicked at:', location);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Live Sound Monitoring</h1>
        <p className="text-muted-foreground mt-2">
          Real-time acoustic monitoring and localization
        </p>
      </div>
      <div className="flex items-center gap-2">
          <Badge className={isConnected ? "status-online" : "status-offline"}>
          <Monitor className="w-4 h-4 mr-1" />
            {isConnected ? 'Connected' : 'Disconnected'}
          </Badge>
          {port && (
            <Badge variant="outline">
              Port: {port}
            </Badge>
          )}
          <Badge variant="secondary">
            {tracks.length} Tracks, {pots.length} Pots
        </Badge>

        <Badge 
          className={isTriangulationConnected ? "bg-purple-500" : "bg-gray-400"}
          variant={isTriangulationConnected ? "default" : "secondary"}
        >
          <Target className="w-4 h-4 mr-1" />
          Triangulation: {isTriangulationConnected ? 'Active' : 'Disconnected'}
        </Badge>
        {triangulationPoints.length > 0 && (
          <Badge variant="outline" className="bg-purple-50 border-purple-300">
            <Crosshair className="w-4 h-4 mr-1" />
            {triangulationPoints.length} Active Detections
          </Badge>
        )}
      </div>

      {/* Data Loading Status */}
      {baseCamp && micLocations.length > 0 && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-700">
            <strong>Setup Data Loaded:</strong> Base camp at {baseCamp.lat.toFixed(4)}, {baseCamp.lng.toFixed(4)} with {micLocations.length} microphones configured
            <br />
            <span className="text-xs">Wi-Fi Range: {wifiRange}m • Mic Range: {micRange}m (from setup)</span>
          </AlertDescription>
        </Alert>
      )}
      
      {(!baseCamp || micLocations.length === 0) && (
        <Alert className="bg-yellow-50 border-yellow-200">
          <AlertTriangle className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-yellow-700">
            <strong>No Setup Data Found:</strong> Please complete the setup process first to load base camp and microphone locations
          </AlertDescription>
        </Alert>
      )}

      {/* 3D Sphere Visualization */}
      {show3DVisualization && (
        <Card className="card-professional">
         
        </Card>
      )}

      {/* Audio Player and Spectrogram */}
      {isAudioStreaming && audioStreamingDevice && (
        <Card className="card-professional">
        
        </Card>
      )}


      <div className="space-y-6">
        {/* Main Content - Google Maps */}
        <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Badge className={isTriangulationConnected ? "bg-purple-500" : "bg-gray-400"}>
          <Target className="w-4 h-4 mr-1" />
          Triangulation: {isTriangulationConnected ? 'Active' : 'Disconnected'}
        </Badge>
        
        {displayPoints.length > 0 && (
          <Badge variant="outline" className="bg-purple-50 border-purple-300">
            <Crosshair className="w-4 h-4 mr-1" />
            {displayPoints.length} Active Detections
          </Badge>
        )}

        {/* Test Mode Switch */}
        <div className="flex items-center gap-2 ml-auto">
          <Switch
            id="test-mode"
            checked={isTestMode}
            onCheckedChange={(checked) => {
              setIsTestMode(checked);
              if (!checked) {
                clearTestPoints();
              }
            }}
          />
          <Label htmlFor="test-mode" className="text-sm">
            Test Mode (Simulated Data)
          </Label>
        </div>
      </div>

      {/* Test Mode Controls */}
      {isTestMode && (
        <TestTriangulationControls
          onPointsUpdate={addTestPoints}
          isActive={isTestMode}
          onToggle={setIsTestMode}
        />
      )}

          {/* Live Sound Localization */}
          <Card className="card-professional">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Live Sound Localization</h3>
              <div className="flex items-center gap-4">
              <div className="text-sm text-muted-foreground">
                  Active Mics: {activeMics.join(", ")} | Base Camp: {baseCamp ? `${baseCamp.lat.toFixed(6)}, ${baseCamp.lng.toFixed(6)}` : 'Not set'}
                  {referenceMic && (() => {
                    const refMicData = micLocations.find(mic => mic.id === referenceMic);
                    return (
                      <span className="ml-2 px-2 py-1 bg-primary/10 text-primary rounded text-xs">
                        Reference: {refMicData?.name || referenceMic}
                      </span>
                    );
                  })()}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShow3DVisualization(!show3DVisualization);
                    if (show3DVisualization) {
                      setViewerUrl(null); // Clear viewer when hiding
                    } else if (selectedMic && selectedMic !== "all") {
                      launch3DViewer(); // Launch viewer when showing
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <Volume2 className="w-4 h-4" />
                  {show3DVisualization ? 'Hide 3D' : 'Show 3D'}
                </Button>
              </div>
            </div>
            
            {/* Reference Mic Information */}
            {referenceMic && (() => {
              const refMicData = micLocations.find(mic => mic.id === referenceMic);
              return refMicData ? (
                <div className="mb-4 p-4 bg-primary/5 border border-primary/20 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 rounded-full bg-primary"></div>
                    <span className="font-medium text-primary">Reference Microphone</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="font-medium">Name:</span> {refMicData.name}
                    </div>
                    <div>
                      <span className="font-medium">Device ID:</span> {refMicData.deviceId}
                    </div>
                    <div>
                      <span className="font-medium">IP:</span> {refMicData.ip}
                    </div>
                    <div>
                      <span className="font-medium">Battery:</span> {refMicData.battery}%
                    </div>
                    <div>
                      <span className="font-medium">Signal:</span> {refMicData.signalStrength}
                    </div>
                    <div>
                      <span className="font-medium">Status:</span> 
                      <span className={`ml-1 ${refMicData.online ? 'text-green-600' : 'text-red-600'}`}>
                        {refMicData.online ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  </div>
                  {refMicData.position && refMicData.position.lat !== 0 && refMicData.position.lng !== 0 && (
                    <div className="mt-2 text-sm">
                      <span className="font-medium">Position:</span> 
                      <span className="text-green-600 ml-1">
                        ({refMicData.position.lat.toFixed(6)}, {refMicData.position.lng.toFixed(6)})
                      </span>
                    </div>
                  )}
                </div>
              ) : null;
            })()}
            
            import axios from 'axios';

            <div className="flex justify-end gap-4 mb-2">
              {/* Triangulation */}
              <Button
                variant="default"
                onClick={async () => {
                  const userId = 'chatak';
                  const password = 'chatak';
                  const commandType = 'triangulate_live';
                  const filterValue = '0';

                  try {
                    await axios.post('http://localhost:3000/sync-time', { ips });
                    console.log("🕒 Time sync completed.");
                  } catch (err) {
                    console.error("❌ Time sync failed:", err.message);
                    alert("Time sync failed. Aborting triangulation.");
                    return;
                  }

                  for (const ipAddress of ips) {
                    try {
                      const response = await axios.post('http://localhost:3000/run-command', {
                        ipAddress,
                        userId,
                        password,
                        commandType,
                        filterValue
                      });

                      console.log(`Started on ${ipAddress}:`, response.data.message);
                    } catch (error) {
                      console.error(`Start failed on ${ipAddress}:`, error.message);
                    }
                  }

                  alert('Triangulation started on all devices.');
                }}
              >
                Start Triangulation
              </Button>

              {/* Stop Triangulation */}
              <Button
                variant="destructive"
                onClick={async () => {
                  const userId = 'chatak';
                  const password = 'chatak';
                  for (const ipAddress of ips) {
                    try {
                      const response = await axios.post('http://localhost:3000/stop-triangulation', {
                        ipAddress,
                        userId,
                        password
                      });

                      console.log(`Stopped on ${ipAddress}:`, response.data);
                    } catch (error) {
                      console.error(`Stop failed on ${ipAddress}:`, error.message);
                    }
                  }

                  alert('Triangulation stopped on all devices.');
                }}
              >
                Stop Triangulation
              </Button>
            </div>

          {/* Triangulation Controls */}
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-4">
            <Switch
              id="show-triangulation"
              checked={showTriangulation}
              onCheckedChange={setShowTriangulation}
            />
            <Label htmlFor="show-triangulation">Show Triangulation Points</Label>
          </div>
          
          <div className="flex items-center gap-2">
            <Label htmlFor="fade-duration" className="text-sm whitespace-nowrap">
              Fade Duration:
            </Label>
            <Select
              value={triangulationFadeDuration.toString()}
              onValueChange={(value) => {
                const duration = parseInt(value);
                setTriangulationFadeDuration(duration);
                setTriangulationFade(duration);
              }}
            >
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3">3s</SelectItem>
                <SelectItem value="5">5s</SelectItem>
                <SelectItem value="10">10s</SelectItem>
                <SelectItem value="30">30s</SelectItem>
                <SelectItem value="60">60s</SelectItem>
              </SelectContent>
            </Select>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (isTestMode) {
                  clearTestPoints();
                } else {
                  clearTriangulationPoints();
                }
              }}
              disabled={displayPoints.length === 0}
            >
              Clear Points
            </Button>
          </div>
        </div>

        {/* Debug Panel - Add this before the map */}
<div className="p-4 bg-yellow-50 border-2 border-yellow-400 rounded-lg mb-4">
  <h4 className="font-bold text-lg mb-2">🔍 Triangulation Debug</h4>
  <div className="grid grid-cols-2 gap-4 text-sm">
    <div>
      <p><strong>Test Mode:</strong> {isTestMode ? '✅ YES' : '❌ NO'}</p>
      <p><strong>Show Triangulation:</strong> {showTriangulation ? '✅ YES' : '❌ NO'}</p>
      <p><strong>Use Offline Map:</strong> {useOfflineMap ? '✅ YES' : '❌ NO'}</p>
    </div>
    <div>
      <p><strong>Test Points:</strong> {testPoints.length}</p>
      <p><strong>Real Points:</strong> {triangulationPoints.length}</p>
      <p><strong>Display Points:</strong> {displayPoints.length}</p>
    </div>
  </div>
  
  {displayPoints.length > 0 && (
    <div className="mt-3 p-2 bg-white rounded border">
      <p className="font-medium mb-1">Sample Point:</p>
      <pre className="text-xs overflow-auto max-h-32">
        {JSON.stringify(displayPoints[0], null, 2)}
      </pre>
    </div>
  )}
  
  <div className="mt-3 p-2 bg-white rounded border">
    <p className="font-medium mb-1">Map Props Being Passed:</p>
    <p className="text-xs">
      triangulationPoints: {showTriangulation ? displayPoints.length : 0} points<br/>
      showTriangulation: {showTriangulation.toString()}
    </p>
  </div>
</div>

            {/* Map Toggle */}
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-lg font-semibold">Interactive Map</h3>
              <div className="flex items-center gap-3">
                <Switch
                  id="offline-map-toggle-live"
                  checked={useOfflineMap}
                  onCheckedChange={setUseOfflineMap}
                />
                <Label htmlFor="offline-map-toggle-live" className="text-sm whitespace-nowrap">
                  Use Offline Map (Karnataka)
                </Label>
              </div>
            </div>

            <div className="w-full" style={{ height: '800px', minHeight: '800px' }}>
              {useOfflineMap ? (
                <OfflineLeafletMap
                  center={baseCamp || { lat: 12.950339, lng: 77.688126 }}
                  onMapClick={handleMapClick}
                  micLocations={micLocations
                    .filter(mic => mic.position && mic.position.lat !== 0 && mic.position.lng !== 0)
                    .map(mic => ({
                      id: mic.id,
                      position: mic.position,
                      deployed: mic.deployed,
                      signalStrength: mic.signalStrength,
                      showRange: mic.showRange
                    }))}
                  showCoverageZone={showWifiCoverage}
                  coverageRadius={wifiRange}
                  showMicRanges={showMicRanges}
                  micRange={micRange}
                  onMicSelect={handleMicSelect}
                  selectedMic={selectedMic}
                  // readOnly={true}
                  triangulationPoints={showTriangulation ? triangulationPoints : []}
                  showTriangulation={showTriangulation}
                />
              ) : (
                <SimpleGoogleMaps
                  key={`map-${mapKey}-${baseCamp?.lat}-${baseCamp?.lng}-${micLocations.length}`}
                  center={baseCamp || { lat: 12.950339, lng: 77.688126 }}
                  micLocations={micLocations
                    .filter(mic => mic.position && mic.position.lat !== 0 && mic.position.lng !== 0)
                    .map(mic => ({
                      id: mic.id,
                      position: mic.position,
                      deployed: mic.deployed,
                      signalStrength: mic.signalStrength,
                      showRange: mic.showRange
                    }))}
                  showCoverageZone={showWifiCoverage}
                  coverageRadius={wifiRange}
                  showMicRanges={showMicRanges}
                  micRange={micRange}
                  onMicSelect={handleMicSelect}
                  selectedMic={selectedMic}
                  readOnly={true}
                  triangulationPoints={showTriangulation ? triangulationPoints : []}
                  showTriangulation={showTriangulation}
                />
              )}
            </div>
            
            {/* Real-time Data Status */}
            <div className="mt-4 p-3 bg-accent/10 rounded-lg border border-accent/20">
              <div className="text-sm text-accent">
                <strong>Live Data:</strong> {tracks.length} Tracks, {pots.length} Pots | 
                <strong> Last Update:</strong> {new Date().toLocaleTimeString()}
              </div>
            </div>
          </Card>

          {/* Device Information Cards */}
          {micLocations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Monitor className="w-5 h-5" />
                  Connected Devices ({micLocations.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {micLocations.map((device, index) => (
                    <div
                      key={index}
                      className="p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="mb-3">
                        <div className="font-mono text-sm font-medium">
                          {device.ip ? (
                            <span className="text-green-600">{device.ip}</span>
                          ) : (
                            <span className="text-red-500">No IP Address Available</span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500">
                          {device.name || device.id} • {device.deviceId || 'Unknown ID'}
                        </div>
                        <div className="text-xs text-gray-500">
                          {device.online ? (
                            <span className="text-green-600">● Online</span>
                          ) : (
                            <span className="text-red-500">● Offline</span>
                          )}
                        </div>
                        {micPorts[device.id] && (
                          <div className="mt-1 px-2 py-1 bg-blue-50 border border-blue-200 rounded text-xs">
                            <span className="font-medium text-blue-700">
                              🌐 3D Viewer Port: {micPorts[device.id]}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="space-y-2">
                        {/* Project Info */}
                        {device.projectName && (
                          <div className="text-xs text-blue-600">
                            Project: {device.projectName}
                          </div>
                        )}
                        {/* Device Status */}
                        <div className="text-xs grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-gray-500">Battery:</span> {device.battery || 'N/A'}%
                          </div>
                          <div>
                            <span className="text-gray-500">Signal:</span> {device.signalStrength || 'N/A'}
                          </div>
                          <div>
                            <span className="text-gray-500">Memory:</span> {device.memory || 'N/A'}%
                          </div>
                        </div>
                        {/* Recording Schedule */}
                        <div className="text-xs text-gray-500">
                          <div>Record: {device.recordMin || '0'}min</div>
                          <div>Pause: {device.pauseMin || '0'}min</div>
                          <div>Wake: {device.wakeTime || 'N/A'}</div>
                          <div>Sleep: {device.sleepTime || 'N/A'}</div>
                        </div>
                      </div>
                      {/* Audio Streaming Controls */}
                      <div className="mt-3 pt-3 border-t">
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => startAudioStream(device.ip!)}
                            disabled={!device.ip || isStartingAudio || (isAudioStreaming && audioStreamingDevice === device.ip)}
                            className="flex-1 text-xs h-7"
                          >
                            {isStartingAudio && audioStreamingDevice === device.ip ? (
                              <>
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                Starting...
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3 h-3 mr-1" />
                                Stream Audio
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => stopAllStreams(device.ip!)}
                            disabled={!device.ip || !isAudioStreaming || audioStreamingDevice !== device.ip || isStoppingAudio}
                            className="flex-1 text-xs h-7 text-destructive hover:bg-destructive/10"
                          >
                            {isStoppingAudio && audioStreamingDevice === device.ip ? (
                              <>
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                Stopping...
                              </>
                            ) : (
                              <>
                                <VolumeX className="w-3 h-3 mr-1" />
                                Stop Stream
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* 3D Sphere Visualization */}
          {show3DVisualization && (
          <Card className="card-professional">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">3D Sound Visualization</h3>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={stop3DSphere}
                    className="text-destructive hover:bg-destructive/10"
                  >
                    <VolumeX className="w-4 h-4 mr-1" />
                    Stop 3D Sphere
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShow3DVisualization(false);
                      setViewerUrl(null);
                    }}
                    className="text-destructive hover:bg-destructive/10"
                  >
                    <EyeOff className="w-4 h-4 mr-1" />
                    Hide 3D
                  </Button>
                </div>
              </div>
              
              {/* Mic Selection for 3D Viewer */}
              <div className="mb-4">
                <Label htmlFor="3d-mic-select" className="text-sm font-medium mb-2 block">
                  Select Microphone for 3D Visualization
                </Label>
                <div className="flex items-center gap-2">
                  <Select value={selectedMic} onValueChange={(value) => {
                    setSelectedMic(value);
                    if (value !== "all") {
                      launch3DViewer();
                    }
                  }}>
                    <SelectTrigger className="w-full max-w-md">
                      <SelectValue placeholder="Select a microphone" />
                    </SelectTrigger>
                    <SelectContent>
                      {micLocations
                        .filter(mic => mic.position && mic.position.lat !== 0 && mic.position.lng !== 0)
                        .map((mic) => (
                          <SelectItem key={mic.id} value={mic.id}>
                            <div className="flex items-center justify-between w-full">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-primary"></div>
                                <span className="font-medium">{mic.name}</span>
                              </div>
                              <div className="text-xs text-muted-foreground ml-2">
                                {mic.deviceId} • {mic.battery}% • {mic.signalStrength}
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Button 
                    onClick={launch3DViewer}
                    disabled={!selectedMic || selectedMic === "all" || isViewerLoading}
                    className="button-professional"
                  >
                    {isViewerLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Launching...
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4 mr-2" />
                        Launch 3D
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={stop3DSphere}
                    disabled={!selectedMic || selectedMic === "all" || isViewerLoading || !viewerUrl}
                    className="button-professional text-destructive hover:bg-destructive/10"
                  >
                    <VolumeX className="w-4 h-4 mr-2" />
                    Stop 3D Sphere
                  </Button>
                </div>
              </div>
              
              {/* 3D Container - iframe */}
              <div className="w-full" style={{ height: '500px', minHeight: '500px' }}>
                {viewerUrl ? (
                  <iframe
                    src={viewerUrl}
                    title="3D Sound Visualizer"
                    width="100%"
                    height="100%"
                    frameBorder="0"
                    allowFullScreen
                    className="rounded-lg"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-100 rounded-lg flex items-center justify-center">
                    <div className="text-center text-gray-500">
                      {isViewerLoading ? (
                        <>
                          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                          <p>Loading 3D Visualizer...</p>
                        </>
                      ) : (
                        <>
                          <Eye className="w-8 h-8 mx-auto mb-2" />
                          <p>Click on a microphone to launch 3D visualization</p>
                        </>
                      )}
                </div>
              </div>
                )}
              </div>
            </Card>
          )}

          {/* Audio Streaming Status */}
          {isAudioStreaming && audioStreamingDevice && (
            <Card className="card-professional">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Live Audio Streaming</h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => stopAllStreams(audioStreamingDevice!)}
                  disabled={isStoppingAudio}
                  className="text-destructive hover:bg-destructive/10"
                >
                  {isStoppingAudio ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      Stopping...
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-4 h-4 mr-1" />
                      Stop Stream
                    </>
                  )}
                </Button>
              </div>

              {/* Audio Stream Status and Player */}
              <div className="space-y-4">
                {/* Audio Player - Direct Stream */}
                <div className="p-4 bg-gray-50 border rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-2 text-gray-800">
                      <Volume2 className="w-4 h-4" />
                      <span className="font-medium">Live Audio Stream</span>
                    </div>
                    <div className="text-xs text-gray-500">
                      Device: {audioStreamingDevice}
                    </div>
                  </div>
                  
                  {/* Direct Stream Audio Player */}
                  <div className="bg-white rounded-lg p-3 border">
                    <audio
                      controls
                      autoPlay
                      className="w-full"
                      src={`http://${audioStreamingDevice}:5100/audio_stream.wav`}
                    />
                  </div>
                </div>

                {/* Spectrogram Status */}
                <div className="p-4 bg-blue-50 border-blue-200 border rounded-lg">
                  <div className="flex items-center space-x-2 text-blue-800 mb-2">
                    <BarChart3 className="w-4 h-4" />
                    <span className="font-medium">Spectrogram Viewer</span>
                  </div>
                  <div className="text-sm text-blue-700">
                    <p>✓ vtlivesgram running in separate window</p>
                  </div>
                </div>

                {/* Command Output if any */}
                {commandOutput && (
                  <div className="p-4 bg-gray-50 border rounded-lg">
                    <div className="text-sm font-medium text-gray-700 mb-2">Process Output:</div>
                    <pre className="text-xs text-gray-600 whitespace-pre-wrap">{commandOutput}</pre>
                  </div>
                )}
              </div>
            </Card>
          )}
              </div>

      </div>

      {/* Connection Status and Errors */}
      {connectionError && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Connection Error: {connectionError}
          </AlertDescription>
        </Alert>
      )}

      {commandOutput && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Command Output: {commandOutput}
          </AlertDescription>
        </Alert>
      )}

    </div>
  );
};

export default LiveMonitoring;