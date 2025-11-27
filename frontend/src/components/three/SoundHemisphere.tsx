import { useEffect, useRef } from "react";
import * as THREE from "three";

interface TrackData {
  id: string;
  tag: string;
  x: number;
  y: number;
  z: number;
  activity: number;
}

interface PotData {
  x: number;
  y: number;
  z: number;
  E: number;
}

interface SoundHemisphereProps {
  width?: number;
  height?: number;
  sensitivity?: number;
  zRotation?: number;
  xRotation?: number;
  zoom?: number;
  tracks?: TrackData[];
  pots?: PotData[];
}

const SoundHemisphere = ({
  width = 600,
  height = 400,
  sensitivity = 0.5,
  zRotation = 0,
  xRotation = 45,
  zoom = 1,
  tracks = [],
  pots = [],
}: SoundHemisphereProps) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene>();
  const rendererRef = useRef<THREE.WebGLRenderer>();
  const cameraRef = useRef<THREE.PerspectiveCamera>();
  const hemisphereRef = useRef<THREE.Mesh>();
  const soundPointsRef = useRef<THREE.Group>();

  useEffect(() => {
    if (!mountRef.current) return;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0b0f);
    sceneRef.current = scene;

    // Camera setup
    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    camera.position.set(0, 2, 4);
    cameraRef.current = camera;

    // Renderer setup
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setClearColor(0x0a0b0f);
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Hemisphere geometry
    const hemisphereGeometry = new THREE.SphereGeometry(2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const hemisphereMaterial = new THREE.MeshBasicMaterial({
      color: 0x1a4b8c,
      transparent: true,
      opacity: 0.3,
      wireframe: true,
    });
    const hemisphere = new THREE.Mesh(hemisphereGeometry, hemisphereMaterial);
    scene.add(hemisphere);
    hemisphereRef.current = hemisphere;

    // Add grid
    const gridHelper = new THREE.PolarGridHelper(2, 8, 4, 64, 0x333333, 0x333333);
    gridHelper.rotateX(Math.PI / 2);
    scene.add(gridHelper);

    // Add direction labels as simple sprites
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#ffffff';
      context.font = '20px Arial';
      context.textAlign = 'center';
    }

    const directions = [
      { text: "N", position: [0, 0.1, 2] },
      { text: "E", position: [2, 0.1, 0] },
      { text: "S", position: [0, 0.1, -2] },
      { text: "W", position: [-2, 0.1, 0] },
      { text: "UP", position: [0, 2.2, 0] },
    ];

    directions.forEach(direction => {
      if (context) {
        context.clearRect(0, 0, 64, 64);
        context.fillText(direction.text, 32, 40);
        
        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.position.set(direction.position[0], direction.position[1], direction.position[2]);
        sprite.scale.set(0.5, 0.5, 1);
        scene.add(sprite);
      }
    });

    // Create sound points group
    const soundPoints = new THREE.Group();
    scene.add(soundPoints);
    soundPointsRef.current = soundPoints;

    // Function to add sound points from real data
    const addSoundPoints = () => {
      // Clear existing points
      soundPoints.clear();
      
      // Add tracks (larger points with random colors per ID)
      tracks.forEach(track => {
        const pointGeometry = new THREE.SphereGeometry(0.08, 8, 8);
        const color = new THREE.Color().setHSL(Math.random(), 0.8, 0.6);
        const pointMaterial = new THREE.MeshBasicMaterial({ color });
        
        const point = new THREE.Mesh(pointGeometry, pointMaterial);
        const radius = 1.8;
        
        // Convert track coordinates to sphere position
        const theta = Math.atan2(track.z, track.x);
        const phi = Math.acos(track.y / Math.sqrt(track.x * track.x + track.y * track.y + track.z * track.z));
        
        point.position.set(
          radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta)
        );
        
        // Add activity-based scaling
        point.scale.setScalar(1 + track.activity * 0.5);
        
        soundPoints.add(point);
      });
      
      // Add pots (smaller points with color based on energy)
      pots.forEach(pot => {
        const pointGeometry = new THREE.SphereGeometry(0.03, 6, 6);
        const energy = Math.min(pot.E, 1); // Normalize energy
        const color = new THREE.Color().setHSL(0.6, 1, energy * 0.8); // Blue to white based on energy
        const pointMaterial = new THREE.MeshBasicMaterial({ color });
        
        const point = new THREE.Mesh(pointGeometry, pointMaterial);
        const radius = 1.8;
        
        // Convert pot coordinates to sphere position
        const theta = Math.atan2(pot.z, pot.x);
        const phi = Math.acos(pot.y / Math.sqrt(pot.x * pot.x + pot.y * pot.y + pot.z * pot.z));
        
        point.position.set(
          radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta)
        );
        
        soundPoints.add(point);
      });
    };
    
    // Initial sound points
    addSoundPoints();

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(1, 1, 1);
    scene.add(directionalLight);

    // Animation loop
    const animate = () => {
      requestAnimationFrame(animate);

      // Rotate sound points slightly
      if (soundPointsRef.current) {
        soundPointsRef.current.rotation.y += 0.005;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [width, height]);

  // Update camera position based on controls
  useEffect(() => {
    if (cameraRef.current) {
      const distance = 4 / zoom;
      const x = distance * Math.sin((xRotation * Math.PI) / 180) * Math.cos((zRotation * Math.PI) / 180);
      const y = distance * Math.cos((xRotation * Math.PI) / 180);
      const z = distance * Math.sin((xRotation * Math.PI) / 180) * Math.sin((zRotation * Math.PI) / 180);
      
      cameraRef.current.position.set(x, y, z);
      cameraRef.current.lookAt(0, 0, 0);
    }
  }, [xRotation, zRotation, zoom]);

  // Update sound points when tracks or pots data changes
  useEffect(() => {
    if (soundPointsRef.current) {
      // Clear existing points
      soundPointsRef.current.clear();
      
      // Add tracks (larger points with random colors per ID)
      tracks.forEach(track => {
        const pointGeometry = new THREE.SphereGeometry(0.08, 8, 8);
        const color = new THREE.Color().setHSL(Math.random(), 0.8, 0.6);
        const pointMaterial = new THREE.MeshBasicMaterial({ color });
        
        const point = new THREE.Mesh(pointGeometry, pointMaterial);
        const radius = 1.8;
        
        // Convert track coordinates to sphere position
        const theta = Math.atan2(track.z, track.x);
        const phi = Math.acos(track.y / Math.sqrt(track.x * track.x + track.y * track.y + track.z * track.z));
        
        point.position.set(
          radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta)
        );
        
        // Add activity-based scaling
        point.scale.setScalar(1 + track.activity * 0.5);
        
        soundPointsRef.current.add(point);
      });
      
      // Add pots (smaller points with color based on energy)
      pots.forEach(pot => {
        const pointGeometry = new THREE.SphereGeometry(0.03, 6, 6);
        const energy = Math.min(pot.E, 1); // Normalize energy
        const color = new THREE.Color().setHSL(0.6, 1, energy * 0.8); // Blue to white based on energy
        const pointMaterial = new THREE.MeshBasicMaterial({ color });
        
        const point = new THREE.Mesh(pointGeometry, pointMaterial);
        const radius = 1.8;
        
        // Convert pot coordinates to sphere position
        const theta = Math.atan2(pot.z, pot.x);
        const phi = Math.acos(pot.y / Math.sqrt(pot.x * pot.x + pot.y * pot.y + pot.z * pot.z));
        
        point.position.set(
          radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta)
        );
        
        soundPointsRef.current.add(point);
      });
    }
  }, [tracks, pots]);

  return <div ref={mountRef} className="rounded-lg overflow-hidden border border-border" />;
};

export default SoundHemisphere;