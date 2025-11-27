import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useDevice } from '@/contexts/DeviceContext';
import { useRealTimeData } from '@/hooks/useRealTimeData';
import { useDeviceManagement } from '@/hooks/useDeviceManagement';
import { io } from 'socket.io-client';
import { 
  Play, 
  Pause, 
  Volume2, 
  Settings,
  Monitor,
  AlertTriangle,
  Loader2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Eye,
  EyeOff
} from 'lucide-react';

// Import Three.js and related libraries
declare global {
  interface Window {
    THREE: any;
    addPot_sphere: (x: number, y: number, z: number, E: number) => void;
    addTrack_sphere: (id: number, tag: string, x: number, y: number, z: number, activity: number) => void;
  }
}

const LiveVisualization: React.FC = () => {
  const { connectedDevice, deviceSettings } = useDevice();
  const { tracks, pots, isConnected, connect, disconnect } = useRealTimeData();
  const { globalSettings } = useDeviceManagement();
  
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<any>(null);
  const rendererRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const controlsRef = useRef<any>(null);
  const unitGroupRef = useRef<any>(null);
  const pointsRef = useRef<any[]>([]);
  const trackColorsRef = useRef<Map<number, number>>(new Map());
  
  const [plotPotsEnabled, setPlotPotsEnabled] = useState(true);
  const [plotTracksEnabled, setPlotTracksEnabled] = useState(true);
  const [micSensitivity, setMicSensitivity] = useState(25);
  const [zRotation, setZRotation] = useState(0);
  const [xRotation, setXRotation] = useState(60);
  const [zoomLevel, setZoomLevel] = useState(2);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showLeftSidebar, setShowLeftSidebar] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);


  useEffect(() => {
  globalSettings.devices = {
    "MA-001": {
      ip: "192.168.1.93",
      status: "online",
      port: 8081
    }
  };
  console.log("📡 Patched MA-001 into globalSettings");
}, []);


