import { useEffect, useRef, useState, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { 
  Radio,
  Map,
  Circle,
  Target,
  Layers,
  Play,
  Pause,
  RotateCcw,
  Settings
} from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import DataSimulator from "@/services/dataSimulator";

interface IntegratedSphereVisualizerProps {
  width?: number;
  height?: number;
  onDataUpdate?: (data: { pots: any[], tracks: any[] }) => void;
}

const IntegratedSphereVisualizer = ({
  width = 800,
  height = 600,
  onDataUpdate
}: IntegratedSphereVisualizerProps) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene>();
  const rendererRef = useRef<THREE.WebGLRenderer>();
  const cameraRef = useRef<THREE.PerspectiveCamera>();
  const controlsRef = useRef<OrbitControls>();
  const unitGroupRef = useRef<THREE.Group>();
  const pointsRef = useRef<THREE.Mesh[]>([]);
  const dataSimulatorRef = useRef<DataSimulator>();
  const animationIdRef = useRef<number>();

  // State for controls
  const [isSimulating, setIsSimulating] = useState(false);
  const [plotPotsEnabled, setPlotPotsEnabled] = useState(true);
  const [plotTracksEnabled, setPlotTracksEnabled] = useState(true);
  const [micSensitivity, setMicSensitivity] = useState(0);
  const [zRotation, setZRotation] = useState(0);
  const [xRotation, setXRotation] = useState(60);
  const [zoom, setZoom] = useState(2);
  const [simulationSpeed, setSimulationSpeed] = useState(100);

  // Track colors for consistent coloring
  const trackColorsRef = useRef<Map<number, number>>(new Map());

  const generateRandomColor = useCallback(() => {
    const r = Math.floor(Math.random() * 256);
    const g = Math.floor(Math.random() * 256);
    const b = Math.floor(Math.random() * 256);
    return (r << 16) | (g << 8) | b;
  }, []);

  const addGoogleMapPlane = useCallback((scene: THREE.Scene, lat = 12.950339, lon = 77.688126, zoom = 16, apiKey = 'AIzaSyCAHGZKQBJFUsH9TjNUQ9TIrK78jhmnzQU') => {
    const size = '640x640';
    const url = `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lon}&zoom=${zoom}&size=${size}&maptype=satellite&key=${apiKey}`;

    const loader = new THREE.TextureLoader();
    loader.load(url, (texture) => {
      const geometry = new THREE.PlaneGeometry(5, 5);
      const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
      const mapPlane = new THREE.Mesh(geometry, material);
      mapPlane.rotation.x = -Math.PI / 2;
      mapPlane.position.y = -0.01;

      scene.add(mapPlane);

      // Add mic marker
      const micGeometry = new THREE.SphereGeometry(0.05, 16, 16);
      const micMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
      const mic = new THREE.Mesh(micGeometry, micMaterial);
      mic.position.set(0, 0.01, 0);
      scene.add(mic);
    }, undefined, (err) => {
      console.error('Failed to load Google Map texture:', err);
    });
  }, []);

  const addPotPoint = useCallback((x: number, y: number, z: number, E: number) => {
    if (!plotPotsEnabled || E < micSensitivity / 100) return;

    const scene = sceneRef.current;
    const unitGroup = unitGroupRef.current;
    if (!scene || !unitGroup) return;

    // Limit the number of points to avoid performance issues
    if (pointsRef.current.length >= 300) {
      const oldestPoint = pointsRef.current.shift();
      if (oldestPoint) {
        unitGroup.remove(oldestPoint);
        oldestPoint.geometry.dispose();
        oldestPoint.material.dispose();
      }
    }

    // Ensure E is within the valid range [0, 1]
    const normalizedE = Math.min(1, Math.max(0, E));

    // Calculate the color based on E
    const r = Math.round(100 * normalizedE);
    const g = 0;
    const b = Math.round(300 * (1 - normalizedE));
    const color = (r << 16) | (g << 8) | b;

    const size = 0.015;
    const geometry = new THREE.SphereGeometry(size, 16, 16);
    const material = new THREE.MeshBasicMaterial({ color });
    const point = new THREE.Mesh(geometry, material);
    point.position.set(x, y, z);
    point.userData = { type: 'pot', life: 2, createdAt: Date.now() };
    
    pointsRef.current.push(point);
    unitGroup.add(point);
  }, [plotPotsEnabled, micSensitivity]);

  const addTrackPoint = useCallback((id: number, tag: string, x: number, y: number, z: number, activity: number) => {
    if (!plotTracksEnabled) return;

    const scene = sceneRef.current;
    const unitGroup = unitGroupRef.current;
    if (!scene || !unitGroup) return;

    // Limit the number of points to avoid performance issues
    if (pointsRef.current.length >= 500) {
      const oldestPoint = pointsRef.current.shift();
      if (oldestPoint) {
        unitGroup.remove(oldestPoint);
        oldestPoint.geometry.dispose();
        oldestPoint.material.dispose();
      }
    }

    // Check if the ID already has an assigned color
    if (!trackColorsRef.current.has(id)) {
      const newColor = generateRandomColor();
      trackColorsRef.current.set(id, newColor);
    }
    const color = trackColorsRef.current.get(id) || 0xffffff;

    const size = 0.05;
    const geometry = new THREE.SphereGeometry(size, 16, 16);
    const material = new THREE.MeshBasicMaterial({ color });
    const point = new THREE.Mesh(geometry, material);
    point.position.set(x, y, z);
    point.userData = { type: 'track', life: 5, createdAt: Date.now(), id, tag, activity };
    
    pointsRef.current.push(point);
    unitGroup.add(point);
  }, [plotTracksEnabled, generateRandomColor]);

  const initializeScene = useCallback(() => {
    if (!mountRef.current) return;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0b0f);
    sceneRef.current = scene;

    // Camera setup
    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    camera.position.set(0, 0, 2);
    cameraRef.current = camera;

    // Renderer setup
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setClearColor(0xffffff);
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Create a group for all elements
    const unitGroup = new THREE.Group();
    scene.add(unitGroup);
    unitGroup.rotation.x = (-60 * Math.PI) / 180;
    unitGroupRef.current = unitGroup;

    // Hemisphere geometry
    const hemisphereGeometry = new THREE.SphereGeometry(1, 16, 16, 0, Math.PI, 0, Math.PI);
    const hemisphereMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x0000ff, 
      transparent: true, 
      opacity: 0.25, 
      wireframe: true 
    });
    const hemisphere = new THREE.Mesh(hemisphereGeometry, hemisphereMaterial);
    unitGroup.add(hemisphere);

    // Ground plane
    const groundGeometry = new THREE.CircleGeometry(1.05, 32);
    const groundMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x328327, 
      transparent: true, 
      opacity: 0.5, 
      side: THREE.DoubleSide 
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    unitGroup.add(ground);

    // Add Google Map plane
    addGoogleMapPlane(scene);

    // Custom Axes Helper
    const xAxisMaterial = new THREE.LineBasicMaterial({ color: 0xff0000 });
    const xAxisGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(1.5, 0, 0),
    ]);
    const xAxis = new THREE.Line(xAxisGeometry, xAxisMaterial);
    unitGroup.add(xAxis);

    const yAxisMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00 });
    const yAxisGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -1.5, 0),
    ]);
    const yAxis = new THREE.Line(yAxisGeometry, yAxisMaterial);
    unitGroup.add(yAxis);

    const zAxisMaterial = new THREE.LineBasicMaterial({ color: 0x0000ff });
    const zAxisGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 1.5),
    ]);
    const zAxis = new THREE.Line(zAxisGeometry, zAxisMaterial);
    unitGroup.add(zAxis);

    // Labels
    const loader = new THREE.FontLoader();
    loader.load('https://threejs.org/examples/fonts/helvetiker_regular.typeface.json', function (font) {
      const createLabel = (text: string, color: number, position: { x: number; y: number; z: number }) => {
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

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0xffffff, 1);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);

    // Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enableRotate = false;
    const zoomInLimit = 2 * hemisphereGeometry.parameters.radius;
    controls.minDistance = zoomInLimit;
    controls.maxDistance = 30;
    controlsRef.current = controls;

    // Animation loop
    const animate = (timestamp: number) => {
      if (timestamp - (animate as any).lastTime > 16) {
        controls.update();
        renderer.render(scene, camera);
        (animate as any).lastTime = timestamp;
      }
      animationIdRef.current = requestAnimationFrame(animate);
    };
    (animate as any).lastTime = 0;
    animate(0);
  }, [width, height, addGoogleMapPlane]);

  const startSimulation = useCallback(() => {
    if (!dataSimulatorRef.current) {
      dataSimulatorRef.current = new DataSimulator();
      dataSimulatorRef.current.connect('http://localhost:3000');
    }

    dataSimulatorRef.current.startSimulation(simulationSpeed);
    setIsSimulating(true);
  }, [simulationSpeed]);

  const stopSimulation = useCallback(() => {
    if (dataSimulatorRef.current) {
      dataSimulatorRef.current.stopSimulation();
    }
    setIsSimulating(false);
  }, []);

  const setSpeed = useCallback((speed: number) => {
    setSimulationSpeed(speed);
    if (dataSimulatorRef.current && isSimulating) {
      dataSimulatorRef.current.setSpeed(speed);
    }
  }, [isSimulating]);

  // Update rotations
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

  // Update zoom
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.minDistance = zoom;
      controlsRef.current.maxDistance = zoom * 2;
    }
  }, [zoom]);

  // Initialize scene
  useEffect(() => {
    initializeScene();

    return () => {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
      if (dataSimulatorRef.current) {
        dataSimulatorRef.current.disconnect();
      }
    };
  }, [initializeScene]);

  // Set up data simulation listeners
  useEffect(() => {
    if (!dataSimulatorRef.current) return;

    const handlePotsData = (data: string) => {
      try {
        const potData = JSON.parse(data);
        if (potData.src && Array.isArray(potData.src)) {
          potData.src.forEach((src: any) => {
            addPotPoint(src.x, src.y, src.z, src.E);
          });
        }
      } catch (error) {
        console.error('Error parsing pots data:', error);
      }
    };

    const handleTracksData = (data: string) => {
      try {
        const trackData = JSON.parse(data);
        if (trackData.src && Array.isArray(trackData.src)) {
          trackData.src.forEach((src: any) => {
            addTrackPoint(src.id, src.tag, src.x, src.y, src.z, src.activity);
          });
        }
      } catch (error) {
        console.error('Error parsing tracks data:', error);
      }
    };

    // Note: In a real implementation, you'd set up socket listeners here
    // For now, we'll use the data simulator's internal mechanisms

    return () => {
      // Cleanup listeners
    };
  }, [addPotPoint, addTrackPoint]);

  return (
    <Card className="card-professional">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-primary" />
          <h3 className="text-lg font-semibold">Integrated Sphere Visualizer</h3>
        </div>
        
        <div className="flex items-center gap-2">
          <Badge variant="outline">
            {pointsRef.current.length} Points
          </Badge>
          
          <Button
            variant={isSimulating ? "destructive" : "default"}
            size="sm"
            onClick={isSimulating ? stopSimulation : startSimulation}
          >
            {isSimulating ? <Pause className="w-4 h-4 mr-1" /> : <Play className="w-4 h-4 mr-1" />}
            {isSimulating ? 'Stop' : 'Start'} Simulation
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {/* 3D Visualization */}
        <div className="relative">
          <div 
            ref={mountRef} 
            className="rounded-lg overflow-hidden border border-border"
            style={{ width, height }}
          />
          
          {/* Overlay Controls */}
          <div className="absolute top-4 left-4 bg-card/90 backdrop-blur-sm p-4 rounded-lg border border-border space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="plot-pots" className="text-sm">Plot Potentials</Label>
                <Switch
                  id="plot-pots"
                  checked={plotPotsEnabled}
                  onCheckedChange={setPlotPotsEnabled}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <Label htmlFor="plot-tracks" className="text-sm">Plot Tracks</Label>
                <Switch
                  id="plot-tracks"
                  checked={plotTracksEnabled}
                  onCheckedChange={setPlotTracksEnabled}
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label className="text-sm">Mic Sensitivity: {micSensitivity}%</Label>
              <Slider
                value={[micSensitivity]}
                onValueChange={(value) => setMicSensitivity(value[0])}
                max={100}
                step={1}
                className="w-full"
              />
            </div>
          </div>

          <div className="absolute top-4 right-4 bg-card/90 backdrop-blur-sm p-4 rounded-lg border border-border space-y-3">
            <div className="space-y-2">
              <Label className="text-sm">Z Rotation: {zRotation}°</Label>
              <Slider
                value={[zRotation]}
                onValueChange={(value) => setZRotation(value[0])}
                max={360}
                step={1}
                className="w-full"
              />
            </div>
            
            <div className="space-y-2">
              <Label className="text-sm">X Rotation: {xRotation}°</Label>
              <Slider
                value={[xRotation]}
                onValueChange={(value) => setXRotation(value[0])}
                max={180}
                step={1}
                className="w-full"
              />
            </div>
            
            <div className="space-y-2">
              <Label className="text-sm">Zoom: {zoom}</Label>
              <Slider
                value={[zoom]}
                onValueChange={(value) => setZoom(value[0])}
                min={0.5}
                max={10}
                step={0.1}
                className="w-full"
              />
            </div>
          </div>

          <div className="absolute bottom-4 left-4 bg-card/90 backdrop-blur-sm p-3 rounded-lg border border-border">
            <div className="text-sm">
              <div className="font-medium mb-1">Legend</div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                  <span className="text-xs">Potentials (Energy-based color)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-green-500"></div>
                  <span className="text-xs">Tracks (ID-based color)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500"></div>
                  <span className="text-xs">Microphone</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Simulation Controls */}
        <div className="p-4 bg-muted/30 rounded-lg">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-sm">Simulation Speed (ms)</Label>
              <Slider
                value={[simulationSpeed]}
                onValueChange={(value) => setSpeed(value[0])}
                min={50}
                max={1000}
                step={50}
                className="w-full"
              />
              <div className="text-xs text-muted-foreground">
                {simulationSpeed}ms interval
              </div>
            </div>
            
            <div className="space-y-2">
              <Label className="text-sm">Data Source</Label>
              <div className="text-xs text-muted-foreground">
                Using JSON files: 1507250909_ChatakX1_pots.json & 1507250909_ChatakX1_tracks.json
              </div>
            </div>
            
            <div className="space-y-2">
              <Label className="text-sm">Map Integration</Label>
              <div className="text-xs text-muted-foreground">
                Google Maps satellite view as ground plane
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default IntegratedSphereVisualizer;
