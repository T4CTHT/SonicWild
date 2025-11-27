import { useEffect, useRef, useState } from 'react';
import { Loader } from '@googlemaps/js-api-loader';
import { config } from '@/config/environment';

interface GoogleMapsProps {
  center: { lat: number; lng: number };
  micLocations: Array<{
    id: string;
    position: { lat: number; lng: number };
    deployed: boolean;
    signalStrength: 'strong' | 'medium' | 'weak';
  }>;
  onMicPositionChange: (micId: string, position: { lat: number; lng: number }) => void;
  onMicSelect: (micId: string) => void;
  selectedMic?: string;
  onMapClick?: (position: { lat: number; lng: number }) => void;
}

const GoogleMaps: React.FC<GoogleMapsProps> = ({
  center,
  micLocations,
  onMicPositionChange,
  onMicSelect,
  selectedMic,
  onMapClick
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Map<string, google.maps.Marker>>(new Map());
  const baseCampMarkerRef = useRef<google.maps.Marker | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [containerReady, setContainerReady] = useState(false);

  useEffect(() => {
    if (!containerReady || !mapRef.current) {
      console.log('Waiting for container to be ready...');
      return;
    }

    const initMap = async () => {
      try {
        console.log('Initializing Google Maps with API key:', config.GOOGLE_MAPS_API_KEY ? 'Present' : 'Missing');
        
        console.log('Map container ready, dimensions:', {
          width: mapRef.current!.offsetWidth,
          height: mapRef.current!.offsetHeight
        });
        
        const loader = new Loader({
          apiKey: config.GOOGLE_MAPS_API_KEY,
          version: 'weekly',
          libraries: ['places']
        });

        console.log('Loading Maps library...');
        const { Map } = await loader.importLibrary('maps');
        console.log('Maps library loaded successfully');
        
        console.log('Creating map with center:', center);
        
        const map = new Map(mapRef.current!, {
          center,
          zoom: 15,
          mapTypeId: 'satellite',
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: true,
          zoomControl: true,
          styles: [
            {
              featureType: 'all',
              elementType: 'geometry.fill',
              stylers: [{ color: '#1a1a1a' }]
            },
            {
              featureType: 'water',
              elementType: 'geometry.fill',
              stylers: [{ color: '#2c5aa0' }]
            },
            {
              featureType: 'landscape',
              elementType: 'geometry.fill',
              stylers: [{ color: '#2d5016' }]
            }
          ]
        });
        
        console.log('Map created successfully');
        
        // Trigger a resize event to ensure the map renders properly
        setTimeout(() => {
          if (window.google && window.google.maps) {
            window.google.maps.event.trigger(map, 'resize');
            console.log('Map resize triggered');
          }
        }, 500);

        mapInstanceRef.current = map;
        
        // Add map click listener
        if (onMapClick) {
          map.addListener('click', (event: google.maps.MapMouseEvent) => {
            if (event.latLng) {
              const lat = event.latLng.lat();
              const lng = event.latLng.lng();
              onMapClick({ lat, lng });
            }
          });
        }
        
        setIsLoaded(true);
        console.log('Google Maps initialized successfully');
      } catch (err) {
        console.error('Error loading Google Maps:', err);
        setError(`Failed to load Google Maps: ${err.message || 'Unknown error'}`);
      }
    };

    initMap();
  }, [containerReady, center, onMapClick]);

  // Update map center when center prop changes
  useEffect(() => {
    if (mapInstanceRef.current && isLoaded) {
      mapInstanceRef.current.setCenter(center);
      
      // Add or update base camp marker
      if (baseCampMarkerRef.current) {
        baseCampMarkerRef.current.setMap(null);
      }
      
      baseCampMarkerRef.current = new google.maps.Marker({
        position: center,
        map: mapInstanceRef.current,
        title: 'Base Camp',
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: '#3b82f6',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 3
        },
        zIndex: 1000
      });
    }
  }, [center, isLoaded]);

  // Update markers when micLocations change
  useEffect(() => {
    if (!mapInstanceRef.current || !isLoaded) return;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current.clear();

    // Add new markers
    micLocations.forEach(mic => {
      const marker = new google.maps.Marker({
        position: mic.position,
        map: mapInstanceRef.current,
        title: mic.id,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: mic.signalStrength === 'strong' ? '#00ff00' : 
                    mic.signalStrength === 'medium' ? '#ffff00' : '#ff0000',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2
        },
        draggable: true
      });

      // Add click listener
      marker.addListener('click', () => {
        onMicSelect(mic.id);
      });

      // Add drag listener
      marker.addListener('dragend', () => {
        const newPosition = marker.getPosition();
        if (newPosition) {
          onMicPositionChange(mic.id, {
            lat: newPosition.lat(),
            lng: newPosition.lng()
          });
        }
      });

      markersRef.current.set(mic.id, marker);
    });
  }, [micLocations, isLoaded, onMicPositionChange, onMicSelect]);

  // Highlight selected mic
  useEffect(() => {
    if (selectedMic && markersRef.current.has(selectedMic)) {
      const marker = markersRef.current.get(selectedMic);
      if (marker) {
        marker.setIcon({
          path: google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: '#00ffff',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 3
        });
      }
    }
  }, [selectedMic]);

  if (error) {
    return (
      <div className="h-96 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <div className="text-red-500 mb-2">⚠️</div>
          <p>{error}</p>
          <p className="text-sm">Please check your Google Maps API key configuration</p>
          <div className="text-xs mt-2 space-y-1">
            <p>1. Add VITE_GOOGLE_MAPS_API_KEY to your .env file</p>
            <p>2. Enable "Maps JavaScript API" in Google Cloud Console</p>
            <p>3. Restrict API key to your domain</p>
            <p>4. Restart the development server</p>
          </div>
        </div>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="h-96 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
          <p>Loading Google Maps...</p>
        </div>
      </div>
    );
  }

  // Callback ref to ensure container is ready
  const setMapRef = (node: HTMLDivElement | null) => {
    mapRef.current = node;
    if (node) {
      setContainerReady(true);
      console.log('Map container ref set, dimensions:', {
        width: node.offsetWidth,
        height: node.offsetHeight
      });
    }
  };

  return (
    <div className="relative w-full">
      <div 
        ref={setMapRef} 
        className="w-full h-[600px] rounded-lg border-2 border-border"
        style={{ minHeight: '600px', minWidth: '100%' }}
      />
      <div className="absolute top-4 left-4 bg-card/90 backdrop-blur-sm p-3 rounded-lg border border-border">
        <div className="text-sm">
          <div className="font-medium mb-1">Legend</div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-500 border-2 border-white"></div>
              <span className="text-xs">Base Camp</span>
            </div>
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
          </div>
        </div>
      </div>
    </div>
  );
};

export default GoogleMaps;