useEffect(() => {
  const socket = io("http://192.168.1.93:8081", {
    transports: ['websocket'],
  });

  socket.on("connect", () => {
    console.log("✅ Connected to socket on port 8081");
  });

    socket.on("tracks", (data) => {
      if (data?.src?.length) {
        data.src.forEach(({ id, tag, x, y, z, activity }) => {
          if (typeof window.addTrack_sphere === "function") {
            window.addTrack_sphere(id, tag, x, y, z, activity);
          }
        });
      }
    });

    socket.on("pots", (data) => {
      if (data?.src?.length) {
        data.src.forEach(({ x, y, z, E }) => {
          if (typeof window.addPot_sphere === "function") {
            window.addPot_sphere(x, y, z, E);
          }
        });
      }
    });

    socket.on("disconnect", () => {
      console.warn("⚠️ Socket disconnected");
    });

    return () => {
      socket.disconnect();
    };
  }, []);


  // Load Three.js and dependencies
  useEffect(() => {
    const loadThreeJS = async () => {
      if (window.THREE) return;

      // Load Three.js
      const threeScript = document.createElement('script');
      threeScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
      threeScript.onload = () => {
        // Load OrbitControls
        const controlsScript = document.createElement('script');
        controlsScript.src = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js';
        controlsScript.onload = () => {
          initializeScene();
        };
        document.head.appendChild(controlsScript);
      };
      document.head.appendChild(threeScript);
    };

    loadThreeJS();
  }, []);

  const initializeScene = () => {
    if (!containerRef.current || !window.THREE) return;

    const { THREE } = window;
    
    // Scene setup - EXACT COPY from sphere-plot.js
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, containerRef.current.clientWidth / containerRef.current.clientHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    renderer.setClearColor(0xffffff);
    containerRef.current.appendChild(renderer.domElement);

    // Set default camera position - EXACT COPY from sphere-plot.js
    camera.position.set(0, 0, 2);

    // Points logic - EXACT COPY from sphere-plot.js
    const points = []; // Array to store all points in the scene
    const maxLifePot = 2; // Lifespan for Pot points
    const maxLifeTrack = 5; // Lifespan for Track points

    // Lighting - EXACT COPY from sphere-plot.js
    const DirectionalLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(DirectionalLight);

    const pointLight = new THREE.PointLight(0xffffff, 1);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);

    // Create a group for all elements - EXACT COPY from sphere-plot.js
    const unitGroup = new THREE.Group();
    scene.add(unitGroup); // Add the group to the scene
    unitGroup.rotation.x = (-60 * Math.PI) / 180; // Convert degrees to radians

    // Hemisphere geometry - EXACT COPY from sphere-plot.js
    const hemisphereGeometry = new THREE.SphereGeometry(1, 16, 16, 0, Math.PI, 0, Math.PI);
    const hemisphereMaterial = new THREE.MeshBasicMaterial({ color: 0x0000ff, transparent: true, opacity: 0.25, wireframe: true });
    const hemisphere = new THREE.Mesh(hemisphereGeometry, hemisphereMaterial);
    const radius = hemisphereGeometry.parameters.radius;
    unitGroup.add(hemisphere);

    // Ground plane - EXACT COPY from sphere-plot.js
    const groundGeometry = new THREE.CircleGeometry(1.05, 32);
    const groundMaterial = new THREE.MeshBasicMaterial({ color: 0x328327, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    unitGroup.add(ground);

    // Custom Axes Helper - EXACT COPY from sphere-plot.js
    const customAxesHelper = () => {
      const group = new THREE.Group();

      // Create the X-axis (+x direction, red color)
      const xAxisMaterial = new THREE.LineBasicMaterial({ color: 0xff0000 });
      const xAxisGeometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0), // Start point
          new THREE.Vector3(1.5, 0, 0), // End point (+x)
      ]);
      const xAxis = new THREE.Line(xAxisGeometry, xAxisMaterial);
      unitGroup.add(xAxis);

      // Create the Y-axis (+y direction only, green color)
      const yAxisMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00 });
      const yAxisGeometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0), // Start point
          new THREE.Vector3(0, -1.5, 0), // End point (+y)
      ]);
      const yAxis = new THREE.Line(yAxisGeometry, yAxisMaterial);
      unitGroup.add(yAxis);

      // Create the Z-axis (+z direction, blue color)
      const zAxisMaterial = new THREE.LineBasicMaterial({ color: 0x0000ff });
      const zAxisGeometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0), // Start point
          new THREE.Vector3(0, 0, 1.5), // End point (+z)
      ]);
      const zAxis = new THREE.Line(zAxisGeometry, zAxisMaterial);
      unitGroup.add(zAxis);

      return group;
    };

    // Add the custom axes to the group - EXACT COPY from sphere-plot.js
    const axesHelper = customAxesHelper();
    unitGroup.add(axesHelper); // Add the axes to the group

    // Labels - EXACT COPY from sphere-plot.js
    const loader = new THREE.FontLoader();
    loader.load('https://threejs.org/examples/fonts/helvetiker_regular.typeface.json', function (font) {
        const createLabel = (text, color, position) => {
            const textGeometry = new THREE.TextGeometry(text, { size: 0.1, height: 0.01, font });
            const textMaterial = new THREE.MeshBasicMaterial({ color });
            const label = new THREE.Mesh(textGeometry, textMaterial);
            label.position.set(position.x, position.y, position.z);
            unitGroup.add(label);
        };

        createLabel('N', 0xff0000, { x: -1.2, y: 0, z: 0 });
        createLabel('E', 0x00ff00, { x: 0, y: 1.2, z: 0 });
        createLabel('Up', 0x0000ff, { x: 0, y: 0, z: 1.2 });
        createLabel('S', 0xff0000, { x: +1.2, y: 0, z: 0 });
        createLabel('W', 0x00ff00, { x: 0, y: -1.2, z: 0 });
    });

    // Orbit Controls - EXACT COPY from sphere-plot.js
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enableRotate = false; // Disable rotation
    const zoomInLimit = 2 * hemisphereGeometry.parameters.radius;
    controls.minDistance = zoomInLimit; // Minimum distance the camera can be from the target
    controls.maxDistance = 30; // (Optional) Set a maximum zoom-out distance

    // Points logic - EXACT COPY from sphere-plot.js
    window.addPot_sphere = function (x, y, z, E) {
      if (!plotPotsEnabled || E < micSensitivity / 100) return;

      // Limit the number of points to avoid performance issues
      if (points.length >= 300) {
          const oldestPoint = points.shift(); // Remove the oldest point from the array
          unitGroup.remove(oldestPoint); // Remove the oldest point from the scene
          oldestPoint.geometry.dispose(); // Dispose of the geometry
          oldestPoint.material.dispose(); // Dispose of the material
      }

      // Ensure E is within the valid range [0, 1]
      const normalizedE = Math.min(1, Math.max(0, E));

      // Calculate the color based on E
      const r = Math.round(100 * normalizedE); // Red scales up as E increases
      const g = 0; // Green remains constant
      const b = Math.round(300 * (1 - normalizedE)); // Blue scales down as E increases
      const color = (r << 16) | (g << 8) | b; // Combine RGB into hex color

      const size = 0.015; // Small size for Pot points
      const geometry = new THREE.SphereGeometry(size, 16, 16);
      const material = new THREE.MeshBasicMaterial({ color });
      const point = new THREE.Mesh(geometry, material);
      point.position.set(x, y, z);
      point.life = maxLifePot; // Set lifespan for the point
      point.createdAt = Date.now(); // Track creation time
      points.push(point); // Add to points array
      unitGroup.add(point); // Add to the scene
    };

    // Map to store colors assigned to IDs - EXACT COPY from sphere-plot.js
    const trackColors = new Map();

    function generateRandomColor() {
        const r = Math.floor(Math.random() * 256); // Random value for red (0-255)
        const g = Math.floor(Math.random() * 256); // Random value for green (0-255)
        const b = Math.floor(Math.random() * 256); // Random value for blue (0-255)
        return (r << 16) | (g << 8) | b; // Combine RGB into a single hex color
    }

    // AddTrack: Handles plotting Track points - EXACT COPY from sphere-plot.js
    window.addTrack_sphere = function (id, tag, x, y, z, activity) {
      if (!plotTracksEnabled) return;

      // Limit the number of points to avoid performance issues
      if (points.length >= 500) {
          const oldestPoint = points.shift(); // Remove the oldest point from the array
          unitGroup.remove(oldestPoint); // Remove the oldest point from the scene
          oldestPoint.geometry.dispose(); // Dispose of the geometry
          oldestPoint.material.dispose(); // Dispose of the material
      }

      // Check if the ID already has an assigned color; if not, generate a new one
      if (!trackColors.has(id)) {
          const newColor = generateRandomColor();
          trackColors.set(id, newColor); // Assign and store the color for this ID
          console.log(`Assigned dark full-bodied color ${newColor.toString(16)} to id: ${id}`);
      }
      const color = trackColors.get(id); // Retrieve the color for this ID

      const size = 0.05; // Larger size for Track points
      const geometry = new THREE.SphereGeometry(size, 16, 16);
      const material = new THREE.MeshBasicMaterial({ color });
      const point = new THREE.Mesh(geometry, material);
      point.position.set(x, y, z);
      point.life = maxLifeTrack; // Set lifespan for the point
      point.createdAt = Date.now(); // Track creation time
      points.push(point); // Add to points array
      unitGroup.add(point); // Add to the scene
    };

    // Store references
    sceneRef.current = scene;
    rendererRef.current = renderer;
    cameraRef.current = camera;
    controlsRef.current = controls;
    unitGroupRef.current = unitGroup;
    pointsRef.current = points;
    trackColorsRef.current = trackColors;

    // Animation loop - EXACT COPY from sphere-plot.js
    let lastTime = 0;
    function animate(timestamp) {
        if (timestamp - lastTime > 1500) { // 16ms for ~60fps
            controls.update();
            renderer.render(scene, camera);
            lastTime = timestamp;
        }
        requestAnimationFrame(animate);
    }
    animate(0);

    // Handle resize
    const handleResize = () => {
      if (containerRef.current) {
        const width = containerRef.current.clientWidth;
        const height = containerRef.current.clientHeight;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      }
    };
    window.addEventListener('resize', handleResize);

    setIsInitialized(true);
  };

  // Update rotations - EXACT COPY from sphere-plot.js
  useEffect(() => {
    if (unitGroupRef.current) {
      unitGroupRef.current.rotation.z = (zRotation * Math.PI) / 180;
    }
  }, [zRotation]);

  useEffect(() => {
    if (unitGroupRef.current) {
      unitGroupRef.current.rotation.x = -1 * (xRotation * Math.PI) / 180;
    }
  }, [xRotation]);

  // Update zoom - EXACT COPY from sphere-plot.js
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.minDistance = zoomLevel;
      controlsRef.current.maxDistance = zoomLevel * 2;
    }
  }, [zoomLevel]);

  // Process real-time data - Handle the same data structure as original HTML
  useEffect(() => {
    console.log('Tracks data received:', tracks);
    if (tracks && tracks.length > 0) {
      tracks.forEach((track: any) => {
        console.log('Processing track data:', track);
        if (window.addTrack_sphere && track.x !== undefined && track.y !== undefined && track.z !== undefined) {
          console.log('Adding track point:', track);
          window.addTrack_sphere(track.id, track.tag || '', track.x, track.y, track.z, track.activity || 1);
        }
      });
    }
  }, [tracks]);

  useEffect(() => {
    console.log('Pots data received:', pots);
    if (pots && pots.length > 0) {
      pots.forEach((pot: any) => {
        console.log('Processing pot data:', pot);
        if (window.addPot_sphere && pot.x !== undefined && pot.y !== undefined && pot.z !== undefined) {
          console.log('Adding pot point:', pot);
          window.addPot_sphere(pot.x, pot.y, pot.z, pot.E || 0.5);
        }
      });
    }
  }, [pots]);


  return (
    <div className="min-h-screen bg-gradient-to-br from-green-900 via-emerald-900 to-green-800 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">3D Sound Visualization</h1>
            <p className="text-green-200 mt-1">
              Real-time acoustic monitoring with 3D sphere visualization
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <Badge variant="secondary" className="text-sm">
              Live Mode
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSidebar(!showSidebar)}
              className="text-white border-green-600 hover:bg-green-800"
            >
              <Settings className="w-4 h-4 mr-2" />
              Controls
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowLeftSidebar(!showLeftSidebar)}
              className="text-white border-green-600 hover:bg-green-800"
            >
              <Monitor className="w-4 h-4 mr-2" />
              Charts
            </Button>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* 3D Visualization Container */}
          <div className="lg:col-span-3">
            <Card className="bg-green-800/50 border-green-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center">
                  <Volume2 className="w-5 h-5 mr-2" />
                  3D Sound Sphere
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div 
                  ref={containerRef} 
                  className="w-full h-[600px] bg-black rounded-b-lg relative"
                  style={{ minHeight: '600px' }}
                >
                  {!isInitialized && (
                    <div className="absolute inset-0 flex items-center justify-center text-white">
                      <div className="text-center">
                        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                        <p>Initializing 3D Visualization...</p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Control Panel */}
          <div className="space-y-6">
            {/* Device Status */}
            <Card className="bg-green-800/50 border-green-700">
              <CardHeader>
                <CardTitle className="text-white text-sm">Device Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-green-200">Project:</span>
                  <span className="text-white font-medium">{globalSettings?.projectName || 'N/A'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-green-200">Device ID:</span>
                  <span className="text-white font-medium">{globalSettings?.deviceId || 'N/A'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-green-200">Connection:</span>
                  <Badge variant={isConnected ? "default" : "destructive"} className="text-xs">
                    {isConnected ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Visualization Controls */}
            <Card className="bg-green-800/50 border-green-700">
              <CardHeader>
                <CardTitle className="text-white text-sm">Visualization Controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="plotPotentials" className="text-green-200 text-sm">Plot Potentials</Label>
                    <Switch
                      id="plotPotentials"
                      checked={plotPotsEnabled}
                      onCheckedChange={setPlotPotsEnabled}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="plotAllSources" className="text-green-200 text-sm">Plot All Sources</Label>
                    <Switch
                      id="plotAllSources"
                      checked={plotTracksEnabled}
                      onCheckedChange={setPlotTracksEnabled}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-green-200 text-sm">Mic Sensitivity</Label>
                  <div className="flex justify-between text-xs text-green-300">
                    <span>Quiet</span>
                    <span>Loud</span>
                  </div>
                  <Slider
                    value={[micSensitivity]}
                    onValueChange={(value) => setMicSensitivity(value[0])}
                    max={50}
                    step={1}
                    className="w-full"
                  />
                  <div className="text-xs text-green-300 text-center">{micSensitivity}%</div>
                </div>

                <div className="space-y-3">
                  <Label className="text-green-200 text-sm">Rotate Sphere</Label>
                  <Slider
                    value={[zRotation]}
                    onValueChange={(value) => setZRotation(value[0])}
                    max={360}
                    step={1}
                    className="w-full"
                  />
                  <div className="text-xs text-slate-400 text-center">{zRotation}°</div>
                </div>

                <div className="space-y-3">
                  <Label className="text-slate-300 text-sm">Viewing Angle</Label>
                  <Slider
                    value={[xRotation]}
                    onValueChange={(value) => setXRotation(value[0])}
                    max={90}
                    step={1}
                    className="w-full"
                  />
                  <div className="text-xs text-slate-400 text-center">{xRotation}°</div>
                </div>

                <div className="space-y-3">
                  <Label className="text-slate-300 text-sm">Zoom Level</Label>
                  <Slider
                    value={[zoomLevel]}
                    onValueChange={(value) => setZoomLevel(value[0])}
                    min={1}
                    max={5}
                    step={1}
                    className="w-full"
                  />
                  <div className="text-xs text-slate-400 text-center">{zoomLevel}x</div>
                </div>
              </CardContent>
            </Card>

            {/* Data Stats */}
            <Card className="bg-green-800/50 border-green-700">
              <CardHeader>
                <CardTitle className="text-white text-sm">Data Statistics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-300">Tracks:</span>
                  <span className="text-white font-medium">{tracks?.length || 0}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-300">Potentials:</span>
                  <span className="text-white font-medium">{pots?.length || 0}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-300">Total Points:</span>
                  <span className="text-white font-medium">{(tracks?.length || 0) + (pots?.length || 0)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Error Display */}
        {!isConnected && (
          <Alert className="bg-red-900/20 border-red-700">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-red-200">
              Not connected to real-time data stream. Please check your device connection.
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* Right Sidebar - Detailed Controls */}
      {showSidebar && (
        <div className="fixed top-0 right-0 h-full w-80 bg-slate-800 border-l border-slate-700 z-50 overflow-y-auto">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-white">Advanced Controls</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowSidebar(false)}
                className="text-slate-400 hover:text-white"
              >
                ×
              </Button>
            </div>
            
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Plotting Options</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="plotPotentials" className="text-slate-300">Plot Potentials</Label>
                    <Switch
                      id="plotPotentials"
                      checked={plotPotsEnabled}
                      onCheckedChange={setPlotPotsEnabled}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="plotAllSources" className="text-slate-300">Plot All Sources</Label>
                    <Switch
                      id="plotAllSources"
                      checked={plotTracksEnabled}
                      onCheckedChange={setPlotTracksEnabled}
                    />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Sensitivity Control</h3>
                <div className="space-y-3">
                  <Label className="text-slate-300">Mic Sensitivity Threshold</Label>
                  <div className="flex justify-between text-sm text-slate-400">
                    <span>Quiet</span>
                    <span>Loud</span>
                  </div>
                  <Slider
                    value={[micSensitivity]}
                    onValueChange={(value) => setMicSensitivity(value[0])}
                    max={50}
                    step={1}
                    className="w-full"
                  />
                  <p className="text-xs text-slate-400">
                    Only sounds "louder" than this will be plotted.
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Viewer Orientation</h3>
                <div className="space-y-4">
                  <div>
                    <Label className="text-slate-300">Rotate Sphere (Z-axis)</Label>
                    <Slider
                      value={[zRotation]}
                      onValueChange={(value) => setZRotation(value[0])}
                      max={360}
                      step={1}
                      className="w-full mt-2"
                    />
                    <div className="text-xs text-slate-400 text-center mt-1">{zRotation}°</div>
                  </div>
                  
                  <div>
                    <Label className="text-slate-300">Change Viewing Angle (X-axis)</Label>
                    <Slider
                      value={[xRotation]}
                      onValueChange={(value) => setXRotation(value[0])}
                      max={90}
                      step={1}
                      className="w-full mt-2"
                    />
                    <div className="text-xs text-slate-400 text-center mt-1">{xRotation}°</div>
                  </div>
                  
                  <div>
                    <Label className="text-slate-300">Zoom Out</Label>
                    <Slider
                      value={[zoomLevel]}
                      onValueChange={(value) => setZoomLevel(value[0])}
                      min={1}
                      max={5}
                      step={1}
                      className="w-full mt-2"
                    />
                    <div className="text-xs text-slate-400 text-center mt-1">{zoomLevel}x</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Left Sidebar - Charts */}
      {showLeftSidebar && (
        <div className="fixed top-0 left-0 h-full w-80 bg-slate-800 border-r border-slate-700 z-50 overflow-y-auto">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-white">Additional Views</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowLeftSidebar(false)}
                className="text-slate-400 hover:text-white"
              >
                ×
              </Button>
            </div>
            
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Azimuth Chart</h3>
                <canvas id="azimuthChart" className="w-full h-48 bg-slate-900 rounded border border-slate-600"></canvas>
              </div>
              
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Elevation Chart</h3>
                <canvas id="elevationChart" className="w-full h-48 bg-slate-900 rounded border border-slate-600"></canvas>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveVisualization;
