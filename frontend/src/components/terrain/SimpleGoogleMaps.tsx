import { useEffect, useRef, useState } from 'react';
import { config } from '@/config/environment';

// Global flag to prevent multiple script loading
let isGoogleMapsLoading = false;
let googleMapsLoadPromise: Promise<void> | null = null;

// Helper function to generate consistent info window content
const generateInfoWindowContent = (mic: MicLocation) => {
  return `
    <div style="padding: 12px; font-family: Arial, sans-serif; min-width: 240px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
        <div style="font-weight: bold; color: #333;">${mic.name || 'Mic'} ${mic.id}</div>
        <div style="padding: 2px 8px; background: ${mic.online ? '#22c55e' : '#6b7280'}; color: white; border-radius: 9999px; font-size: 11px;">
          ${mic.online ? 'Online' : 'Offline'}
        </div>
      </div>
      <div style="font-size: 12px; color: #666; line-height: 1.5;">
        <div><strong>ID:</strong> ${mic.id || 'N/A'}</div>
        <div><strong>IP:</strong> ${mic.ip || 'N/A'}</div>
        <div><strong>Project:</strong> ${mic.projectName || 'N/A'}</div>
        <div><strong>Battery:</strong> ${mic.battery || 'N/A'}%</div>
        <div><strong>Signal:</strong> ${mic.signalStrength || 'N/A'}</div>
        <div><strong>Memory:</strong> ${mic.memory || 'N/A'}%</div>
        <div><strong>Record:</strong> ${mic.recordMin || 0}min | <strong>Pause:</strong> ${mic.pauseMin || 0}min</div>
        <div><strong>Schedule:</strong> ${mic.wakeTime || '00:00'} - ${mic.sleepTime || '00:00'}</div>
        ${mic.position ? 
          `<div><strong>Lat/Lng:</strong> ${mic.position.lat.toFixed(6)}, ${mic.position.lng.toFixed(6)}</div>
           <div style="color: #059669; font-weight: 500; margin-top: 4px;">✓ Positioned on map</div>` 
          : ''
        }
      </div>
    </div>
  `;
};



// Utility to create markers with fallback
const createMarker = (options: any, map: any) => {
  // Try to use AdvancedMarkerElement if available, fallback to Marker
  if ((window as any).google?.maps?.marker?.AdvancedMarkerElement) {
    try {
      return new (window as any).google.maps.marker.AdvancedMarkerElement({
        ...options,
        map
      });
    } catch (error) {
      console.warn('AdvancedMarkerElement failed, falling back to Marker:', error);
    }
  }
  
  // Fallback to regular Marker
  return new (window as any).google.maps.Marker({
    ...options,
    map
  });
};

interface MicLocation {
  id: string;
  position: { lat: number; lng: number };
  deployed: boolean;
  signalStrength: 'strong' | 'medium' | 'weak';
  showRange?: boolean;
  // Extended fields for info window
  name?: string;
  deviceId?: string;
  ip?: string;
  projectName?: string;
  recordMin?: string;
  pauseMin?: string;
  wakeTime?: string;
  sleepTime?: string;
  online?: boolean;
  lat?: number;
  lng?: number;
  battery?: string;
  memory?: string;
}

// interface TriangulationPoint {
//   ID: number;
//   Lat: number;
//   Long: number;
//   timestamp?: string;
//   displayUntil?: number;
// }

