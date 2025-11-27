import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Slider } from '../ui/slider';
import { Switch } from '../ui/switch';

// Import Three.js and related libraries
declare global {
  interface Window {
    THREE: any;
    addPot_sphere: (x: number, y: number, z: number, E: number) => void;
    addTrack_sphere: (id: number, tag: string, x: number, y: number, z: number, activity: number) => void;
  }
}

interface SphereVisualizerProps {
  className?: string;
  lat?: number;
  lon?: number;
  zoom?: number;
  apiKey?: string;
}

const SphereVisualizer: React.FC<SphereVisualizerProps> = ({ 
  className, 
  lat = 12.950339, 
  lon = 77.688126, 
  zoom = 16, 
  apiKey = 'AIzaSyCAHGZKQBJFUsH9TjNUQ9TIrK78jhmnzQU' 
}) => {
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

    // Add Google Maps as ground plane (REPLACEMENT for the original ground plane)
    addGoogleMapPlane(scene, lat, lon, zoom, apiKey);

    // Ground plane (fallback) - EXACT COPY from sphere-plot.js but positioned below map
    const groundGeometry = new THREE.CircleGeometry(1.05, 32);
    const groundMaterial = new THREE.MeshBasicMaterial({ color: 0x328327, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.position.y = -0.02; // Position below the map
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
    animate();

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
  };

  // Google Maps ground plane function
  const addGoogleMapPlane = (scene: any, lat: number, lon: number, zoom: number, apiKey: string) => {
    const size = '1024x1024';
    const url = `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lon}&zoom=${zoom}&size=${size}&maptype=satellite&key=${apiKey}`;

    const loader = new THREE.TextureLoader();
    loader.load(url, (texture) => {
      // Fix texture wrapping and filtering
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      
      // Create geometry that matches the sphere's ground plane
      const geometry = new THREE.PlaneGeometry(2.1, 2.1); // Match the circle geometry size
      const material = new THREE.MeshBasicMaterial({ 
        map: texture, 
        side: THREE.DoubleSide,
        transparent: false,
        opacity: 1.0
      });
      
      const mapPlane = new THREE.Mesh(geometry, material);
      mapPlane.rotation.x = -Math.PI / 2; // Rotate to be horizontal
      mapPlane.position.y = -0.01; // Position at ground level

      scene.add(mapPlane);

      // Add mic marker at base camp
      const micGeometry = new THREE.SphereGeometry(0.05, 16, 16);
      const micMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
      const mic = new THREE.Mesh(micGeometry, micMaterial);
      mic.position.set(0, 0.01, 0);
      scene.add(mic);

      console.log('✅ Google Maps ground plane loaded successfully');
    }, undefined, (err) => {
      console.error('❌ Failed to load Google Map texture:', err);
    });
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

  return (
    <div className={`space-y-4 ${className}`}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
            3D Sphere Visualization
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* 3D Canvas */}
            <div 
              ref={containerRef} 
              className="w-full h-96 bg-gray-100 rounded-lg border-2 border-gray-200"
              style={{ minHeight: '400px' }}
            />
            
            {/* Controls - EXACT COPY from sphere-plot.js */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Plot Controls */}
              <div className="space-y-3">
                <h4 className="font-medium">Plot Controls</h4>
                <div className="flex items-center space-x-2">
                  <Switch
                    checked={plotPotsEnabled}
                    onCheckedChange={setPlotPotsEnabled}
                  />
                  <label className="text-sm">Plot Potentials</label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    checked={plotTracksEnabled}
                    onCheckedChange={setPlotTracksEnabled}
                  />
                  <label className="text-sm">Plot All Sources</label>
                </div>
                <div className="space-y-2">
                  <label className="text-sm">Mic Sensitivity: {micSensitivity}%</label>
                  <Slider
                    value={[micSensitivity]}
                    onValueChange={(value) => setMicSensitivity(value[0])}
                    max={50}
                    step={1}
                    className="w-full"
                  />
                </div>
              </div>

              {/* View Controls */}
              <div className="space-y-3">
                <h4 className="font-medium">View Controls</h4>
                <div className="space-y-2">
                  <label className="text-sm">Z Rotation: {zRotation}°</label>
                  <Slider
                    value={[zRotation]}
                    onValueChange={(value) => setZRotation(value[0])}
                    max={360}
                    step={1}
                    className="w-full"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm">X Rotation: {xRotation}°</label>
                  <Slider
                    value={[xRotation]}
                    onValueChange={(value) => setXRotation(value[0])}
                    max={90}
                    step={1}
                    className="w-full"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm">Zoom Level: {zoomLevel}x</label>
                  <Slider
                    value={[zoomLevel]}
                    onValueChange={(value) => setZoomLevel(value[0])}
                    min={1}
                    max={5}
                    step={0.5}
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SphereVisualizer;