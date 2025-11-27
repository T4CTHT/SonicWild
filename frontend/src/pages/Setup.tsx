import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SimpleGoogleMaps from "@/components/terrain/SimpleGoogleMaps";
import { useDeviceManagement } from "@/hooks/useDeviceManagement";
import { useDevice } from "@/contexts/DeviceContext";
import { apiService } from "@/services/api";
import OfflineLeafletMap from "@/components/terrain/OfflineLeafMap";
import { 
  MapPin, 
  Radio, 
  CheckCircle, 
  ArrowRight,
  Satellite,
  Volume2,
  Loader2,
  AlertTriangle,
  Wifi,
  WifiOff,
  Battery,
  HardDrive,
  Settings,
  Play,
  Pause,
  Square,
  Navigation,
  Target,
  Zap,
  FolderOpen,
  Save,
  Trash2
} from "lucide-react";

const Setup = () => {
  // On mount, read connectedDevices from localStorage and set micLocations
  useEffect(() => {
    const localConnectedDevices = localStorage.getItem('connectedDevices');
    console.log('[Setup] localStorage.connectedDevices:', localConnectedDevices);
    if (localConnectedDevices) {
      try {
        const parsedDevices = JSON.parse(localConnectedDevices);
        console.log('[Setup] Parsed connectedDevices:', parsedDevices);
        if (Array.isArray(parsedDevices) && parsedDevices.length > 0) {
          setConnectedDevices(parsedDevices);
          const deviceMicLocations = parsedDevices.map((device, index) => {
            let signalStrength: 'strong' | 'medium' | 'weak' = 'medium';
            const signal = (device.signal?.toLowerCase?.() || 'medium');
            if (signal.includes('strong') || signal.includes('high')) signalStrength = 'strong';
            else if (signal.includes('weak') || signal.includes('low')) signalStrength = 'weak';
            // Ensure IP is set from device.ip, fallback to 'N/A' if missing
            return {
              id: String(device.config?.device_id || `MA-${String(index + 1).padStart(3, '0')}`),
              lat: 0,
              lng: 0,
              deployed: false,
              signalStrength,
              battery: device.battery !== undefined ? String(device.battery) : '',
              memory: device.memory !== undefined ? String(device.memory) : '',
              online: true,
              showRange: true,
              selected: false,
              ip: device.ip ? String(device.ip) : 'N/A',
              deviceId: device.config?.device_id ? String(device.config.device_id) : '',
              projectName: device.config?.project_name ? String(device.config.project_name) : '',
              recordMin: device.config?.record !== undefined ? String(device.config.record) : '',
              pauseMin: device.config?.pause !== undefined ? String(device.config.pause) : '',
              wakeTime: device.config?.wake ? String(device.config.wake) : '',
              sleepTime: device.config?.sleep ? String(device.config.sleep) : '',
              name: `Mic ${device.config?.device_id ? String(device.config.device_id) : String(index + 1)}`
            };
          });
          console.log('[Setup] deviceMicLocations to set:', deviceMicLocations);
          setMicLocations(deviceMicLocations);
        } else {
          console.log('[Setup] No connected devices found in parsedDevices array.');
        }
      } catch (e) {
        console.error('[Setup] Error parsing connectedDevices from localStorage:', e);
      }
    } else {
      console.log('[Setup] No connectedDevices found in localStorage.');
    }
  }, []);
  const navigate = useNavigate();
  const { globalSettings, connectDevices, isConnecting, connectionError, updateSettings, runCommand, stopCommand, isCommandRunning, isConnected, connectedDevices: hookConnectedDevices, loadConnectionState, saveConnectionState } = useDeviceManagement();
  const { connectedDevice, deviceSettings, isConnected: deviceConnected } = useDevice();
  const [currentStep, setCurrentStep] = useState(1);
  const [baseLocation, setBaseLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsDetectionFailed, setGpsDetectionFailed] = useState(false);
  const [microphoneCount, setMicrophoneCount] = useState(3);
  const [setupComplete, setSetupComplete] = useState(false);  
  // Removed project dependency
  // Removed connectionData state - using default credentials for auto-connection
  const [micLocations, setMicLocations] = useState<Array<{
    id: string, 
    lat: number, 
    lng: number, 
    deployed: boolean,
    signalStrength: 'strong' | 'medium' | 'weak',
    battery: string,
    memory: string,
    online: boolean,
    showRange: boolean,
    selected?: boolean,
    // Device-specific data
    ip?: string,
    deviceId?: string,
    projectName?: string,
    recordMin?: string,
    pauseMin?: string,
    wakeTime?: string,
    sleepTime?: string,
    name?: string
  }>>([]);
  const [connectedDevices, setConnectedDevices] = useState<any[]>([]);
  const [wifiRange, setWifiRange] = useState(30); // meters
  const [showWifiCoverage, setShowWifiCoverage] = useState(true);
  const [micRange, setMicRange] = useState(100); // meters - default mic range
  const [showMicRanges, setShowMicRanges] = useState(true);
  const [selectedMic, setSelectedMic] = useState<string>('');
  const [useOfflineMap, setUseOfflineMap] = useState(false);
  
  // Step completion tracking
  const [stepCompleted, setStepCompleted] = useState<{[key: number]: boolean}>({});
  const [recordingSettings, setRecordingSettings] = useState({
    wakeTime: '07:00',
    sleepTime: '20:00',
    recordMin: 30,
    pauseMin: 5
  });
  const [editingDevice, setEditingDevice] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<any>(null);
  const [showCompletionPopup, setShowCompletionPopup] = useState(false);
  const [referenceMic, setReferenceMic] = useState<string | null>(null);
  
  // Project Management State
  const [projectName, setProjectName] = useState('');
  const [selectedProjectToLoad, setSelectedProjectToLoad] = useState<string>('');
  const [savedProjects, setSavedProjects] = useState<Array<{
    id: string;
    name: string;
    savedAt: string;
    micCount: number;
    wifiRange: number;
    micRange: number;
    data: any;
  }>>([]);

  // Load saved projects on component mount
  useEffect(() => {
    const savedProjectsData = localStorage.getItem('savedProjects');
    if (savedProjectsData) {
      setSavedProjects(JSON.parse(savedProjectsData));
    }

    // Restore current work-in-progress state
    const workInProgress = localStorage.getItem('setupWorkInProgress');
    if (workInProgress) {
      try {
        const data = JSON.parse(workInProgress);
        console.log('Restoring work in progress:', data);
        
        if (data.baseLocation) setBaseLocation(data.baseLocation);
        if (data.currentStep) setCurrentStep(data.currentStep);
        if (data.wifiRange) setWifiRange(data.wifiRange);
        if (data.micRange) setMicRange(data.micRange);
        if (data.showWifiCoverage !== undefined) setShowWifiCoverage(data.showWifiCoverage);
        if (data.showMicRanges !== undefined) setShowMicRanges(data.showMicRanges);
        if (data.micLocations) setMicLocations(data.micLocations);
        if (data.referenceMic) setReferenceMic(data.referenceMic);
        if (data.recordingSettings) setRecordingSettings(data.recordingSettings);
        if (data.selectedMic) setSelectedMic(data.selectedMic);
        if (data.useOfflineMap !== undefined) setUseOfflineMap(data.useOfflineMap);
        
        console.log('Work in progress restored successfully');
      } catch (e) {
        console.error('Error restoring work in progress:', e);
      }
    }

  }, []);

  // Auto-redirect to Live Monitoring after 3 seconds
  useEffect(() => {
    if (showCompletionPopup) {
      const timer = setTimeout(() => {
        window.location.href = '/live';
      }, 3000);
      
      return () => clearTimeout(timer);
    }
  }, [showCompletionPopup]);

  // Project Management Functions
  const saveProject = () => {
    if (!projectName.trim()) {
      console.log('Project name is empty');
      return;
    }

    const existingProjectIndex = savedProjects.findIndex(p => p.name === projectName.trim());

    const projectData = {
      id: Date.now().toString(),
      name: projectName.trim(),
      savedAt: new Date().toISOString(),
      micCount: micLocations.filter(mic => mic.selected).length,
      wifiRange,
      micRange,
      data: {
        baseLocation,
        micLocations,
        wifiRange,
        micRange,
        referenceMic,
        recordingSettings,
        connectedDevices
      }
    };

    console.log(existingProjectIndex >= 0 ? 'Updating project:' : 'Saving new project:', projectData);
    
    let updatedProjects;
    if (existingProjectIndex >= 0) {
      // Update existing project
      updatedProjects = [...savedProjects];
      updatedProjects[existingProjectIndex] = projectData;
      alert(`Project "${projectData.name}" updated successfully!`);
    } else {
      // Add new project
      updatedProjects = [...savedProjects, projectData];
      alert(`Project "${projectData.name}" saved successfully!`);
    }
    
    setSavedProjects(updatedProjects);
    localStorage.setItem('savedProjects', JSON.stringify(updatedProjects));
    
    console.log(existingProjectIndex >= 0 ? 'Project updated successfully' : 'Project saved successfully:', projectData.name);

  };

  const loadProjectData = (project: any) => {
    if (!project) return;

    const { data } = project;
    
    // Load all project data
    if (data.baseLocation) setBaseLocation(data.baseLocation);
    if (data.micLocations) setMicLocations(data.micLocations);
    if (data.wifiRange) setWifiRange(data.wifiRange);
    if (data.micRange) setMicRange(data.micRange);
    if (data.referenceMic) setReferenceMic(data.referenceMic);
    if (data.recordingSettings) setRecordingSettings(data.recordingSettings);
    if (data.connectedDevices) setConnectedDevices(data.connectedDevices);

    setProjectName(project.name);

    // Move to step 3 if we have mic locations
    if (data.micLocations && data.micLocations.length > 0) {
      setCurrentStep(2);
    } else if (data.baseLocation) {
      setCurrentStep(1);
    }

    console.log('Project loaded:', project.name);
  };

  const loadProject = () => {
    if (!selectedProjectToLoad) return;

    const project = savedProjects.find(p => p.id === selectedProjectToLoad);
    if (!project) return;

    loadProjectData(project);
    setSelectedProjectToLoad('');
  };

  const deleteProject = (projectId: string) => {
    const updatedProjects = savedProjects.filter(p => p.id !== projectId);
    setSavedProjects(updatedProjects);
    localStorage.setItem('savedProjects', JSON.stringify(updatedProjects));
    console.log('Project deleted:', projectId);
  };

  const steps = [
    { id: 1, title: "Base Camp & Coverage Setup", icon: MapPin },
    { id: 2, title: "Mic Placement", icon: Target }
  ];

  const progress = (currentStep / steps.length) * 100;

  // Calculate distance between two points using Haversine formula
  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371000; // Earth's radius in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // Calculate signal strength based on distance from base camp
  const getSignalStrength = (distance: number): 'strong' | 'medium' | 'weak' => {
    // Use the actual wifiRange state
    if (distance <= wifiRange * 0.3) return 'strong';  // Within 30% of Wi-Fi range
    if (distance <= wifiRange * 0.7) return 'medium';  // Within 70% of Wi-Fi range
    if (distance <= wifiRange) return 'medium';        // Within Wi-Fi range - show as medium, not red
    return 'weak'; // Outside Wi-Fi range - only show red if truly outside
  };

  // Auto-generate mic positions within Wi-Fi range
const generateMicPositions = () => {
  if (!baseLocation) return;

  const maxRadius = wifiRange * 0.7;
  const radiusInDegrees = maxRadius / 111000;

  console.log(`Generating ${microphoneCount} mics within ${maxRadius}m of base camp`);

  const newMicLocations = micLocations.map((mic, i) => {
    const angle = (i * 2 * Math.PI) / microphoneCount;
    const lat = baseLocation.lat + radiusInDegrees * Math.cos(angle);
    const lng = baseLocation.lng + radiusInDegrees * Math.sin(angle);

    const distance = calculateDistance(baseLocation.lat, baseLocation.lng, lat, lng);
    const signalStrength = getSignalStrength(distance);

    console.log(`Mic ${mic.id}: distance=${distance.toFixed(1)}m, signal=${signalStrength}`);

    return {
      ...mic,
      lat,
      lng,
      signalStrength
    };
  });
    
    setMicLocations(newMicLocations);
    // Don't auto-advance - let user manually proceed
    console.log('Mic positions generated. User can now review and proceed manually.');
  };

  const nextStep = () => {
    if (currentStep < steps.length) {
      setCurrentStep(currentStep + 1);
    } else {
      // Setup is complete - save actual values to project
      handleSetupComplete();
    }
  };

  // Load connection state on component mount
  useEffect(() => {
    loadConnectionState();
  }, [loadConnectionState]);

  // Update local state when hook state changes
  // Removed useEffect that sets micLocations from hookConnectedDevices. Now only localStorage is used for micLocations.



  // Update mic status when devices connect
  useEffect(() => {
    if (globalSettings) {
      setMicLocations(prev => prev.map(mic => ({
        ...mic,
        online: true,
        signalStrength: 'strong' as const
      })));
    }
  }, [globalSettings]);

  // Debug: Log when baseLocation changes
  useEffect(() => {
    console.log('Base location changed:', baseLocation);
  }, [baseLocation]);

  // Track wifi range changes for step completion
  useEffect(() => {
    if (baseLocation && wifiRange > 0) {
      setStepCompleted(prev => ({ ...prev, 1: true }));
    }
  }, [baseLocation, wifiRange]);

  // Auto-detect GPS location on component mount
  useEffect(() => {
    const autoDetectGPS = () => {
      if (navigator.geolocation) {
        console.log('Auto-detecting GPS location...');
        navigator.geolocation.getCurrentPosition(
          (position) => {
            console.log('GPS location detected:', position.coords);
            handleLocationSet({
              lat: position.coords.latitude,
              lng: position.coords.longitude
            });
          },
          (error) => {
            console.error('GPS Auto-detection failed:', error);
            setGpsDetectionFailed(true);
            console.log('GPS auto-detection failed, user can click on map instead');
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 300000 // 5 minutes
          }
        );
      } else {
        console.log('GPS not available, user can click on map instead');
      }
    };

    // Only auto-detect if no base location is set yet
    if (!baseLocation) {
      autoDetectGPS();
    }
  }, []); // Run only once on mount


  const handleLocationSet = (location: { lat: number; lng: number }) => {
    console.log('Setting base location:', location);
    setBaseLocation(location);
    setGpsDetectionFailed(false); // Reset failure state when location is set
    // Only mark step 1 as complete if both location and wifi range are set
    if (wifiRange > 0) {
      setStepCompleted(prev => ({ ...prev, 1: true }));
    }
  };

  // Manual GPS retry function
  const retryGPSDetection = () => {
    setGpsDetectionFailed(false);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          handleLocationSet({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.error('GPS Retry failed:', error);
          setGpsDetectionFailed(true);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0 // Don't use cached location
        }
      );
    }
  };

  const handleConnectDevices = async () => {
    try {
      // Use default credentials for auto-connection
      const defaultConnectionData = {
        ipAddress: '', // Will be auto-discovered
        userId: 'chatak',
        password: 'chatak'
      };
      const settings = await connectDevices(defaultConnectionData);
      
      // Save the connection state
      if (settings) {
        saveConnectionState(connectedDevices);
      console.log('Devices connected successfully with default credentials');
      }
    } catch (error) {
      console.error('Connection failed:', error);
    }
  };

  const handleUpdateRecordingSettings = async () => {
    if (!globalSettings) return;
    try {
      await updateSettings({
        ...recordingSettings,
        projectName: globalSettings.projectName,
        deviceId: globalSettings.deviceId,
        ipAddress: '192.168.1.100',
        userId: 'admin',
        password: 'admin'
      });
      console.log('Recording settings updated successfully');
    } catch (error) {
      console.error('Failed to update settings:', error);
    }
  };

  // Update individual device settings
  const handleUpdateDeviceSettings = async (micId: string, newSettings: any) => {
    try {
      // Update the mic location with new settings
      setMicLocations(prev => prev.map(mic => 
        mic.id === micId 
          ? { ...mic, ...newSettings }
          : mic
      ));

      // Update the device settings on the actual device via API
      const mic = micLocations.find(m => m.id === micId);
      if (mic && mic.ip) {
        const response = await fetch('http://localhost:3000/updateSettings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ipAddress: mic.ip,
            userId: 'chatak',
            password: 'chatak',
            projectName: newSettings.projectName || mic.projectName,
            deviceId: newSettings.deviceId || mic.deviceId,
            recordMin: newSettings.recordMin || mic.recordMin,
            pauseMin: newSettings.pauseMin || mic.pauseMin,
            wakeTime: newSettings.wakeTime || mic.wakeTime,
            sleepTime: newSettings.sleepTime || mic.sleepTime
          })
        });

        if (response.ok) {
          console.log(`Device settings updated for ${micId}`);
        } else {
          console.error(`Failed to update device settings for ${micId}`);
        }
      }

      setEditingDevice(null);
    } catch (error) {
      console.error('Error updating device settings:', error);
    }
  };

  const handleRunTest = async () => {
    if (!globalSettings) return;
    try {
      const result = await runCommand({
        ipAddress: '192.168.1.100',
        userId: 'admin',
        password: 'admin',
        commandType: 'live3d_forest_view',
        filterValue: '0'
      });
      setTestResults(result);
      console.log('Test started successfully');
    } catch (error) {
      console.error('Test failed:', error);
    }
  };

  const handleStopTest = async () => {
    try {
      await stopCommand({
        ipAddress: '192.168.1.100',
        userId: 'admin',
        password: 'admin'
      });
      setTestResults(null);
      console.log('Test stopped successfully');
    } catch (error) {
      console.error('Failed to stop test:', error);
    }
  };

  const handleMicPositionChange = (micId: string, position: { lat: number; lng: number }) => {
    if (!baseLocation) return;
    
    const distance = calculateDistance(baseLocation.lat, baseLocation.lng, position.lat, position.lng);
    const signalStrength = getSignalStrength(distance);
    
    setMicLocations(prev => prev.map(mic => 
      mic.id === micId ? { 
        ...mic, 
        lat: position.lat, 
        lng: position.lng,
        position: { lat: position.lat, lng: position.lng },
        signalStrength,
        // Ensure device data is preserved
        online: mic.online || false,
        battery: mic.battery || 'N/A',
        memory: mic.memory || 'N/A',
        ip: mic.ip || 'N/A',
        projectName: mic.projectName || 'N/A',
        recordMin: mic.recordMin || '0',
        pauseMin: mic.pauseMin || '0',
        wakeTime: mic.wakeTime || '00:00',
        sleepTime: mic.sleepTime || '00:00'
      } : mic
    ));
    
    console.log('🎯 Mic position updated:', micId, position);
  };

  const handleMicSelect = (micId: string) => {
    setSelectedMic(micId);
  };

  const handleMicRangeToggle = (micId: string) => {
    setMicLocations(prev => prev.map(mic => 
      mic.id === micId ? { ...mic, showRange: !mic.showRange } : mic
    ));
  };

  // Handle mic selection and auto-placement
  const handleMicSelection = (micId: string) => {
    setMicLocations(prev => {
      // Get the current selection state of the mic being clicked
      const currentMic = prev.find(mic => mic.id === micId);
      const isBeingSelected = !currentMic?.selected;

      // Find the matching connected device to preserve its data
      const matchingDevice = connectedDevices.find(device => 
        device.config?.device_id === currentMic?.deviceId || device.ip === currentMic?.ip
      );

      console.log('Handling mic selection:', {
        micId,
        currentMic,
        matchingDevice,
        isBeingSelected
      });

      // Update all mics, toggling the selected one and preserving device data
      const updatedMics = prev.map(mic => 
        mic.id === micId ? { 
          ...mic, 
          selected: !mic.selected,
          // Preserve device data, preferring connected device data
          ip: matchingDevice?.ip || mic.ip || 'N/A',
          deviceId: matchingDevice?.config?.device_id || mic.deviceId,
          projectName: matchingDevice?.config?.project_name || mic.projectName,
          battery: matchingDevice?.battery !== undefined ? String(matchingDevice.battery) : mic.battery,
          memory: matchingDevice?.memory !== undefined ? String(matchingDevice.memory) : mic.memory,
          online: matchingDevice ? true : mic.online
        } : mic
      );

      // If this mic is being selected and there's no reference mic yet,
      // automatically set it as the reference mic
      if (isBeingSelected && !referenceMic) {
        setReferenceMic(micId);
        console.log(`Setting ${micId} as initial reference mic`);
      }
      // If this mic is being deselected and it's currently the reference mic,
      // find another selected mic to be the reference
      else if (!isBeingSelected && referenceMic === micId) {
        const nextSelectedMic = updatedMics.find(mic => mic.selected && mic.id !== micId);
        setReferenceMic(nextSelectedMic?.id || null);
        console.log(`Reference mic deselected, new reference: ${nextSelectedMic?.id || 'none'}`);
      }

      return updatedMics;
    });
  };

  // Auto-place selected mics on the map
  const autoPlaceSelectedMics = () => {
    if (!baseLocation) return;
    
    const selectedMics = micLocations.filter(mic => mic.selected);
    if (selectedMics.length === 0) return;

    const maxRadius = wifiRange * 0.5; // Place mics within 50% of Wi-Fi range
    const radiusInDegrees = maxRadius / 111000; // Convert meters to degrees
    
    console.log(`Auto-placing ${selectedMics.length} selected mics within ${maxRadius}m of base camp`);
    
    const newMicLocations = micLocations.map((mic, i) => {
      if (mic.selected && mic.lat === 0 && mic.lng === 0) {
        const angle = (i * 2 * Math.PI) / selectedMics.length;
        const lat = baseLocation.lat + radiusInDegrees * Math.cos(angle);
        const lng = baseLocation.lng + radiusInDegrees * Math.sin(angle);
        
        const distance = calculateDistance(baseLocation.lat, baseLocation.lng, lat, lng);
        const signalStrength = getSignalStrength(distance);
        
        // Find matching device data from connectedDevices
        const matchingDevice = connectedDevices.find(device => 
          device.config?.device_id === mic.deviceId || device.ip === mic.ip
        );
        
        console.log('Auto-placing mic:', {
          micId: mic.id,
          originalIp: mic.ip,
          deviceId: mic.deviceId,
          matchingDevice: matchingDevice ? {
            ip: matchingDevice.ip,
            deviceId: matchingDevice.config?.device_id
          } : 'none'
        });
        
        return {
          ...mic,
          lat,
          lng,
          position: { lat, lng },
          deployed: true,
          signalStrength,
          // Preserve device data, preferring connected device data if available
          ip: matchingDevice?.ip || mic.ip || 'N/A',
          deviceId: matchingDevice?.config?.device_id || mic.deviceId,
          projectName: matchingDevice?.config?.project_name || mic.projectName,
          battery: matchingDevice?.battery !== undefined ? String(matchingDevice.battery) : mic.battery,
          memory: matchingDevice?.memory !== undefined ? String(matchingDevice.memory) : mic.memory,
          online: matchingDevice ? true : mic.online,
          recordMin: matchingDevice?.config?.record || mic.recordMin || '0',
          pauseMin: matchingDevice?.config?.pause || mic.pauseMin || '0',
          wakeTime: matchingDevice?.config?.wake || mic.wakeTime || '00:00',
          sleepTime: matchingDevice?.config?.sleep || mic.sleepTime || '00:00'
        };
      }
      return mic;
    });
    
    setMicLocations(newMicLocations);
    console.log('Auto-placement complete');
  };

  // Auto-place mics when selection changes
  useEffect(() => {
    if (baseLocation) {
      autoPlaceSelectedMics();
    }
  }, [micLocations.filter(mic => mic.selected).length, baseLocation]);


  // Handle setup completion - save actual values to project and update devices sequentially
  const handleSetupComplete = async () => {
    try {
      // Ensure recordingSettings values are valid
      const validatedRecordingSettings = {
        ...recordingSettings,
        recordMin: Math.max(1, Math.min(60, recordingSettings.recordMin)), // Ensure between 1-60
        pauseMin: Math.max(1, Math.min(30, recordingSettings.pauseMin)), // Ensure between 1-30
        wakeTime: recordingSettings.wakeTime || '06:00',
        sleepTime: recordingSettings.sleepTime || '18:00'
      };

      // Use validated recording settings as base
      const baseSettings = {
        recordMin: validatedRecordingSettings.recordMin,
        pauseMin: validatedRecordingSettings.pauseMin,
        wakeTime: validatedRecordingSettings.wakeTime,
        sleepTime: validatedRecordingSettings.sleepTime,
        coverageRadius: wifiRange,
        micRange: micRange
      };

      console.log('Base settings to be applied:', baseSettings);

      // Debug: Print detailed device info before saving
      console.log('Connected devices before saving:', connectedDevices);
      console.log('Saving setupSettings to localStorage. micLocations:');
      micLocations.forEach((mic, idx) => {
        // Find matching connected device
        const matchingDevice = connectedDevices.find(device => 
          device.config?.device_id === mic.deviceId || device.ip === mic.ip
        );
        console.log(`Mic ${idx}:`, {
          id: mic.id,
          ip: mic.ip,
          deviceId: mic.deviceId,
          name: mic.name,
          matchingDevice: matchingDevice ? {
            ip: matchingDevice.ip,
            deviceId: matchingDevice.config?.device_id
          } : 'none'
        });
      });

      localStorage.setItem('setupSettings', JSON.stringify({
        settings: baseSettings,
        baseLocation,
        micLocations,
        wifiRange,
        micRange,
        referenceMic,
        recordingSettings: validatedRecordingSettings
      }));

      console.log('Setup settings saved to localStorage.');

      // Update devices sequentially
      const connectedMics = micLocations.filter(mic => mic.ip && mic.selected);
      console.log(`Starting sequential update for ${connectedMics.length} devices...`);

      for (const mic of connectedMics) {
        try {
          console.log(`Updating device ${mic.id} (${mic.ip})...`);
          
          // Add delay between updates to prevent race conditions
          await new Promise(resolve => setTimeout(resolve, 500));

          // Prepare device-specific settings, using base settings as fallback
          const deviceSettings = {
            ipAddress: mic.ip,
            userId: 'chatak',
            password: 'chatak',
            projectName: mic.projectName || '',
            deviceId: mic.deviceId || mic.id,
            // Convert numbers to strings for API
            recordMin: (mic.recordMin || baseSettings.recordMin).toString(),
            pauseMin: (mic.pauseMin || baseSettings.pauseMin).toString(),
            wakeTime: mic.wakeTime || baseSettings.wakeTime,
            sleepTime: mic.sleepTime || baseSettings.sleepTime
          };

          console.log(`Settings to be applied to device ${mic.id}:`, deviceSettings);

          const response = await fetch('http://localhost:3000/updateSettings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(deviceSettings)
          });

          if (response.ok) {
            console.log(`✅ Device ${mic.id} updated successfully`);
          } else {
            console.error(`❌ Failed to update device ${mic.id}`);
          }
        } catch (error) {
          console.error(`Error updating device ${mic.id}:`, error);
          // Continue with next device even if one fails
        }
      }

      console.log('All devices updated sequentially');
      
    } catch (error) {
      console.error('Failed to complete setup:', error);
    }
    
    // Show completion popup instead of setting setupComplete
    setShowCompletionPopup(true);
    console.log('Setup completed successfully');
  };


    return (
    <>
      {setupComplete ? (
        <div className="max-w-4xl mx-auto text-center space-y-6">
        <div className="text-green-600">
          <CheckCircle className="w-16 h-16 mx-auto mb-4" />
        </div>
        <h1 className="text-3xl font-bold text-foreground">Setup Complete!</h1>
        <p className="text-muted-foreground">
          Your ZODAS system is now ready for deployment. You can start monitoring immediately.
        </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <Button onClick={() => window.location.href = '/live'} className="button-professional">
          Start Live Monitoring
          <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
            <Button 
              onClick={() => {
                setSetupComplete(false);
                setCurrentStep(1);
              }} 
              variant="outline" 
              className="button-outline"
            >
              <FolderOpen className="w-4 h-4 mr-2" />
              Start New Project
        </Button>
      </div>
        </div>
      ) : (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">ZODAS System Setup</h1>
        <p className="text-muted-foreground">
          Configure your wilderness acoustic monitoring system
        </p>
      </div>


      {/* Step Content */}
      <Card className="card-professional">
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <MapPin className="w-12 h-12 mx-auto text-primary" />
              <h2 className="text-2xl font-bold">Base Camp Setup</h2>
              <p className="text-muted-foreground">
                Set up your wilderness monitoring base camp
              </p>
            </div>

            {/* Load Previous Project - Only in Step 1 */}
            {savedProjects.length > 0 && (
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle className="text-lg">Load Previous Project</CardTitle>
                  <CardDescription>
                    Continue with a previously saved project setup
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Select 
                      value={selectedProjectToLoad} 
                      onValueChange={(value) => {
                        setSelectedProjectToLoad(value);
                        // Auto-load the project when selected
                        if (value) {
                          const project = savedProjects.find(p => p.id === value);
                          if (project) {
                            loadProjectData(project);
                          }
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a project to load" />
                      </SelectTrigger>
                      <SelectContent>
                        {savedProjects.map((project) => (
                          <SelectItem key={project.id} value={project.id}>
                            <div className="flex flex-col">
                              <span className="font-medium">{project.name}</span>
                              <span className="text-xs text-muted-foreground">
                                {new Date(project.savedAt).toLocaleDateString()} • {project.micCount} mics
                              </span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    
                    {selectedProjectToLoad && (
                      <div className="text-sm text-green-600 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" />
                        Project loaded successfully!
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
            {/* from here */}

            {/* <div className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-4 mb-2">
                  <h3 className="text-lg font-semibold">Interactive Map</h3>
                  <Switch
                    id="offline-map-toggle"
                    checked={useOfflineMap}
                    onCheckedChange={setUseOfflineMap}
                  />
                  <Label htmlFor="offline-map-toggle" className="text-xs">
                    Use Offline Map (Karnataka)
                  </Label>
                </div>
                {useOfflineMap ? (
                  <OfflineLeafletMap
                    key={`offline-map-1-${baseLocation?.lat}-${baseLocation?.lng}`}
                    center={baseLocation || { lat: 15.3173, lng: 75.7139 }}
                    onMapClick={handleLocationSet}
                  />
                ) : (
                  <SimpleGoogleMaps
                    key={`map-1-${baseLocation?.lat}-${baseLocation?.lng}`}
                    center={baseLocation || { lat: 45.4215, lng: -75.6919 }}
                    onMapClick={handleLocationSet}
                    showCoverageZone={showWifiCoverage}
                    coverageRadius={wifiRange}
                  />
                )} */}


            <div className="space-y-6">
              <Card className="bg-blue-50 border-blue-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Navigation className="w-4 h-4" />
                    Quick Location Input
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <Label htmlFor="manual-lat" className="text-xs">Latitude</Label>
                        <Input
                          id="manual-lat"
                          name="latitude"
                          type="number"
                          inputMode="decimal"
                          placeholder="e.g., 15.3173"
                          className="mt-1"
                          list="latitude-history"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const lat = parseFloat(e.currentTarget.value);
                              const lngInput = document.getElementById('manual-lng') as HTMLInputElement;
                              const lng = parseFloat(lngInput?.value || '0');
                              if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                                handleLocationSet({ lat, lng });
                                e.currentTarget.value = '';
                                if (lngInput) lngInput.value = '';
                              }
                            }
                          }}
                        />
                        <datalist id="latitude-history"></datalist>

                      </div>
                      <div>
                        <Label htmlFor="manual-lng" className="text-xs">Longitude</Label>
                        <Input
                          id="manual-lng"
                          name="longitude"
                          type="number"
                          inputMode="decimal"
                          placeholder="e.g., 75.7139"
                          className="mt-1"
                          list="longitude-history"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const lng = parseFloat(e.currentTarget.value);
                              const latInput = document.getElementById('manual-lat') as HTMLInputElement;
                              const lat = parseFloat(latInput?.value || '0');
                              if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                                handleLocationSet({ lat, lng });
                                e.currentTarget.value = '';
                                if (latInput) latInput.value = '';
                              }
                            }
                          }}
                        />
                        <datalist id="longitude-history"></datalist>
                      </div>
                      <div className="flex items-end">
                        <Button
                          onClick={() => {
                            const latInput = document.getElementById('manual-lat') as HTMLInputElement;
                            const lngInput = document.getElementById('manual-lng') as HTMLInputElement;
                            const lat = parseFloat(latInput?.value || '0');
                            const lng = parseFloat(lngInput?.value || '0');
                            if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                              handleLocationSet({ lat, lng });
                              latInput.value = '';
                              lngInput.value = '';
                            } else {
                              alert('Please enter valid coordinates:\nLatitude: -90 to 90\nLongitude: -180 to 180');
                            }
                          }}
                          className="w-full"
                          size="sm"
                        >
                          <Target className="w-4 h-4 mr-2" />
                          Go to Location
                        </Button>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Enter coordinates and press Enter or click "Go to Location"
                  </p>
                </CardContent>
              </Card>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-lg font-semibold">Interactive Map</h3>
                  <div className="flex items-center gap-3">
                    <Switch
                      id="offline-map-toggle"
                      checked={useOfflineMap}
                      onCheckedChange={setUseOfflineMap}
                    />
                    <Label htmlFor="offline-map-toggle" className="text-sm whitespace-nowrap">
                      Use Offline Map (Karnataka)
                    </Label>
                  </div>
                </div>
                
                <div className="bg-muted/30 p-3 rounded-lg text-sm">
                  <div className="flex items-start gap-2">
                    <div className="text-blue-600 mt-0.5">ℹ️</div>
                    <div className="space-y-1">
                      <div className="font-medium">Map Controls:</div>
                      <ul className="text-xs text-muted-foreground space-y-0.5">
                        <li>• <strong>Click</strong> anywhere on map to set base camp</li>
                        <li>• <strong>Scroll</strong> to zoom in/out</li>
                        <li>• <strong>Drag</strong> to pan around</li>
                        <li>• Use <strong>Offline Mode</strong> for areas with poor connectivity</li>
                        <li>• Enter coordinates above for precise location</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {useOfflineMap ? (
                  <OfflineLeafletMap
                    // key={`offline-map-1-${baseLocation?.lat}-${baseLocation?.lng}`}
                    center={baseLocation || { lat: 45.4215, lng: -75.6919 }}
                    onMapClick={handleLocationSet}
                    showCoverageZone={showWifiCoverage}
                    coverageRadius={wifiRange}
                  />
                ) : (
                  <SimpleGoogleMaps
                    key={`map-1-${baseLocation?.lat}-${baseLocation?.lng}`}
                    center={baseLocation || { lat: 45.4215, lng: -75.6919 }}
                    onMapClick={handleLocationSet}
                    showCoverageZone={showWifiCoverage}
                    coverageRadius={wifiRange}
                  />
                )}


                {/* till here */}
                
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Step 1: Kit & Coverage Setup</h3>
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                    <Volume2 className="w-5 h-5 text-primary" />
                    <div>
                      <div className="font-medium">Mic Arrays</div>
                      <div className="text-sm text-muted-foreground">Min 2, ideal 3 (Debian-powered)</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                    <Wifi className="w-5 h-5 text-primary" />
                    <div>
                      <div className="font-medium">Wi-Fi Hotspot</div>
                      <div className="text-sm text-muted-foreground">USB-powered (~100m range)</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <div>
                      <div className="font-medium">Laptop/Tablet</div>
                      <div className="text-sm text-muted-foreground">ChatakX app launched</div>
                    </div>
                  </div>
                </div>

                {/* Wi-Fi Coverage Configuration */}
                <div className="space-y-4 mt-6">
                  <h4 className="font-medium">Wi-Fi Coverage Zone</h4>
                  <div className="flex gap-4 items-center">
                    <div className="flex items-center space-x-2">
                      <Label htmlFor="wifi-range">Coverage Range (meters)</Label>
                      <Input
                        id="wifi-range"
                        type="number"
                        value={wifiRange}
                        onChange={(e) => setWifiRange(parseInt(e.target.value))}
                        className="w-20"
                      />
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="show-coverage"
                        checked={showWifiCoverage}
                        onCheckedChange={setShowWifiCoverage}
                      />
                      <Label htmlFor="show-coverage">Show coverage zone</Label>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4">
                    <h4 className="font-medium">GPS Location Status</h4>
                    <div className="flex items-center gap-3">
                      {baseLocation ? (
                        <div className="flex items-center gap-2 text-green-600">
                          <CheckCircle className="w-4 h-4" />
                          <span className="text-sm font-medium">GPS Location Detected</span>
                        </div>
                      ) : gpsDetectionFailed ? (
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-2 text-red-600">
                            <AlertTriangle className="w-4 h-4" />
                            <span className="text-sm font-medium">GPS Detection Failed</span>
                          </div>
                    <Button 
                            onClick={retryGPSDetection}
                            size="sm"
                            variant="outline"
                            className="text-xs"
                          >
                            <Satellite className="w-3 h-3 mr-1" />
                            Retry GPS
                    </Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-amber-600">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="text-sm font-medium">Detecting GPS Location...</span>
                        </div>
                      )}
                    
                    <div className="text-center text-muted-foreground flex items-center">
                        <span className="text-sm">OR Click on the map above to set manually</span>
                    </div>
                  </div>
                </div>
            
            {baseLocation && (
              <div className="bg-accent/10 p-4 rounded-lg border border-accent/20">
                <div className="flex items-center gap-2 mb-2">
                  <Satellite className="w-4 h-4 text-accent" />
                      <span className="font-medium">Base Camp Location Set</span>
                    </div>
                    <p className="text-sm">
                      Lat: {baseLocation.lat.toFixed(6)}
                    </p>
                    <p className="text-sm">
                      Lng: {baseLocation.lng.toFixed(6)}
                    </p>
                  </div>
                )}
              </div>
                
                <div className="bg-muted/30 p-4 rounded-lg">
                  <h4 className="font-medium mb-2">Instructions</h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Click anywhere on the map to set base camp</li>
                    <li>• Use GPS auto-detect for current location</li>
                    <li>• Ensure you're in the wilderness area</li>
                    <li>• Map will show satellite imagery</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <CheckCircle className="w-12 h-12 mx-auto text-primary" />
              <h2 className="text-2xl font-bold">Complete Setup</h2>
              <p className="text-muted-foreground">
                Final setup and deployment preparation
              </p>
            </div>
            
            {baseLocation ? (
              <div className="space-y-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Interactive Map for Mic Placement</h3>
                  <div className="flex items-center gap-3">
                    <Switch
                      id="offline-map-toggle-step2"
                      checked={useOfflineMap}
                      onCheckedChange={setUseOfflineMap}
                    />
                    <Label htmlFor="offline-map-toggle-step2" className="text-sm whitespace-nowrap">
                      Use Offline Map (Karnataka)
                    </Label>
                  </div>
                  {useOfflineMap ? (
                    <OfflineLeafletMap
                      center={baseLocation}
                      onMapClick={handleLocationSet}
                      micLocations={micLocations
                        .filter(mic => mic.selected && mic.lat !== 0 && mic.lng !== 0)
                        .map(mic => ({
                          id: mic.id,
                          position: { lat: mic.lat, lng: mic.lng },
                          deployed: mic.deployed,
                          signalStrength: mic.signalStrength,
                          showRange: mic.showRange
                        }))}
                      onMicPositionChange={handleMicPositionChange}
                      onMicSelect={handleMicSelect}
                      selectedMic={selectedMic}
                      showCoverageZone={showWifiCoverage}
                      coverageRadius={wifiRange}
                      showMicRanges={showMicRanges}
                      micRange={micRange}
                    />
                  ) : (
                    <SimpleGoogleMaps
                      key={`map-3-${baseLocation?.lat}-${baseLocation?.lng}`}
                      center={baseLocation}
                      onMapClick={handleLocationSet}
                      micLocations={micLocations
                        .filter(mic => mic.selected && mic.lat !== 0 && mic.lng !== 0)
                        .map(mic => ({
                          id: mic.id,
                          position: { lat: mic.lat, lng: mic.lng },
                          deployed: mic.deployed,
                          signalStrength: mic.signalStrength,
                          showRange: mic.showRange
                        }))}
                      onMicPositionChange={handleMicPositionChange}
                      onMicSelect={handleMicSelect}
                      selectedMic={selectedMic}
                      showCoverageZone={showWifiCoverage}
                      coverageRadius={wifiRange}
                      showMicRanges={showMicRanges}
                      micRange={micRange}
                    />
                  )}
                </div>
                
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Step 3: Microphone Selection & Placement</h3>
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <div>
                        <div className="font-medium">Terrain Impact Analysis</div>
                        <div className="text-sm text-muted-foreground">Signal spread and foliage density</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                      <Target className="w-5 h-5 text-primary" />
                      <div>
                        <div className="font-medium">Ideal Mic Locations</div>
                        <div className="text-sm text-muted-foreground">Auto-generated suggestions</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                      <Navigation className="w-5 h-5 text-accent" />
                      <div>
                        <div className="font-medium">Manual Override Support</div>
                        <div className="text-sm text-muted-foreground">Drag to adjust positions</div>
                      </div>
                    </div>
            </div>
            
            {/* Reference Mic Selection */}
            {micLocations.filter(mic => mic.selected).length > 0 && (
              <div className="space-y-4">
                <h4 className="font-medium">Choose Reference Microphone</h4>
                <p className="text-sm text-muted-foreground">
                  Select one microphone as the reference point for all distance calculations
                </p>
                <div className="max-w-md">
                  <Select value={referenceMic || ""} onValueChange={(value) => setReferenceMic(value || null)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select a reference microphone" />
                    </SelectTrigger>
                    <SelectContent>
                      {micLocations
                        .filter(mic => mic.selected)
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
                </div>
                
                {/* Show selected reference mic details */}
                {referenceMic && (
                  <div className="mt-4 p-4 bg-primary/5 border border-primary/20 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 rounded-full bg-primary"></div>
                      <span className="font-medium text-primary">Selected Reference Mic</span>
                    </div>
                    {(() => {
                      const selectedMic = micLocations.find(mic => mic.id === referenceMic);
                      return selectedMic ? (
                        <div className="text-sm text-muted-foreground space-y-1">
                          <div><strong>Name:</strong> {selectedMic.name}</div>
                          <div><strong>Device ID:</strong> {selectedMic.deviceId}</div>
                          <div><strong>IP Address:</strong> {selectedMic.ip}</div>
                          <div><strong>Battery:</strong> {selectedMic.battery}%</div>
                          <div><strong>Signal Strength:</strong> {selectedMic.signalStrength}</div>
                          {selectedMic.lat !== 0 && selectedMic.lng !== 0 && (
                            <div className="text-green-600 font-medium">
                              ✓ Positioned on map at ({selectedMic.lat.toFixed(6)}, {selectedMic.lng.toFixed(6)})
                            </div>
                          )}
                        </div>
                      ) : null;
                    })()}
                  </div>
                )}
              </div>
            )}

            {/* Bulk Update All Mics Section */}
            {micLocations.filter(mic => mic.selected).length > 1 && (
              <div className="space-y-4">
                <h4 className="font-medium">Update All Microphones with Same Settings</h4>
                <p className="text-sm text-muted-foreground">
                  Apply the same settings to all selected microphones. Settings will be loaded from the reference microphone.
                </p>
                
                <div className="p-4 bg-muted/30 rounded-lg">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="bulkProjectName">Project Name</Label>
                      <Input
                        id="bulkProjectName"
                        value={(() => {
                          const refMic = micLocations.find(mic => mic.id === referenceMic);
                          return refMic?.projectName || '';
                        })()}
                        onChange={(e) => {
                          const newValue = e.target.value;
                          setMicLocations(prev => prev.map(mic => 
                            mic.selected ? { ...mic, projectName: newValue } : mic
                          ));
                        }}
                        placeholder="Enter project name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="bulkRecordMin">Record Time (Mins)</Label>
                      <Input
                        id="bulkRecordMin"
                        type="number"
                        min="0"
                        max="99"
                        value={(() => {
                          const refMic = micLocations.find(mic => mic.id === referenceMic);
                          return refMic?.recordMin ?? '';
                        })()}
                        onChange={(e) => {
                          const newValue = e.target.value;
                          setMicLocations(prev => prev.map(mic => 
                            mic.selected ? { ...mic, recordMin: newValue } : mic
                          ));
                        }}
                      />
                    </div>
                    <div>
                      <Label htmlFor="bulkPauseMin">Pause Time (Mins)</Label>
                      <Input
                        id="bulkPauseMin"
                        type="number"
                        min="0"
                        max="99"
                        value={(() => {
                          const refMic = micLocations.find(mic => mic.id === referenceMic);
                          return refMic?.pauseMin ?? '';
                        })()}
                        onChange={(e) => {
                          const newValue = e.target.value;
                          setMicLocations(prev => prev.map(mic => 
                            mic.selected ? { ...mic, pauseMin: newValue } : mic
                          ));
                        }}
                      />
                    </div>
                    <div>
                      <Label htmlFor="bulkWakeTime">Wake Time (hh:mm)</Label>
                      <Input
                        id="bulkWakeTime"
                        type="text"
                        pattern="^([01]\d|2[0-3]):([0-5]\d)$"
                        value={(() => {
                          const refMic = micLocations.find(mic => mic.id === referenceMic);
                          return refMic?.wakeTime || '06:00';
                        })()}
                        onChange={(e) => {
                          const newValue = e.target.value;
                          setMicLocations(prev => prev.map(mic => 
                            mic.selected ? { ...mic, wakeTime: newValue } : mic
                          ));
                        }}
                        placeholder="06:00"
                      />
                    </div>
                    <div>
                      <Label htmlFor="bulkSleepTime">Sleep Time (hh:mm)</Label>
                      <Input
                        id="bulkSleepTime"
                        type="text"
                        pattern="^([01]\d|2[0-3]):([0-5]\d)$"
                        value={(() => {
                          const refMic = micLocations.find(mic => mic.id === referenceMic);
                          return refMic?.sleepTime || '18:00';
                        })()}
                        onChange={(e) => {
                          const newValue = e.target.value;
                          setMicLocations(prev => prev.map(mic => 
                            mic.selected ? { ...mic, sleepTime: newValue } : mic
                          ));
                        }}
                        placeholder="18:00"
                      />
                    </div>
                  </div>
                  
                  <div className="mt-4 flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      This will update {micLocations.filter(mic => mic.selected).length} selected microphones
                    </div>
                    <Button 
                      onClick={async () => {
                        const selectedMics = micLocations.filter(mic => mic.selected);
                        const results = [];
                        let successful = 0;
                        let failed = 0;
                        
                        // Process mics sequentially
                        for (const mic of selectedMics) {
                          try {
                            console.log(`Updating ${mic.name}...`);
                            const response = await fetch('http://localhost:3000/updateSettings', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                ipAddress: mic.ip,
                                userId: 'chatak',
                                password: 'chatak',
                                projectName: mic.projectName || 'DefaultProject',
                                deviceId: mic.deviceId || mic.id,
                                recordMin: mic.recordMin || 30,
                                pauseMin: mic.pauseMin || 5,
                                wakeTime: mic.wakeTime || '06:00',
                                sleepTime: mic.sleepTime || '18:00'
                              })
                            });
                            
                            if (response.ok) {
                              console.log(`✓ Settings updated for ${mic.name}`);
                              results.push({ success: true, mic: mic.name });
                              successful++;
                            } else {
                              console.error(`✗ Failed to update settings for ${mic.name}`);
                              results.push({ success: false, mic: mic.name, error: 'Update failed' });
                              failed++;
                            }
                          } catch (error) {
                            console.error(`✗ Error updating ${mic.name}:`, error);
                            results.push({ success: false, mic: mic.name, error: error.message });
                            failed++;
                          }
                          
                          // Add a small delay between updates to prevent any potential race conditions
                          await new Promise(resolve => setTimeout(resolve, 500));
                        }
                        
                        console.log(`Bulk update completed: ${successful} successful, ${failed} failed`);
                        alert(`Bulk update completed: ${successful} successful, ${failed} failed`);
                      }}
                      className="button-professional"
                    >
                      Update All Selected Mics
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Connected Devices Selection */}
            {connectedDevices.length > 0 ? (
              <div className="space-y-4">
                <h4 className="font-medium">Select Microphones to Deploy ({connectedDevices.length} connected devices)</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {micLocations
                    .filter(mic => mic.online && mic.ip && mic.deviceId) // Only show connected devices with IP and device ID
                    .map((mic) => (
                    <Card 
                      key={mic.id} 
                      className={`p-4 cursor-pointer transition-all ${
                        mic.selected 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border hover:border-primary/50'
                      }`}
                      onClick={() => handleMicSelection(mic.id)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${
                            mic.selected ? 'bg-primary' : 'bg-muted'
                          }`}></div>
                          <span className="font-medium">{mic.name}</span>
                        </div>
                        <Badge variant={mic.online ? "default" : "secondary"} className={mic.online ? "bg-green-500 text-white" : ""}>
                          {mic.online ? '✓ Online' : 'Offline'}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground space-y-1">
                        <div><strong>ID:</strong> {mic.deviceId || 'N/A'}</div>
                        <div><strong>IP:</strong> {mic.ip || 'N/A'}</div>
                        <div><strong>Project:</strong> {mic.projectName || 'N/A'}</div>
                        <div><strong>Battery:</strong> {mic.battery && mic.battery !== '' ? `${mic.battery}%` : 'N/A'}</div>
                        <div><strong>Signal:</strong> {mic.signalStrength}</div>
                        <div><strong>Memory:</strong> {mic.memory && mic.memory !== '' ? `${mic.memory}%` : 'N/A'}</div>
                        <div><strong>Record:</strong> {mic.recordMin || 0}min | <strong>Pause:</strong> {mic.pauseMin || 0}min</div>
                        <div><strong>Schedule:</strong> {mic.wakeTime || '00:00'} - {mic.sleepTime || '00:00'}</div>
                        <div><strong>Lat/Lng:</strong> {mic.lat}, {mic.lng}</div>
                        {mic.lat !== 0 && mic.lng !== 0 && (
                          <div className="text-green-600 font-medium">
                            ✓ Positioned on map
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
                <div className="text-sm text-muted-foreground">
                  Selected: {micLocations.filter(mic => mic.selected && mic.online && mic.ip && mic.deviceId).length} of {micLocations.filter(mic => mic.online && mic.ip && mic.deviceId).length} connected microphones
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <div className="mb-4">
                  <WifiOff className="w-12 h-12 mx-auto text-muted-foreground/50" />
                </div>
                <h4 className="font-medium mb-2">No Connected Devices Found</h4>
                <p className="text-sm mb-4">
                  Please connect to devices first before proceeding with setup.
                </p>
                <Button 
                  onClick={() => navigate('/device-connection')}
                  variant="outline"
                >
                  <Wifi className="w-4 h-4 mr-2" />
                  Go to Device Connection
                </Button>
              </div>
            )}
            
            {/* Manual Mic Position Input */}
            {micLocations.filter(mic => mic.selected).length > 0 && baseLocation && (
              <Card className="bg-blue-50 border-blue-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Navigation className="w-4 h-4" />
                    Manual Mic Position Input
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Enter precise coordinates for selected microphones (must be within {wifiRange}m Wi-Fi coverage)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {/* Wi-Fi Coverage Info */}
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                      <div className="flex items-start gap-2">
                        <Wifi className="w-4 h-4 text-yellow-600 mt-0.5" />
                        <div className="text-xs">
                          <div className="font-medium text-yellow-800">Wi-Fi Coverage Zone</div>
                          <div className="text-yellow-700 mt-1">
                            Base Camp: {baseLocation.lat.toFixed(6)}, {baseLocation.lng.toFixed(6)}
                          </div>
                          <div className="text-yellow-700">
                            Coverage Radius: {wifiRange}m • All mics must be within this range
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Mic Selector */}
                    <div>
                      <Label htmlFor="selected-mic-position" className="text-xs">Select Microphone</Label>
                      <Select 
                        value={selectedMic} 
                        onValueChange={(value) => setSelectedMic(value)}
                      >
                        <SelectTrigger className="w-full mt-1">
                          <SelectValue placeholder="Choose a mic to position" />
                        </SelectTrigger>
                        <SelectContent>
                          {micLocations
                            .filter(mic => mic.selected)
                            .map((mic) => {
                              const distance = mic.lat !== 0 && mic.lng !== 0 
                                ? calculateDistance(baseLocation.lat, baseLocation.lng, mic.lat, mic.lng)
                                : null;
                              const isOutOfRange = distance !== null && distance > wifiRange;
                              
                              return (
                                <SelectItem key={mic.id} value={mic.id}>
                                  <div className="flex items-center justify-between w-full">
                                    <div className="flex items-center gap-2">
                                      <span className="font-medium">{mic.name}</span>
                                      {isOutOfRange && (
                                        <AlertTriangle className="w-3 h-3 text-red-500" />
                                      )}
                                    </div>
                                    <span className="text-xs text-muted-foreground ml-2">
                                      {mic.lat !== 0 && mic.lng !== 0 
                                        ? `${distance?.toFixed(0)}m • ${mic.signalStrength}` 
                                        : 'Not positioned'}
                                    </span>
                                  </div>
                                </SelectItem>
                              );
                            })}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Coordinate Inputs */}
                    {selectedMic && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white rounded-lg border border-blue-200">
                          <div>
                            <Label htmlFor="mic-lat" className="text-xs">Latitude</Label>
                            <Input
                              id="mic-lat"
                              type="number"
                              step="0.000001"
                              placeholder="e.g., 15.3173"
                              defaultValue={(() => {
                                const mic = micLocations.find(m => m.id === selectedMic);
                                return mic && mic.lat !== 0 ? mic.lat : '';
                              })()}
                              className="mt-1 bg-blue-50 focus:bg-white "
                              onKeyPress={(e) => {
                                if (e.key === 'Enter') {
                                  const lat = parseFloat(e.currentTarget.value);
                                  const lngInput = document.getElementById('mic-lng') as HTMLInputElement;
                                  const lng = parseFloat(lngInput?.value || '0');
                                  
                                  if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                                    // Check if within Wi-Fi range
                                    const distance = calculateDistance(baseLocation.lat, baseLocation.lng, lat, lng);
                                    
                                    if (distance > wifiRange) {
                                      alert(`⚠️ Warning: Mic will be ${distance.toFixed(0)}m from base camp, which is outside the ${wifiRange}m Wi-Fi coverage range!\n\nThe mic may have weak or no signal. Do you want to continue?`);
                                    }
                                    
                                    handleMicPositionChange(selectedMic, { lat, lng });
                                    setSelectedMic('');
                                  }
                                }
                              }}
                            />
                          </div>
                          <div>
                            <Label htmlFor="mic-lng" className="text-xs">Longitude</Label>
                            <Input
                              id="mic-lng"
                              type="number"
                              step="0.000001"
                              placeholder="e.g., 75.7139"
                              defaultValue={(() => {
                                const mic = micLocations.find(m => m.id === selectedMic);
                                return mic && mic.lng !== 0 ? mic.lng : '';
                              })()}
                              className="mt-1 bg-blue-50 focus:bg-white"
                              onKeyPress={(e) => {
                                if (e.key === 'Enter') {
                                  const lng = parseFloat(e.currentTarget.value);
                                  const latInput = document.getElementById('mic-lat') as HTMLInputElement;
                                  const lat = parseFloat(latInput?.value || '0');
                                  
                                  if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                                    // Check if within Wi-Fi range
                                    const distance = calculateDistance(baseLocation.lat, baseLocation.lng, lat, lng);
                                    
                                    if (distance > wifiRange) {
                                      alert(`⚠️ Warning: Mic will be ${distance.toFixed(0)}m from base camp, which is outside the ${wifiRange}m Wi-Fi coverage range!\n\nThe mic may have weak or no signal. Do you want to continue?`);
                                    }
                                    
                                    handleMicPositionChange(selectedMic, { lat, lng });
                                    setSelectedMic('');
                                  }
                                }
                              }}
                            />
                          </div>
                          <div className="flex items-end">
                            <Button
                              onClick={() => {
                                const latInput = document.getElementById('mic-lat') as HTMLInputElement;
                                const lngInput = document.getElementById('mic-lng') as HTMLInputElement;
                                const lat = parseFloat(latInput?.value || '0');
                                const lng = parseFloat(lngInput?.value || '0');
                                
                                if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                                  // Check if within Wi-Fi range
                                  const distance = calculateDistance(baseLocation.lat, baseLocation.lng, lat, lng);
                                  
                                  if (distance > wifiRange) {
                                    const confirmed = window.confirm(
                                      `⚠️ Warning: Mic will be ${distance.toFixed(0)}m from base camp, which is outside the ${wifiRange}m Wi-Fi coverage range!\n\nThe mic may have weak or no signal. Do you want to continue?`
                                    );
                                    
                                    if (!confirmed) {
                                      return;
                                    }
                                  }
                                  
                                  handleMicPositionChange(selectedMic, { lat, lng });
                                  latInput.value = '';
                                  lngInput.value = '';
                                  setSelectedMic('');
                                } else {
                                  alert('Please enter valid coordinates:\nLatitude: -90 to 90\nLongitude: -180 to 180');
                                }
                              }}
                              className="w-full"
                              size="sm"
                            >
                              <Target className="w-4 h-4 mr-2" />
                              Set Position
                            </Button>
                          </div>
                        </div>

                        {/* Real-time Distance Preview */}
                        {(() => {
                          const latInput = document.getElementById('mic-lat') as HTMLInputElement;
                          const lngInput = document.getElementById('mic-lng') as HTMLInputElement;
                          const lat = latInput ? parseFloat(latInput.value) : null;
                          const lng = lngInput ? parseFloat(lngInput.value) : null;
                          
                          if (lat && lng && !isNaN(lat) && !isNaN(lng)) {
                            const distance = calculateDistance(baseLocation.lat, baseLocation.lng, lat, lng);
                            const isOutOfRange = distance > wifiRange;
                            
                            return (
                              <div className={`p-2 rounded-lg text-xs ${
                                isOutOfRange 
                                  ? 'bg-red-50 border border-red-200 text-red-700' 
                                  : 'bg-green-50 border border-green-200 text-green-700'
                              }`}>
                                <div className="flex items-center gap-2">
                                  {isOutOfRange ? (
                                    <AlertTriangle className="w-4 h-4" />
                                  ) : (
                                    <CheckCircle className="w-4 h-4" />
                                  )}
                                  <div>
                                    <div className="font-medium">
                                      Distance: {distance.toFixed(1)}m from base camp
                                    </div>
                                    <div>
                                      {isOutOfRange 
                                        ? `⚠️ Outside Wi-Fi range by ${(distance - wifiRange).toFixed(0)}m` 
                                        : `✓ Within Wi-Fi coverage (${(wifiRange - distance).toFixed(0)}m margin)`}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    )}

                    {/* Current Positions Summary */}
                    <div className="bg-white p-3 rounded-lg border border-blue-200">
                      <div className="text-xs font-medium mb-2 text-muted-foreground">Positioned Microphones:</div>
                      <div className="space-y-1">
                        {micLocations
                          .filter(mic => mic.selected && mic.lat !== 0 && mic.lng !== 0)
                          .map(mic => {
                            const distance = calculateDistance(baseLocation.lat, baseLocation.lng, mic.lat, mic.lng);
                            const isOutOfRange = distance > wifiRange;
                            
                            return (
                              <div key={mic.id} className={`flex items-center justify-between text-xs p-2 rounded ${
                                isOutOfRange ? 'bg-red-50' : 'bg-green-50'
                              }`}>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{mic.name}</span>
                                  {isOutOfRange && (
                                    <AlertTriangle className="w-3 h-3 text-red-500" />
                                  )}
                                </div>
                                <div className="text-muted-foreground">
                                  {distance.toFixed(0)}m • {mic.signalStrength}
                                </div>
                              </div>
                            );
                          })}
                        {micLocations.filter(mic => mic.selected && mic.lat !== 0 && mic.lng !== 0).length === 0 && (
                          <div className="text-xs text-muted-foreground italic">No mics positioned yet</div>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      💡 Tip: Select a mic, enter coordinates, and press Enter or click "Set Position". System will warn if position is outside Wi-Fi range.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-3">

                      
                      
                      {micLocations.some(mic => mic.lat !== 0 && mic.lng !== 0) && (
                        <div className="space-y-2">
                          <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                            <div className="flex items-center gap-2 text-green-700">
                              <CheckCircle className="w-4 h-4" />
                              <span className="text-sm font-medium">Microphones auto-placed!</span>
                            </div>
                            <p className="text-xs text-green-600 mt-1">
                              Selected mics automatically positioned within {Math.round(wifiRange * 0.5)}m of base camp
                            </p>
                          </div>
                          
                          {micLocations.some(mic => {
                            if (mic.lat === 0 || mic.lng === 0) return false;
                            const distance = calculateDistance(baseLocation!.lat, baseLocation!.lng, mic.lat, mic.lng);
                            return distance > wifiRange;
                          }) && (
                            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                              <div className="flex items-center gap-2 text-yellow-700">
                                <AlertTriangle className="w-4 h-4" />
                                <span className="text-sm font-medium">Warning: Some mics outside Wi-Fi range</span>
                              </div>
                              <p className="text-xs text-yellow-600 mt-1">
                                Consider adjusting positions or increasing Wi-Fi range
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                
                <div className="space-y-2">
                  <Label>Microphone Array</Label>
                  <div className="space-y-2">
                    {micLocations.map((mic, i) => (
                      <div key={mic.id} className="flex items-center justify-between p-2 border border-border rounded-lg">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${
                            mic.signalStrength === 'strong' ? 'bg-green-500' : 
                            mic.signalStrength === 'medium' ? 'bg-yellow-500' : 'bg-red-500'
                          }`}></div>
                          <span className="text-sm font-medium">{mic.id}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            id={`mic-range-${mic.id}`}
                            checked={mic.showRange}
                            onCheckedChange={() => handleMicRangeToggle(mic.id)}
                          />
                          <Label htmlFor={`mic-range-${mic.id}`} className="text-xs">
                            Show Range
                          </Label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                      
                      <div className="space-y-3">
                        <h4 className="font-medium">Wi-Fi Coverage Zone</h4>
                        <div className="bg-muted/30 p-3 rounded-lg">
                          <div className="text-sm">
                            <div className="font-medium">Coverage Range: {wifiRange}m</div>
                            <div className="text-muted-foreground">
                              Set in previous step - all mics placed within this range
                            </div>
                          </div>
                        </div>
                        
                        <h4 className="font-medium">Microphone Range Zones</h4>
                        <div className="space-y-3">
                          <div className="flex gap-4 items-center">
                            <div className="flex items-center space-x-2">
                              <Label htmlFor="mic-range">Mic Range (meters)</Label>
                              <Input
                                id="mic-range"
                                type="number"
                                value={micRange}
                                onChange={(e) => setMicRange(parseInt(e.target.value))}
                                className="w-20"
                                min="10"
                                max="500"
                              />
                            </div>
                            <div className="flex items-center space-x-2">
                              <Switch
                                id="show-mic-ranges"
                                checked={showMicRanges}
                                onCheckedChange={setShowMicRanges}
                              />
                              <Label htmlFor="show-mic-ranges">Show mic ranges</Label>
                            </div>
                          </div>
                          <div className="bg-muted/30 p-3 rounded-lg">
                            <div className="text-sm">
                              <div className="font-medium">Individual Mic Range: {micRange}m</div>
                              <div className="text-muted-foreground">
                                Green shaded area shows effective detection range for each microphone
                              </div>
                            </div>
                          </div>
                  </div>
                </div>
              </div>
              
              <div className="bg-muted/30 p-4 rounded-lg">
                      <h4 className="font-medium mb-2">Placement Guidelines</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Minimum 3 mics for 3D localization</li>
                        <li>• Triangular arrangement works best</li>
                  <li>• Keep 10-50m spacing between mics</li>
                  <li>• Place 1.5-2m above ground</li>
                        <li>• Avoid dense foliage for better signal</li>
                        <li>• Ensure mics are within Wi-Fi coverage zone</li>
                </ul>
              </div>
            </div>
                </div>
                
                {selectedMic && (
                  <div className="bg-accent/10 p-4 rounded-lg border border-accent/20">
                    <h4 className="font-medium mb-2">Selected: {selectedMic}</h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Position:</span>
                        <div>Lat: {micLocations.find(m => m.id === selectedMic)?.lat.toFixed(6)}</div>
                        <div>Lng: {micLocations.find(m => m.id === selectedMic)?.lng.toFixed(6)}</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Status:</span>
                        <div>Signal: {micLocations.find(m => m.id === selectedMic)?.signalStrength}</div>
                        <div>Deployed: {micLocations.find(m => m.id === selectedMic)?.deployed ? 'Yes' : 'No'}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Target className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Please set base camp location first</p>
                <p className="text-sm">Go back to step 1 to set GPS coordinates</p>
          </div>
        )}

            {/* Save Project - Only in Step 2 (Final Step) */}
            <Card className="mt-6 border-2 border-primary/20">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Save className="w-5 h-5 text-primary" />
                  Save Project
                </CardTitle>
                <CardDescription>
                  Save your current project settings for future use. This will save all your current setup including base location, microphone positions, and settings.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex gap-2">
                      <Input
                      placeholder="Enter project name (e.g., 'Forest Monitoring 2024')"
                      value={projectName}
                      onChange={(e) => {
                        console.log('Project name changed:', e.target.value);
                        setProjectName(e.target.value);
                      }}
                      className="flex-1"
                    />
                    <Button 
                      onClick={() => {
                        console.log('Save project clicked, projectName:', projectName);
                        saveProject();
                      }}
                      disabled={!projectName.trim()}
                      className="button-professional min-w-[140px]"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save Project
                    </Button>
                </div>
                
                  {/* Debug info */}
                  <div className="text-xs text-muted-foreground">
                    <div>Project name: "{projectName}"</div>
                    <div>Button disabled: {!projectName.trim() ? 'Yes' : 'No'}</div>
                    <div>Mic locations: {micLocations.length}</div>
                    <div>Base location: {baseLocation ? 'Set' : 'Not set'}</div>
                    </div>
                    </div>
              </CardContent>
            </Card>
          </div>
        )}


        {/* Progress Bar */}
        <div className="space-y-4 pt-6">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">Setup Progress</span>
            <span className="text-sm text-muted-foreground">{currentStep} of {steps.length}</span>
            </div>
          <Progress value={progress} className="w-full" />
          
          <div className="flex justify-between">
            {steps.map((step) => (
              <div key={step.id} className="flex flex-col items-center space-y-2">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  stepCompleted[step.id] 
                    ? 'bg-green-500 text-white' 
                    : step.id <= currentStep 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-muted text-muted-foreground'
                }`}>
                  {stepCompleted[step.id] ? (
                    <CheckCircle className="w-5 h-5" />
                  ) : (
                  <step.icon className="w-5 h-5" />
                  )}
                    </div>
                <span className="text-xs text-center max-w-20">{step.title}</span>
                      </div>
            ))}
                  </div>
                </div>

        <div className="flex justify-between pt-6">
          <Button 
            variant="outline" 
            onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
            disabled={currentStep === 1}
          >
            Previous
          </Button>
          <Button 
            onClick={nextStep}
            className="button-professional"
            disabled={
              (currentStep === 1 && !baseLocation) ||
              (currentStep === 2 && micLocations.length === 0)
            }
          >
            {currentStep === steps.length ? 'Complete Setup' : 'Next Step'}
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </Card>
    </div>
      )}

    {/* Completion Popup */}
    {showCompletionPopup && (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 text-center">
          <div className="text-green-600 mb-4">
            <CheckCircle className="w-16 h-16 mx-auto" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Setup Complete!</h2>
          <p className="text-gray-600 mb-4">
            Your ZODAS system is now ready for deployment. Redirecting to Live Monitoring...
          </p>
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
            <span className="ml-2 text-sm text-gray-500">3 seconds</span>
          </div>
        </div>
      </div>
    )}
    </>
  );
}

export default Setup;