interface SimpleGoogleMapsProps {
  center: { lat: number; lng: number };
  onMapClick?: (position: { lat: number; lng: number }) => void;
  showCoverageZone?: boolean;
  coverageRadius?: number; // in meters
  micLocations?: MicLocation[];
  onMicPositionChange?: (micId: string, position: { lat: number; lng: number }) => void;
  onMicSelect?: (micId: string) => void;
  selectedMic?: string;
  showMicRanges?: boolean;
  micRange?: number; // in meters
  readOnly?: boolean; // Disable dragging and map interactions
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

const SimpleGoogleMaps: React.FC<SimpleGoogleMapsProps> = ({ 
  center, 
  onMapClick, 
  showCoverageZone = false, 
  coverageRadius = 30,
  micLocations = [],
  onMicPositionChange,
  onMicSelect,
  selectedMic,
  showMicRanges = false,
  micRange = 100,
  readOnly = false,
  triangulationPoints = [],      // Add this line
  showTriangulation = false       // Add this line
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  // Use 'any' for google types since google namespace is loaded dynamically
  const mapInstanceRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const micMarkersRef = useRef<Map<string, any>>(new Map());
  const micRangeCirclesRef = useRef<Map<string, any>>(new Map());
  const [currentZoom, setCurrentZoom] = useState(20);
  const [currentCenter, setCurrentCenter] = useState(center);
  const [isMapLoading, setIsMapLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const triangulationMarkersRef = useRef<Map<string, any>>(new Map());
  const triangulationCirclesRef = useRef<Map<string, any>>(new Map());

  useEffect(() => {
    if (!mapRef.current) return;

    // Check if Google Maps is already loaded
  if ((window as any).google && (window as any).google.maps) {
      initializeMap();
      return;
    }

    // If already loading, wait for it
  if (isGoogleMapsLoading && googleMapsLoadPromise) {
      googleMapsLoadPromise.then(initializeMap);
      return;
    }

    // Check if script is already in DOM
  const existingScript = document.querySelector('script[src*="maps.googleapis.com"]');
    if (existingScript) {
      // Wait for existing script to load
      existingScript.addEventListener('load', initializeMap);
      return () => {
        existingScript.removeEventListener('load', initializeMap);
      };
    }

    // Start loading Google Maps
    isGoogleMapsLoading = true;
    googleMapsLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${config.GOOGLE_MAPS_API_KEY}&libraries=places&loading=async`;
      script.async = true;
      script.defer = true;
      
      script.onload = () => {
        isGoogleMapsLoading = false;
        resolve();
      };
      script.onerror = () => {
        isGoogleMapsLoading = false;
        console.error('Failed to load Google Maps API');
        reject(new Error('Failed to load Google Maps API'));
      };

      document.head.appendChild(script);
    });

    googleMapsLoadPromise.then(initializeMap);

    function initializeMap() {
  if (mapRef.current && (window as any).google && (window as any).google.maps) {
        // Wait for the Maps library to be fully loaded
        let retryCount = 0;
        const maxRetries = 20; // 1 second max wait time
        
        const checkMapsReady = () => {
          if ((window as any).google.maps.Map && (window as any).google.maps.Marker && (window as any).google.maps.Circle) {
            try {
              const map = new (window as any).google.maps.Map(mapRef.current, {
                center: currentCenter,
                zoom: currentZoom,
                mapTypeId: 'satellite',
                // Disable interactions when readOnly is true
                draggable: !readOnly,
                zoomControl: !readOnly,
                scrollwheel: false, // Always disable scroll wheel zoom
                disableDoubleClickZoom: readOnly,
                gestureHandling: readOnly ? 'none' : 'auto'
              });
        
              // Store map instance for later use
              mapInstanceRef.current = map;
              setIsMapLoading(false);
              
              // Add zoom change listener to persist zoom level
              map.addListener('zoom_changed', () => {
                setCurrentZoom(map.getZoom() || 20);
              });
              
              // Add center change listener to persist center
              map.addListener('center_changed', () => {
                const newCenter = map.getCenter();
                if (newCenter) {
                  setCurrentCenter({
                    lat: newCenter.lat(),
                    lng: newCenter.lng()
                  });
                }
              });

              // Add custom Ctrl+scroll wheel zoom functionality
              if (!readOnly) {
                const mapContainer = mapRef.current;
                if (mapContainer) {
                  mapContainer.addEventListener('wheel', (event) => {
                    // Only allow zoom if Ctrl key is pressed
                    if (event.ctrlKey) {
                      event.preventDefault();
                      const currentZoom = map.getZoom() || 20;
                      const delta = event.deltaY > 0 ? -1 : 1;
                      const newZoom = Math.max(1, Math.min(21, currentZoom + delta));
                      map.setZoom(newZoom);
                    }
                  }, { passive: false });
                }
              }

              // Add base camp marker
              createMarker({
                position: center,
                title: 'Base Camp',
                icon: {
                  path: (window as any).google.maps.SymbolPath.CIRCLE,
                  scale: 12,
                  fillColor: '#3b82f6',
                  fillOpacity: 1,
                  strokeColor: '#ffffff',
                  strokeWeight: 3
                }
              }, map);

              // Add coverage zone circle if enabled
              if (showCoverageZone) {
                circleRef.current = new (window as any).google.maps.Circle({
                  strokeColor: '#3b82f6',
                  strokeOpacity: 0.8,
                  strokeWeight: 2,
                  fillColor: '#3b82f6',
                  fillOpacity: 0.15,
                  map,
                  center: center,
                  radius: coverageRadius
                });
              }

              // Add click listener (only if not readOnly)
              if (onMapClick && !readOnly) {
                map.addListener('click', (event: any) => {
                  if (event.latLng) {
                    onMapClick({
                      lat: event.latLng.lat(),
                      lng: event.latLng.lng()
                    });
                  }
                });
              }

        // Add mic markers
  micLocations.forEach(mic => {
          // Validate position before creating marker
          if (!mic.position || typeof mic.position.lat !== 'number' || typeof mic.position.lng !== 'number') {
            console.warn(`Invalid position for mic ${mic.id}:`, mic.position);
            return;
          }

          const marker = createMarker({
            position: mic.position,
            title: `${mic.id} - ${mic.signalStrength} signal`,
            icon: {
              path: (window as any).google.maps.SymbolPath.CIRCLE,
              scale: 8,
              fillColor: mic.signalStrength === 'strong' ? '#00ff00' : 
                        mic.signalStrength === 'medium' ? '#ffff00' : '#ff0000',
              fillOpacity: 1,
              strokeColor: '#ffffff',
              strokeWeight: 2
            },
            draggable: !readOnly
          }, map);

      // Create info window for hover tooltip (match available mic connections card)
      const infoWindow = new (window as any).google.maps.InfoWindow({
        content: generateInfoWindowContent(mic)
      });          // Add hover listeners for tooltip
          marker.addListener('mouseover', () => {
            infoWindow.open(map, marker);
          });

          marker.addListener('mouseout', () => {
            infoWindow.close();
          });

          // Add click listener for mic selection
          marker.addListener('click', () => {
            if (onMicSelect) {
              onMicSelect(mic.id);
            }
          });

          // Add drag listener for mic position change (only if not readOnly)
          if (!readOnly) {
            marker.addListener('dragend', () => {
              const newPosition = marker.getPosition();
              if (newPosition && onMicPositionChange) {
                onMicPositionChange(mic.id, {
                  lat: newPosition.lat(),
                  lng: newPosition.lng()
                });
              }
            });
          }

          micMarkersRef.current.set(mic.id, marker);

          // Add mic range circle if enabled and mic has showRange true
          if (showMicRanges && mic.showRange !== false) {
            const rangeCircle = new (window as any).google.maps.Circle({
              strokeColor: '#00ff00',
              strokeOpacity: 0.8,
              strokeWeight: 2,
              fillColor: '#00ff00',
              fillOpacity: 0.15,
              map,
              center: mic.position,
              radius: micRange
            });
            micRangeCirclesRef.current.set(mic.id, rangeCircle);
          }
        });
            } catch (error) {
              console.error('Error initializing Google Maps:', error);
              setMapError('Failed to initialize Google Maps');
              setIsMapLoading(false);
            }
          } else {
            retryCount++;
            if (retryCount < maxRetries) {
              // Retry after a short delay if Maps library isn't ready
              setTimeout(checkMapsReady, 50);
            } else {
              console.error('Google Maps failed to load after maximum retries');
              setMapError('Google Maps failed to load');
              setIsMapLoading(false);
            }
          }
        };
        
        // Start checking for Maps readiness
        checkMapsReady();
      } else {
        console.error('Google Maps API not available');
        setMapError('Google Maps API not available');
        setIsMapLoading(false);
      }
    }

    return () => {
      // No cleanup needed for global script loading
    };
  }, [center, onMapClick, showCoverageZone, coverageRadius, micLocations, onMicPositionChange, onMicSelect, readOnly]);

  // Update map center when center prop changes (but preserve zoom)
  useEffect(() => {
  if (mapInstanceRef.current && (window as any).google) {
      // Only update center if it's significantly different (to avoid resetting user's zoom/pan)
      const currentMapCenter = mapInstanceRef.current.getCenter();
      if (currentMapCenter) {
        const currentLat = currentMapCenter.lat();
        const currentLng = currentMapCenter.lng();
        const distance = Math.sqrt(
          Math.pow(center.lat - currentLat, 2) + Math.pow(center.lng - currentLng, 2)
        );
        
        // Only update if the center has changed significantly (more than 0.001 degrees)
        if (distance > 0.001) {
          mapInstanceRef.current.setCenter(center);
          setCurrentCenter(center);
        }
      } else {
        // First time setup
        mapInstanceRef.current.setCenter(center);
        setCurrentCenter(center);
      }
    }
  }, [center]);

  // Update coverage zone when props change
  useEffect(() => {
  if (circleRef.current && (window as any).google) {
      if (showCoverageZone) {
        circleRef.current.setCenter(center);
        circleRef.current.setRadius(coverageRadius);
        circleRef.current.setMap(circleRef.current.getMap());
      } else {
        circleRef.current.setMap(null);
      }
    }
  }, [center, showCoverageZone, coverageRadius]);

  // Update mic markers when micLocations change
  useEffect(() => {
  if (!mapInstanceRef.current || !(window as any).google) return;

    // Clear existing mic markers and range circles
    micMarkersRef.current.forEach(marker => marker.setMap(null));
    micMarkersRef.current.clear();
    micRangeCirclesRef.current.forEach(circle => circle.setMap(null));
    micRangeCirclesRef.current.clear();

    // Add new mic markers
    micLocations.forEach(mic => {
      // Validate position before creating marker
      if (!mic.position || typeof mic.position.lat !== 'number' || typeof mic.position.lng !== 'number') {
        console.warn(`Invalid position for mic ${mic.id}:`, mic.position);
        return;
      }
      
      const marker = createMarker({
        position: mic.position,
        title: `${mic.id} - ${mic.signalStrength} signal`,
        icon: {
          path: (window as any).google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: mic.signalStrength === 'strong' ? '#00ff00' : 
                    mic.signalStrength === 'medium' ? '#ffff00' : '#ff0000',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2
        },
        draggable: !readOnly
      }, mapInstanceRef.current);

      // Create info window for hover tooltip
      const infoWindow = new (window as any).google.maps.InfoWindow({
        content: generateInfoWindowContent(mic)
      });

      // Add hover listeners for tooltip
      marker.addListener('mouseover', () => {
        infoWindow.open(mapInstanceRef.current, marker);
      });

      marker.addListener('mouseout', () => {
        infoWindow.close();
      });

      // Add click listener for mic selection
      marker.addListener('click', () => {
        if (onMicSelect) {
          onMicSelect(mic.id);
        }
      });

      // Add drag listener for mic position change (only if not readOnly)
      if (!readOnly) {
        marker.addListener('dragend', () => {
          const newPosition = marker.getPosition();
          if (newPosition && onMicPositionChange) {
            onMicPositionChange(mic.id, {
              lat: newPosition.lat(),
              lng: newPosition.lng()
            });
          }
        });
      }

      micMarkersRef.current.set(mic.id, marker);

      // Add mic range circle if enabled and mic has showRange true
      if (showMicRanges && mic.showRange !== false) {
  const rangeCircle = new (window as any).google.maps.Circle({
          strokeColor: '#00ff00',
          strokeOpacity: 0.8,
          strokeWeight: 2,
          fillColor: '#00ff00',
          fillOpacity: 0.15,
          map: mapInstanceRef.current,
          center: mic.position,
          radius: micRange
        });
        micRangeCirclesRef.current.set(mic.id, rangeCircle);
      }
    });
  }, [micLocations, onMicPositionChange, onMicSelect, showMicRanges, micRange]);

  // Highlight selected mic
  useEffect(() => {
  if (selectedMic && micMarkersRef.current.has(selectedMic) && (window as any).google) {
      const marker = micMarkersRef.current.get(selectedMic);
      if (marker) {
        marker.setIcon({
          path: (window as any).google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: '#00ffff',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 3
        });
      }
    }
  }, [selectedMic]);
  
  // Render triangulation points as animated marker
useEffect(() => {
  if (!mapInstanceRef.current || !(window as any).google || !triangulationPoints) return;

  triangulationMarkersRef.current.forEach(marker => marker.setMap(null));
  triangulationMarkersRef.current.clear();
  triangulationCirclesRef.current.forEach(circle => circle.setMap(null));
  triangulationCirclesRef.current.clear();

  if (!showTriangulation) return;

  triangulationPoints.forEach(point => {
    const now = Date.now();
    const timeRemaining = point.displayUntil ? point.displayUntil - now : 5000;
    const opacity = Math.max(0.2, Math.min(1, timeRemaining / 5000));

    const color = point.confidenceLevel === 'Strong' ? '#9333ea' : 
                 point.confidenceLevel === 'Medium' ? '#a855f7' : '#c084fc';

    const marker = new (window as any).google.maps.Marker({
      position: { lat: point.lat, lng: point.lng },
      map: mapInstanceRef.current,
      icon: {
        path: (window as any).google.maps.SymbolPath.CIRCLE,
        scale: 10,
        fillColor: color,
        fillOpacity: opacity,
        strokeColor: '#ffffff',
        strokeWeight: 2,
      },
      animation: (window as any).google.maps.Animation.DROP,
      zIndex: 1000,
      title: `Detection: ${point.comboID}`,
    });

    const accuracyCircle = new (window as any).google.maps.Circle({
      strokeColor: color,
      strokeOpacity: opacity * 0.8,
      strokeWeight: 2,
      fillColor: color,
      fillOpacity: opacity * 0.15,
      map: mapInstanceRef.current,
      center: { lat: point.lat, lng: point.lng },
      radius: point.radius,
    });

    const infoWindowContent = `
      <div style="font-family: Arial, sans-serif; min-width: 220px; padding: 8px;">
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
          <div style="color: #6b7280; margin-top: 8px;">
            ${new Date(point.timestamp).toLocaleTimeString()}
          </div>
        </div>
      </div>
    `;

    const infoWindow = new (window as any).google.maps.InfoWindow({
      content: infoWindowContent,
    });

    marker.addListener('click', () => {
      infoWindow.open(mapInstanceRef.current, marker);
    });

    triangulationMarkersRef.current.set(point.comboID, marker);
    triangulationCirclesRef.current.set(point.comboID, accuracyCircle);
  });
}, [triangulationPoints, showTriangulation]);
  return (
    <div className="relative w-full h-[800px] rounded-lg border-2 border-border">
      <div ref={mapRef} className="w-full h-full rounded-lg" />
      {isMapLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted/50 rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
            <p className="text-sm text-muted-foreground">Loading Google Maps...</p>
          </div>
        </div>
      )}
      
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-destructive/10 rounded-lg">
          <div className="text-center">
            <div className="text-destructive mb-2">⚠️</div>
            <p className="text-sm text-destructive font-medium">{mapError}</p>
            <p className="text-xs text-muted-foreground mt-1">Please check your internet connection and API key</p>
          </div>
        </div>
      )}
      
      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-card/90 backdrop-blur-sm p-3 rounded-lg border border-border">
        <div className="text-sm">
          <div className="font-medium mb-2">Legend</div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-500 border-2 border-white"></div>
              <span className="text-xs">Base Camp</span>
            </div>
            {showCoverageZone && (
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-blue-500/30 border border-blue-500"></div>
                <span className="text-xs">Wi-Fi Coverage ({coverageRadius}m)</span>
              </div>
            )}
            {micLocations.length > 0 && (
              <>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-green-500"></div>
                  <span className="text-xs">Strong Signal</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                  <span className="text-xs">Medium Signal</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500"></div>
                  <span className="text-xs">Weak Signal</span>
                </div>
                {showMicRanges && (
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-green-500/30 border border-green-500"></div>
                    <span className="text-xs">Mic Range ({micRange}m)</span>
                  </div>
                )}
                {selectedMic && (
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-cyan-500"></div>
                    <span className="text-xs">Selected Mic</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimpleGoogleMaps;
