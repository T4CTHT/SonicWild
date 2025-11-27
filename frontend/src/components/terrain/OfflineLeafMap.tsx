import { useEffect, useRef, useState } from 'react';
import * as React from 'react';


interface OfflineLeafletMapProps {
  center: { lat: number; lng: number };
  onMapClick: (location: { lat: number; lng: number }) => void;
  micLocations?: Array<{
    id: string;
    position: { lat: number; lng: number };
    deployed: boolean;
    signalStrength: 'strong' | 'medium' | 'weak';
    showRange?: boolean;
  }>;
  onMicPositionChange?: (micId: string, position: { lat: number; lng: number }) => void;
  onMicSelect?: (micId: string) => void;
  selectedMic?: string;
  showCoverageZone?: boolean;
  coverageRadius?: number;
  showMicRanges?: boolean;
  micRange?: number;
  triangulationPoints?: Array<{
    comboID: string;
    lat: number;
    lng: number;
    timestamp: number;
    status: 'SuperWinner' | 'Winner' | 'Candidate';
    coherence: number;
    stdDevRelMag: number;
    radius: number;
    confidenceLevel: 'Strong' | 'Medium' | 'Weak';
    originIP: string;
    displayUntil?: number;
  }>;
  showTriangulation?: boolean;
}

// IndexedDB helper for storing tiles
class TileStorage {
  private dbName = 'OfflineMapTiles';
  private storeName = 'tiles';
  private db: IDBDatabase | null = null;

