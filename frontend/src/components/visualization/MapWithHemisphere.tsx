import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { config } from '@/config/environment';

interface MapWithHemisphereProps {
  baseCamp: { lat: number; lng: number };
  micLocations: Array<{
    id: string;
    position: { lat: number; lng: number };
    deployed: boolean;
    signalStrength: string;
    battery: number;
    memory: number;
    online: boolean;
  }>;
  wifiRange: number;
  onMicSelect?: (micId: string) => void;
  selectedMic?: string;
  tracks: any[];
  pots: any[];
  // 3D Visualization Controls
  zRotation?: number;
  xRotation?: number;
  zoom?: number;
  showAxes?: boolean;
  showWireframe?: boolean;
  hemisphereOpacity?: number;
  plotPotentials?: boolean;
  plotAllSources?: boolean;
  sensitivity?: number;
  lowerFreq?: number;
  upperFreq?: number;
}

const MapWithHemisphere: React.FC<MapWithHemisphereProps> = ({
  baseCamp,
  micLocations,
  wifiRange,
  onMicSelect,
  selectedMic,
  tracks,
  pots,
  // 3D Visualization Controls with defaults
  zRotation = 0,
  xRotation = 45,
  zoom = 1,
  showAxes = true,
  showWireframe = true,
  hemisphereOpacity = 0.7,
  plotPotentials = true,
  plotAllSources = false,
  sensitivity = 50,
  lowerFreq = 20,
  upperFreq = 20000
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const hemisphereOverlayRef = useRef<any>(null);
  const [isGoogleMapsLoaded, setIsGoogleMapsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);


  // Load Google Maps API
  useEffect(() => {
    const loadGoogleMaps = () => {
      if (window.google && window.google.maps && window.google.maps.OverlayView) {
        setIsGoogleMapsLoaded(true);
        return;
      }

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${config.GOOGLE_MAPS_API_KEY}&libraries=places&loading=async`;
      script.async = true;
      script.defer = true;
      
      script.onload = () => {
        // Add a small delay to ensure all Google Maps classes are loaded
        setTimeout(() => {
          if (window.google && window.google.maps && window.google.maps.OverlayView) {
            setIsGoogleMapsLoaded(true);
          } else {
            setError('Google Maps API not fully loaded');
          }
        }, 100);
      };
      
      script.onerror = () => {
        setError('Failed to load Google Maps API');
      };
      
      document.head.appendChild(script);
    };

    loadGoogleMaps();
  }, []);

  // Initialize Google Maps with hemisphere overlay
  useEffect(() => {
    if (!isGoogleMapsLoaded || !mapRef.current || !window.google || !window.google.maps) return;

    // Add a small delay to ensure Google Maps is fully loaded
    const initMap = () => {
      try {

      const map = new window.google.maps.Map(mapRef.current, {
        center: baseCamp,
        zoom: 18,
        mapTypeId: 'satellite',
        mapTypeControl: true,
        streetViewControl: false,
        fullscreenControl: true,
        zoomControl: true,
      });

      mapInstanceRef.current = map;

      // Add base camp marker using regular Marker (fallback for compatibility)
      const baseCampMarker = new window.google.maps.Marker({
        position: baseCamp,
        map: map,
        title: 'Base Camp',
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: '#4285F4',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        }
      });

      // Add Wi-Fi coverage circle
      new window.google.maps.Circle({
        strokeColor: '#4285F4',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: '#4285F4',
        fillOpacity: 0.1,
        map: map,
        center: baseCamp,
        radius: wifiRange,
      });

      // Add microphone markers using regular Marker (fallback for compatibility)
      micLocations.forEach(mic => {
        const markerColor = mic.signalStrength === 'strong' ? '#00FF00' : 
                           mic.signalStrength === 'medium' ? '#FFFF00' : '#FF0000';
        
        const marker = new window.google.maps.Marker({
          position: mic.position,
          map: map,
          title: `Mic ${mic.id}`,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 6,
            fillColor: markerColor,
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          }
        });

        if (onMicSelect) {
          marker.addListener('click', () => {
            onMicSelect(mic.id);
          });
        }
      });

      // Create a custom overlay class for the hemisphere based on sphere-plot.js
      class HemisphereOverlay extends window.google.maps.OverlayView {
        constructor(map, baseCamp, tracks, pots, controls) {
          super();
          this.map = map;
          this.baseCamp = baseCamp;
          this.tracks = tracks;
          this.pots = pots;
          this.controls = controls;
          this.div = null;
          this.scene = null;
          this.camera = null;
          this.renderer = null;
          this.unitGroup = null;
          this.hemisphere = null;
          this.points = [];
          this.trackColors = new Map();
          this.maxLifePot = 2;
          this.maxLifeTrack = 5;
        }

        onAdd() {
          // Create the div element
          this.div = document.createElement('div');
          this.div.style.position = 'absolute';
          this.div.style.width = '300px';
          this.div.style.height = '300px';
          this.div.style.pointerEvents = 'none';
          this.div.style.zIndex = '1000';
          this.div.style.transform = 'translate(-50%, -50%)';

          // Create Three.js scene
          this.scene = new THREE.Scene();
          this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
          this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            preserveDrawingBuffer: true
          });
          this.renderer.setSize(300, 300);
          this.renderer.setClearColor(0x000000, 0);
          this.div.appendChild(this.renderer.domElement);

          // Set camera position like in sphere-plot.js
          this.camera.position.set(0, 0, 2);

          // Create unit group for all elements (like in sphere-plot.js)
          this.unitGroup = new THREE.Group();
          this.scene.add(this.unitGroup);
          this.unitGroup.rotation.x = (-60 * Math.PI) / 180; // Default rotation

          // Create hemisphere (like in sphere-plot.js)
          const hemisphereGeometry = new THREE.SphereGeometry(1, 16, 16, 0, Math.PI, 0, Math.PI);
          const hemisphereMaterial = new THREE.MeshBasicMaterial({
            color: 0x0000ff,
            transparent: true,
            opacity: this.controls.hemisphereOpacity,
            wireframe: this.controls.showWireframe
          });
          this.hemisphere = new THREE.Mesh(hemisphereGeometry, hemisphereMaterial);
          this.unitGroup.add(this.hemisphere);

          // Ground plane removed - using Google Maps as ground plane instead

          // Add custom axes (like in sphere-plot.js)
          if (this.controls.showAxes) {
            this.addCustomAxes();
          }

          // Add lighting (like in sphere-plot.js)
          const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
          this.scene.add(ambientLight);

          const pointLight = new THREE.PointLight(0xffffff, 1);
          pointLight.position.set(5, 5, 5);
          this.scene.add(pointLight);

          // Animation loop
          let lastTime = 0;
          const animate = (timestamp) => {
            if (timestamp - lastTime > 16) { // ~60fps
              this.updatePoints();
              this.renderer.render(this.scene, this.camera);
              lastTime = timestamp;
            }
            requestAnimationFrame(animate);
          };
          animate(0);

          // Add the div to the map
          const panes = this.getPanes();
          panes.overlayLayer.appendChild(this.div);
        }

        addCustomAxes() {
          // X-axis (+x direction, red color)
          const xAxisMaterial = new THREE.LineBasicMaterial({ color: 0xff0000 });
          const xAxisGeometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(1.5, 0, 0),
          ]);
          const xAxis = new THREE.Line(xAxisGeometry, xAxisMaterial);
          this.unitGroup.add(xAxis);

          // Y-axis (+y direction only, green color)
          const yAxisMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00 });
          const yAxisGeometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, -1.5, 0),
          ]);
          const yAxis = new THREE.Line(yAxisGeometry, yAxisMaterial);
          this.unitGroup.add(yAxis);

          // Z-axis (+z direction, blue color)
          const zAxisMaterial = new THREE.LineBasicMaterial({ color: 0x0000ff });
          const zAxisGeometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, 1.5),
          ]);
          const zAxis = new THREE.Line(zAxisGeometry, zAxisMaterial);
          this.unitGroup.add(zAxis);
        }

        draw() {
          // Position the overlay at the base camp location
          const projection = this.getProjection();
          if (!projection) return;

          const baseCampLatLng = new window.google.maps.LatLng(this.baseCamp.lat, this.baseCamp.lng);
          const baseCampPoint = projection.fromLatLngToDivPixel(baseCampLatLng);

          if (baseCampPoint) {
            this.div.style.left = baseCampPoint.x + 'px';
            this.div.style.top = baseCampPoint.y + 'px';
          }
        }

        onRemove() {
          if (this.div && this.div.parentNode) {
            this.div.parentNode.removeChild(this.div);
          }
        }

        updateData(tracks, pots) {
          this.tracks = tracks;
          this.pots = pots;
          this.plotPoints();
        }

        updateControls(newControls) {
          this.controls = { ...this.controls, ...newControls };
          
          // Update hemisphere material
          if (this.hemisphere) {
            this.hemisphere.material.opacity = this.controls.hemisphereOpacity;
            this.hemisphere.material.wireframe = this.controls.showWireframe;
          }
          
          // Update unit group rotation (like in sphere-plot.js)
          if (this.unitGroup) {
            this.unitGroup.rotation.z = (this.controls.zRotation * Math.PI) / 180;
            this.unitGroup.rotation.x = -1 * (this.controls.xRotation * Math.PI) / 180;
          }
          
          // Update axes visibility
          if (this.scene) {
            const axes = this.scene.children.filter(child => child.type === 'Line');
            axes.forEach(axis => {
              axis.visible = this.controls.showAxes;
            });
          }
        }

        plotPoints() {
          if (!this.unitGroup) return;

          // Clear existing points
          this.points.forEach(point => {
            this.unitGroup.remove(point);
            point.geometry.dispose();
            point.material.dispose();
          });
          this.points = [];

          // Plot tracks (like addTrack_sphere in sphere-plot.js)
          this.tracks.forEach(track => {
            if (track.azimuth !== undefined && track.elevation !== undefined) {
              this.addTrack(track.id || 'track', track.tag || '', track.azimuth, track.elevation, track.activity || 1);
            }
          });

          // Plot pots (like addPot_sphere in sphere-plot.js)
          this.pots.forEach(pot => {
            if (pot.azimuth !== undefined && pot.elevation !== undefined) {
              this.addPot(pot.azimuth, pot.elevation, pot.E || 0.5);
            }
          });
        }

        addPot(azimuth, elevation, E) {
          if (!this.controls.plotPotentials || E < this.controls.sensitivity / 100) return;

          // Limit points to avoid performance issues
          if (this.points.length >= 300) {
            const oldestPoint = this.points.shift();
            this.unitGroup.remove(oldestPoint);
            oldestPoint.geometry.dispose();
            oldestPoint.material.dispose();
          }

          // Convert spherical to Cartesian coordinates
          const phi = (90 - elevation) * (Math.PI / 180);
          const theta = azimuth * (Math.PI / 180);
          const x = Math.sin(phi) * Math.cos(theta);
          const y = Math.sin(phi) * Math.sin(theta);
          const z = Math.cos(phi);

          // Calculate color based on E (like in sphere-plot.js)
          const normalizedE = Math.min(1, Math.max(0, E));
          const r = Math.round(100 * normalizedE);
          const g = 0;
          const b = Math.round(300 * (1 - normalizedE));
          const color = (r << 16) | (g << 8) | b;

          const size = 0.015;
          const geometry = new THREE.SphereGeometry(size, 16, 16);
          const material = new THREE.MeshBasicMaterial({ color });
          const point = new THREE.Mesh(geometry, material);
          point.position.set(x, y, z);
          point.life = this.maxLifePot;
          point.createdAt = Date.now();
          this.points.push(point);
          this.unitGroup.add(point);
        }

        addTrack(id, tag, azimuth, elevation, activity) {
          if (!this.controls.plotAllSources) return;

          // Limit points to avoid performance issues
          if (this.points.length >= 500) {
            const oldestPoint = this.points.shift();
            this.unitGroup.remove(oldestPoint);
            oldestPoint.geometry.dispose();
            oldestPoint.material.dispose();
          }

          // Generate or get color for this track ID
          if (!this.trackColors.has(id)) {
            const newColor = this.generateRandomColor();
            this.trackColors.set(id, newColor);
          }
          const color = this.trackColors.get(id);

          // Convert spherical to Cartesian coordinates
          const phi = (90 - elevation) * (Math.PI / 180);
          const theta = azimuth * (Math.PI / 180);
          const x = Math.sin(phi) * Math.cos(theta);
          const y = Math.sin(phi) * Math.sin(theta);
          const z = Math.cos(phi);

          const size = 0.05;
          const geometry = new THREE.SphereGeometry(size, 16, 16);
          const material = new THREE.MeshBasicMaterial({ color });
          const point = new THREE.Mesh(geometry, material);
          point.position.set(x, y, z);
          point.life = this.maxLifeTrack;
          point.createdAt = Date.now();
          this.points.push(point);
          this.unitGroup.add(point);
        }

        generateRandomColor() {
          const r = Math.floor(Math.random() * 256);
          const g = Math.floor(Math.random() * 256);
          const b = Math.floor(Math.random() * 256);
          return (r << 16) | (g << 8) | b;
        }

        updatePoints() {
          // Update point lifetimes and remove expired points
          this.points = this.points.filter(point => {
            point.life -= 0.016; // Assuming 60fps
            if (point.life <= 0) {
              this.unitGroup.remove(point);
              point.geometry.dispose();
              point.material.dispose();
              return false;
            }
            return true;
          });
        }
      }

      // Create and add the hemisphere overlay
      const controls = {
        zRotation,
        xRotation,
        zoom,
        showAxes,
        showWireframe,
        hemisphereOpacity,
        plotPotentials,
        plotAllSources,
        sensitivity,
        lowerFreq,
        upperFreq
      };
      const hemisphereOverlay = new HemisphereOverlay(map, baseCamp, tracks, pots, controls);
      hemisphereOverlay.setMap(map);
      hemisphereOverlayRef.current = hemisphereOverlay;

      // Cleanup function
      return () => {
        if (hemisphereOverlay) {
          hemisphereOverlay.setMap(null);
        }
      };

      } catch (error) {
        console.error('Error initializing map with hemisphere:', error);
        setError('Failed to initialize map');
      }
    };

    // Add a small delay to ensure Google Maps is fully loaded
    const timeoutId = setTimeout(initMap, 100);
    
    return () => {
      clearTimeout(timeoutId);
    };
  }, [isGoogleMapsLoaded, baseCamp, micLocations, wifiRange, onMicSelect, selectedMic]);

  // Update points when tracks or pots change
  useEffect(() => {
    if (hemisphereOverlayRef.current && hemisphereOverlayRef.current.updateData) {
      hemisphereOverlayRef.current.updateData(tracks, pots);
    }
  }, [tracks, pots]);

  // Update controls when they change
  useEffect(() => {
    if (hemisphereOverlayRef.current && hemisphereOverlayRef.current.updateControls) {
      const newControls = {
        zRotation,
        xRotation,
        zoom,
        showAxes,
        showWireframe,
        hemisphereOpacity,
        plotPotentials,
        plotAllSources,
        sensitivity,
        lowerFreq,
        upperFreq
      };
      hemisphereOverlayRef.current.updateControls(newControls);
    }
  }, [zRotation, xRotation, zoom, showAxes, showWireframe, hemisphereOpacity, plotPotentials, plotAllSources, sensitivity, lowerFreq, upperFreq]);

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="text-red-500 text-lg font-semibold mb-2">Error</div>
          <div className="text-gray-600">{error}</div>
        </div>
      </div>
    );
  }

  if (!isGoogleMapsLoaded) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2"></div>
          <div className="text-gray-600">Loading Google Maps...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full" style={{ minHeight: '600px', height: '100%' }}>
      <div ref={mapRef} className="w-full h-full" style={{ minHeight: '600px', height: '100%' }} />
    </div>
  );
};

export default MapWithHemisphere;