  async init() {
    return new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'key' });
        }
      };
    });
  }

  async saveTile(key: string, blob: Blob) {
    if (!this.db) await this.init();
    
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.put({ key, blob, timestamp: Date.now() });
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getTile(key: string): Promise<Blob | null> {
    if (!this.db) await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.get(key);
      
      request.onsuccess = () => {
        const result = request.result;
        resolve(result ? result.blob : null);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getAllKeys(): Promise<string[]> {
    if (!this.db) await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.getAllKeys();
      
      request.onsuccess = () => resolve(request.result as string[]);
      request.onerror = () => reject(request.error);
    });
  }

  async clearAll() {
    if (!this.db) await this.init();
    
    return new Promise<void>((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.clear();
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getStorageSize(): Promise<number> {
    if (!this.db) await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.getAll();
      
      request.onsuccess = () => {
        const items = request.result;
        let totalSize = 0;
        items.forEach((item: any) => {
          if (item.blob) {
            totalSize += item.blob.size;
          }
        });
        resolve(totalSize);
      };
      request.onerror = () => reject(request.error);
    });
  }
}

const tileStorage = new TileStorage();

const OfflineLeafletMap = ({ 
  center, 
  onMapClick,
  micLocations = [],
  onMicPositionChange,
  onMicSelect,
  selectedMic,
  showCoverageZone = false,
  coverageRadius = 30,
  showMicRanges = false,
  micRange = 100,
  triangulationPoints = [],      // Add this line
  showTriangulation = false       // Add this line
}: OfflineLeafletMapProps) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<Map<string, any>>(new Map());
  const baseCampMarkerRef = useRef<any>(null);
  const coverageCircleRef = useRef<any>(null);
  const micRangeCirclesRef = useRef<Map<string, any>>(new Map());
  const layersRef = useRef<any>({});
  const rectangleRef = useRef<any>(null);
  const triangulationMarkersRef = useRef<Map<string, any>>(new Map());
  const triangulationCirclesRef = useRef<Map<string, any>>(new Map());
  
  const [isSatellite, setIsSatellite] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showDownloader, setShowDownloader] = useState(false);
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [selectedBounds, setSelectedBounds] = useState<any>(null);
  const [estimatedSize, setEstimatedSize] = useState<string>('');
  const [estimatedTiles, setEstimatedTiles] = useState<number>(0);
  const [offlineMode, setOfflineMode] = useState(false);
  const [cachedTileCount, setCachedTileCount] = useState(0);
  const [storageSize, setStorageSize] = useState<string>('0 MB');

  useEffect(() => {
    // Initialize tile storage
    tileStorage.init().then(() => {
      updateStorageInfo();
    });

    // Load Leaflet CSS
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    // Load Leaflet JS
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = initMap;
    document.body.appendChild(script);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const updateStorageInfo = async () => {
    const keys = await tileStorage.getAllKeys();
    setCachedTileCount(keys.length);
    
    const size = await tileStorage.getStorageSize();
    const sizeMB = (size / (1024 * 1024)).toFixed(2);
    setStorageSize(`${sizeMB} MB`);
  };

  const createOfflineTileLayer = (urlTemplate: string, options: any) => {
    const L = (window as any).L;
    
    const OfflineTileLayer = L.TileLayer.extend({
      createTile: function(coords: any, done: any) {
        const tile = document.createElement('img');
        const url = this.getTileUrl(coords);
        const key = `${coords.z}-${coords.x}-${coords.y}`;
        
        if (offlineMode) {
          tileStorage.getTile(key).then(blob => {
            if (blob) {
              tile.src = URL.createObjectURL(blob);
              done(null, tile);
            } else {
              tile.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
              done(null, tile);
            }
          });
        } else {
          tile.crossOrigin = 'anonymous';
          tile.onload = () => done(null, tile);
          tile.onerror = () => done(new Error('Tile load error'), tile);
          tile.src = url;
        }
        
        return tile;
      }
    });
    
    return new OfflineTileLayer(urlTemplate, options);
  };

  const initMap = () => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const L = (window as any).L;
    
    const map = L.map(mapRef.current).setView([center.lat, center.lng], 19);
    mapInstanceRef.current = map;

    const satelliteLayer = createOfflineTileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 19
      }
    );

    const labelsLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Labels &copy; Esri',
      maxZoom: 19
    });

    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    });

    layersRef.current = {
      satellite: satelliteLayer,
      labels: labelsLayer,
      osm: osmLayer
    };

    osmLayer.addTo(map);

    const baseCampIcon = L.divIcon({
      className: 'custom-base-camp-marker',
      html: `<div style="
        width: 24px;
        height: 24px;
        background-color: #3b82f6;
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
      "></div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    baseCampMarkerRef.current = L.marker([center.lat, center.lng], { icon: baseCampIcon })
      .addTo(map)
      .bindPopup('<b>Base Camp</b>');

    map.on('click', (e: any) => {
      onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    updateMicMarkers();
    
    setTimeout(() => {
      updateCoverageZone();
    }, 100);
  };

  const startDrawing = () => {
    if (!mapInstanceRef.current) return;
    
    const L = (window as any).L;
    const map = mapInstanceRef.current;
    
    setIsDrawingMode(true);
    setShowDownloader(false); // Close modal when drawing starts
    map.dragging.disable();
    
    let startLatLng: any = null;
    
    const onMouseDown = (e: any) => {
      startLatLng = e.latlng;
      
      if (rectangleRef.current) {
        map.removeLayer(rectangleRef.current);
      }
      
      rectangleRef.current = L.rectangle([startLatLng, startLatLng], {
        color: '#3b82f6',
        weight: 2,
        fillOpacity: 0.2
      }).addTo(map);
    };
    
    const onMouseMove = (e: any) => {
      if (startLatLng && rectangleRef.current) {
        rectangleRef.current.setBounds([startLatLng, e.latlng]);
      }
    };
    
    const onMouseUp = (e: any) => {
      if (startLatLng) {
        const bounds = L.latLngBounds(startLatLng, e.latlng);
        setSelectedBounds(bounds);
        calculateEstimate(bounds);
        
        map.off('mousedown', onMouseDown);
        map.off('mousemove', onMouseMove);
        map.off('mouseup', onMouseUp);
        map.dragging.enable();
        setIsDrawingMode(false);
        
        // Show the download dialog again with estimates
        setShowDownloader(true);
      }
    };
    
    map.on('mousedown', onMouseDown);
    map.on('mousemove', onMouseMove);
    map.on('mouseup', onMouseUp);
  };

  const calculateEstimate = (bounds: any) => {
    const minZoom = 15;
    const maxZoom = 19;
    let totalTiles = 0;
    
    for (let z = minZoom; z <= maxZoom; z++) {
      const nwTile = latLngToTile(bounds.getNorthWest().lat, bounds.getNorthWest().lng, z);
      const seTile = latLngToTile(bounds.getSouthEast().lat, bounds.getSouthEast().lng, z);
      
      const tilesX = Math.abs(seTile.x - nwTile.x) + 1;
      const tilesY = Math.abs(seTile.y - nwTile.y) + 1;
      
      totalTiles += tilesX * tilesY;
    }
    
    setEstimatedTiles(totalTiles);
    const estimatedMB = (totalTiles * 15) / 1024;
    setEstimatedSize(`${estimatedMB.toFixed(2)} MB`);
  };

  const latLngToTile = (lat: number, lng: number, zoom: number) => {
    const x = Math.floor((lng + 180) / 360 * Math.pow(2, zoom));
    const y = Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, zoom));
    return { x, y };
  };

  const downloadRegion = async () => {
    if (!selectedBounds) return;
    
    setIsDownloading(true);
    setDownloadProgress(0);
    
    const minZoom = 15;
    const maxZoom = 19;
    let downloaded = 0;
    
    for (let z = minZoom; z <= maxZoom; z++) {
      const nwTile = latLngToTile(selectedBounds.getNorthWest().lat, selectedBounds.getNorthWest().lng, z);
      const seTile = latLngToTile(selectedBounds.getSouthEast().lat, selectedBounds.getSouthEast().lng, z);
      
      const minX = Math.min(nwTile.x, seTile.x);
      const maxX = Math.max(nwTile.x, seTile.x);
      const minY = Math.min(nwTile.y, seTile.y);
      const maxY = Math.max(nwTile.y, seTile.y);
      
      for (let x = minX; x <= maxX; x++) {
        for (let y = minY; y <= maxY; y++) {
          const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
          const key = `${z}-${x}-${y}`;
          
          try {
            const response = await fetch(url);
            const blob = await response.blob();
            await tileStorage.saveTile(key, blob);
            
            downloaded++;
            setDownloadProgress(Math.round((downloaded / estimatedTiles) * 100));
            
            // Small delay to avoid overwhelming the server
            if (downloaded % 10 === 0) {
              await new Promise(resolve => setTimeout(resolve, 100));
            }
          } catch (error) {
            console.error('Error downloading tile:', error);
          }
        }
      }
    }
    
    setIsDownloading(false);
    setDownloadProgress(100);
    await updateStorageInfo();
    
    setTimeout(() => {
      setShowDownloader(false);
      setDownloadProgress(0);
      if (rectangleRef.current && mapInstanceRef.current) {
        mapInstanceRef.current.removeLayer(rectangleRef.current);
        rectangleRef.current = null;
      }
      setSelectedBounds(null);
    }, 2000);
  };

  const clearCache = async () => {
    if (confirm('Are you sure you want to clear all cached map tiles?')) {
      await tileStorage.clearAll();
      await updateStorageInfo();
      alert('Cache cleared successfully!');
    }
  };

  const updateCoverageZone = () => {
    if (!mapInstanceRef.current) return;
    
    const L = (window as any).L;
    
    if (coverageCircleRef.current) {
      mapInstanceRef.current.removeLayer(coverageCircleRef.current);
      coverageCircleRef.current = null;
    }

    if (showCoverageZone && coverageRadius > 0) {
      coverageCircleRef.current = L.circle([center.lat, center.lng], {
        radius: coverageRadius,
        color: '#3b82f6',
        fillColor: '#3b82f6',
        fillOpacity: 0.15,
        weight: 2,
        dashArray: '5, 5'
      }).addTo(mapInstanceRef.current);
    }
  };

  const updateMicMarkers = () => {
    if (!mapInstanceRef.current) return;
    
    const L = (window as any).L;

    markersRef.current.forEach(marker => marker.remove());
    markersRef.current.clear();

    micRangeCirclesRef.current.forEach(circle => circle.remove());
    micRangeCirclesRef.current.clear();

    micLocations.forEach(mic => {
      const color = mic.signalStrength === 'strong' ? '#22c55e' : 
                   mic.signalStrength === 'medium' ? '#eab308' : '#ef4444';
      
      const isSelected = selectedMic === mic.id;

      const micIcon = L.divIcon({
        className: 'custom-mic-marker',
        html: `<div style="
          width: ${isSelected ? '20px' : '16px'};
          height: ${isSelected ? '20px' : '16px'};
          background-color: ${color};
          border: ${isSelected ? '3px' : '2px'} solid white;
          border-radius: 50%;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          cursor: move;
        "></div>`,
        iconSize: [isSelected ? 20 : 16, isSelected ? 20 : 16],
        iconAnchor: [isSelected ? 10 : 8, isSelected ? 10 : 8]
      });

      const marker = L.marker([mic.position.lat, mic.position.lng], {
        icon: micIcon,
        draggable: true
      }).addTo(mapInstanceRef.current);

      marker.bindPopup(`<b>${mic.id}</b><br/>Signal: ${mic.signalStrength}`);

      marker.on('dragend', (e: any) => {
        const newPos = e.target.getLatLng();
        if (onMicPositionChange) {
          onMicPositionChange(mic.id, { lat: newPos.lat, lng: newPos.lng });
        }
      });

      marker.on('click', () => {
        if (onMicSelect) {
          onMicSelect(mic.id);
        }
      });

      markersRef.current.set(mic.id, marker);

      if (showMicRanges && mic.showRange !== false) {
        const rangeCircle = L.circle([mic.position.lat, mic.position.lng], {
          radius: micRange,
          color: color,
          fillColor: color,
          fillOpacity: 0.1,
          weight: 1,
          dashArray: '3, 3'
        }).addTo(mapInstanceRef.current);

        micRangeCirclesRef.current.set(mic.id, rangeCircle);
      }
    });
  };

  useEffect(() => {
    if (mapInstanceRef.current && baseCampMarkerRef.current) {
      const newLatLng = [center.lat, center.lng];
      mapInstanceRef.current.setView(newLatLng, mapInstanceRef.current.getZoom());
      baseCampMarkerRef.current.setLatLng(newLatLng);
      updateCoverageZone();
    }
  }, [center.lat, center.lng]);

  useEffect(() => {
    updateCoverageZone();
  }, [showCoverageZone, coverageRadius]);

  useEffect(() => {
    updateMicMarkers();
  }, [micLocations, selectedMic, showMicRanges, micRange]);

  useEffect(() => {
    if (mapInstanceRef.current) {
      const map = mapInstanceRef.current;
      
      // Update click handler based on drawing mode
      map.off('click');
      map.on('click', (e: any) => {
        if (!isDrawingMode) {
          onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
        }
      });
    }
  }, [isDrawingMode]);

  useEffect(() => {
    if (mapInstanceRef.current && layersRef.current.satellite) {
      const map = mapInstanceRef.current;
      if (isSatellite) {
        map.removeLayer(layersRef.current.satellite);
        map.addLayer(layersRef.current.satellite);
      }
    }
  }, [offlineMode]);

  useEffect(() => {
  if (!mapInstanceRef.current || !triangulationPoints) return;
  
  const L = (window as any).L;

  // Clear existing triangulation markers
  triangulationMarkersRef.current.forEach(marker => marker.remove());
  triangulationMarkersRef.current.clear();
  triangulationCirclesRef.current.forEach(circle => circle.remove());
  triangulationCirclesRef.current.clear();

  if (!showTriangulation) return;

  triangulationPoints.forEach(point => {
    const now = Date.now();
    const timeRemaining = point.displayUntil ? point.displayUntil - now : 5000;
    const opacity = Math.max(0.2, Math.min(1, timeRemaining / 5000));

    const color = point.confidenceLevel === 'Strong' ? '#9333ea' : 
                 point.confidenceLevel === 'Medium' ? '#a855f7' : '#c084fc';

    const triangulationIcon = L.divIcon({
      className: 'custom-triangulation-marker',
      html: `
        <div style="
          width: 20px;
          height: 20px;
          background-color: ${color};
          border: 3px solid white;
          border-radius: 50%;
          box-shadow: 0 0 10px ${color}, 0 2px 8px rgba(0,0,0,0.3);
          opacity: ${opacity};
          animation: pulse 2s infinite;
        "></div>
        <style>
          @keyframes pulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.2); }
          }
        </style>
      `,
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });

    const marker = L.marker([point.lat, point.lng], {
      icon: triangulationIcon,
      zIndexOffset: 1000
    }).addTo(mapInstanceRef.current);

    const accuracyCircle = L.circle([point.lat, point.lng], {
      radius: point.radius,
      color: color,
      fillColor: color,
      fillOpacity: opacity * 0.15,
      weight: 2,
      dashArray: '5, 5'
    }).addTo(mapInstanceRef.current);

    const popupContent = `
      <div style="font-family: Arial, sans-serif; min-width: 200px;">
        <div style="font-weight: bold; color: ${color}; margin-bottom: 8px;">
          🎯 Triangulated Detection
        </div>
        <div style="font-size: 12px; line-height: 1.6;">
          <div><strong>Combo ID:</strong> ${point.comboID}</div>
          <div><strong>Status:</strong> ${point.status}</div>
          <div><strong>Confidence:</strong> ${point.confidenceLevel}</div>
          <div><strong>Coherence:</strong> ${(point.coherence * 100).toFixed(1)}%</div>
          <div><strong>Accuracy:</strong> ±${point.radius.toFixed(1)}m</div>
          <div><strong>Location:</strong><br/>${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}</div>
          <div><strong>Origin:</strong> ${point.originIP}</div>
          <div style="color: #6b7280; margin-top: 8px; font-style: italic;">
            ${new Date(point.timestamp).toLocaleTimeString()}
          </div>
        </div>
      </div>
    `;

    marker.bindPopup(popupContent);

    triangulationMarkersRef.current.set(point.comboID, marker);
    triangulationCirclesRef.current.set(point.comboID, accuracyCircle);
  });
}, [triangulationPoints, showTriangulation]);

  return (
    <div className="relative">
      <div 
        ref={mapRef} 
        className="w-full h-[500px] rounded-lg border border-gray-300"
        style={{ zIndex: 0, cursor: isDrawingMode ? 'crosshair' : 'default' }}
      />
      
      <MapControls 
        isSatellite={isSatellite}
        setIsSatellite={setIsSatellite}
        showLabels={showLabels}
        setShowLabels={setShowLabels}
        layersRef={layersRef}
        mapInstanceRef={mapInstanceRef}
        onDownloadClick={() => setShowDownloader(true)}
        offlineMode={offlineMode}
        setOfflineMode={setOfflineMode}
        cachedTileCount={cachedTileCount}
      />

      {showDownloader && (
        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-20 rounded-lg">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">Download Map Region</h3>
            
            {!isDownloading && downloadProgress === 0 && (
              <>
                {!selectedBounds ? (
                  <>
                    <p className="text-gray-700 mb-4">
                      Click "Start Drawing" and then draw a rectangle on the map to select the area you want to download for offline use.
                    </p>
                    <div className="bg-blue-50 border border-blue-200 rounded p-3 mb-4">
                      <p className="text-sm text-blue-800">
                        💡 Tip: The modal will close automatically. Draw your selection area on the map.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={startDrawing}
                        disabled={isDrawingMode}
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded disabled:bg-gray-400"
                      >
                        Start Drawing
                      </button>
                      <button
                        onClick={() => setShowDownloader(false)}
                        className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mb-4">
                      <div className="bg-green-50 border border-green-200 rounded p-3 mb-3">
                        <p className="text-sm text-green-800 font-medium">
                          ✓ Area selected successfully!
                        </p>
                      </div>
                      <div className="flex justify-between mb-2">
                        <span className="text-gray-700">Estimated tiles:</span>
                        <span className="font-semibold">{estimatedTiles.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between mb-2">
                        <span className="text-gray-700">Estimated size:</span>
                        <span className="font-semibold">{estimatedSize}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-700">Zoom levels:</span>
                        <span className="font-semibold">15-19</span>
                      </div>
                    </div>
                    
                    <div className="bg-yellow-50 border border-yellow-200 rounded p-3 mb-4">
                      <p className="text-sm text-yellow-800">
                        ⚠️ This will download {estimatedTiles} tiles. Large downloads may take several minutes.
                      </p>
                    </div>
                    
                    <div className="flex gap-2">
                      <button
                        onClick={downloadRegion}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded"
                      >
                        Start Download
                      </button>
                      <button
                        onClick={() => {
                          setShowDownloader(false);
                          setSelectedBounds(null);
                          if (rectangleRef.current && mapInstanceRef.current) {
                            mapInstanceRef.current.removeLayer(rectangleRef.current);
                            rectangleRef.current = null;
                          }
                        }}
                        className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {isDownloading && (
              <>
                <p className="text-gray-700 mb-4">Downloading map tiles...</p>
                <div className="w-full bg-gray-200 rounded-full h-6 mb-4">
                  <div
                    className="bg-blue-600 h-6 rounded-full transition-all duration-300 flex items-center justify-center text-white text-sm font-medium"
                    style={{ width: `${downloadProgress}%` }}
                  >
                    {downloadProgress}%
                  </div>
                </div>
                <p className="text-sm text-gray-600 text-center">
                  Please keep this window open...
                </p>
              </>
            )}

            {downloadProgress === 100 && !isDownloading && (
              <>
                <div className="text-center mb-4">
                  <div className="text-5xl mb-2">✅</div>
                  <p className="text-green-700 font-semibold">Download Complete!</p>
                  <p className="text-sm text-gray-600 mt-2">
                    You can now use this area offline
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <StorageInfo 
        storageSize={storageSize}
        cachedTileCount={cachedTileCount}
        onClearCache={clearCache}
      />
    </div>
  );
};

interface MapControlsProps {
  isSatellite: boolean;
  setIsSatellite: (val: boolean) => void;
  showLabels: boolean;
  setShowLabels: (val: boolean) => void;
  layersRef: React.MutableRefObject<any>;
  mapInstanceRef: React.MutableRefObject<any>;
  onDownloadClick: () => void;
  offlineMode: boolean;
  setOfflineMode: (val: boolean) => void;
  cachedTileCount: number;
}

const MapControls = ({ 
  isSatellite, 
  setIsSatellite, 
  showLabels, 
  setShowLabels,
  layersRef,
  mapInstanceRef,
  onDownloadClick,
  offlineMode,
  setOfflineMode,
  cachedTileCount
}: MapControlsProps) => {
  const toggleMapType = () => {
    const map = mapInstanceRef.current;
    const layers = layersRef.current;
    
    if (!map || !layers) return;

    if (isSatellite) {
      map.removeLayer(layers.satellite);
      if (showLabels) {
        map.removeLayer(layers.labels);
      }
      map.addLayer(layers.osm);
      setIsSatellite(false);
    } else {
      map.removeLayer(layers.osm);
      map.addLayer(layers.satellite);
      if (showLabels) {
        map.addLayer(layers.labels);
      }
      setIsSatellite(true);
    }
  };

  const toggleLabels = () => {
    const map = mapInstanceRef.current;
    const layers = layersRef.current;
    
    if (!map || !layers || !isSatellite) return;

    if (showLabels) {
      map.removeLayer(layers.labels);
      setShowLabels(false);
    } else {
      map.addLayer(layers.labels);
      setShowLabels(true);
    }
  };

  return (
    <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
      <button
        onClick={toggleMapType}
        className="bg-white hover:bg-gray-50 text-gray-800 font-medium py-2 px-4 rounded-lg shadow-md border border-gray-300 transition-all duration-200 flex items-center gap-2"
      >
        {isSatellite ? (
          <>
            <span>🗺️</span>
            <span>Map</span>
          </>
        ) : (
          <>
            <span>🛰️</span>
            <span>Satellite</span>
          </>
        )}
      </button>
      
      {isSatellite && (
        <button
          onClick={toggleLabels}
          className="bg-white hover:bg-gray-50 text-gray-800 font-medium py-2 px-4 rounded-lg shadow-md border border-gray-300 transition-all duration-200 flex items-center gap-2 text-sm"
        >
          <span>{showLabels ? '🏷️' : '🚫'}</span>
          <span>Labels</span>
        </button>
      )}

      {isSatellite && (
        <button
          onClick={onDownloadClick}
          className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg shadow-md border border-green-700 transition-all duration-200 flex items-center gap-2"
        >
          <span>📥</span>
          <span>Download Area</span>
        </button>
      )}

      {cachedTileCount > 0 && isSatellite && (
        <button
          onClick={() => setOfflineMode(!offlineMode)}
          className={`${
            offlineMode 
              ? 'bg-orange-600 hover:bg-orange-700 border-orange-700' 
              : 'bg-white hover:bg-gray-50 border-gray-300'
          } ${offlineMode ? 'text-white' : 'text-gray-800'} font-medium py-2 px-4 rounded-lg shadow-md border transition-all duration-200 flex items-center gap-2 text-sm`}
        >
          <span>{offlineMode ? '📴' : '🌐'}</span>
          <span>{offlineMode ? 'Downloaded' : 'Live'}</span>
        </button>
      )}
    </div>
  );
};

interface StorageInfoProps {
  storageSize: string;
  cachedTileCount: number;
  onClearCache: () => void;
}

const StorageInfo = ({ storageSize, cachedTileCount, onClearCache }: StorageInfoProps) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (cachedTileCount === 0) return null;

  return (
    <div className="absolute bottom-4 left-4 z-10">
      {!isExpanded ? (
        <button
          onClick={() => setIsExpanded(true)}
          className="bg-white hover:bg-gray-50 text-gray-800 font-medium py-2 px-4 rounded-lg shadow-md border border-gray-300 transition-all duration-200 flex items-center gap-2 text-sm"
        >
          <span>💾</span>
          <span>{cachedTileCount.toLocaleString()} tiles</span>
        </button>
      ) : (
        <div className="bg-white rounded-lg shadow-lg border border-gray-300 p-4 min-w-64">
          <div className="flex justify-between items-start mb-3">
            <h4 className="font-semibold text-gray-800">Offline Storage</h4>
            <button
              onClick={() => setIsExpanded(false)}
              className="text-gray-500 hover:text-gray-700"
            >
              ✕
            </button>
          </div>
          
          <div className="space-y-2 mb-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Cached tiles:</span>
              <span className="font-medium">{cachedTileCount.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Storage used:</span>
              <span className="font-medium">{storageSize}</span>
            </div>
          </div>
          
          <button
            onClick={onClearCache}
            className="w-full bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded transition-all duration-200 text-sm"
          >
            Clear Cache
          </button>
        </div>
      )}
    </div>
  );
};

export default OfflineLeafletMap;