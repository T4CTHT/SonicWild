import { useState, useEffect, useCallback, useRef } from 'react';
import { socketService, TrackData, PotData, SocketServiceCallbacks } from '@/services/socket';

export interface UseRealTimeDataReturn {
  // Data state
  tracks: TrackData[];
  pots: PotData[];
  
  // Connection state
  isConnected: boolean;
  port: number | null;
  connectionError: string | null;
  
  // Actions
  connect: (port: number) => void;
  disconnect: () => void;
  clearData: () => void;
}

export const useRealTimeData = (): UseRealTimeDataReturn => {
  const [tracks, setTracks] = useState<TrackData[]>([]);
  const [pots, setPots] = useState<PotData[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [port, setPort] = useState<number | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  
  const callbacksRef = useRef<SocketServiceCallbacks>({});

  const handleTracks = useCallback((data: TrackData) => {
    setTracks(prevTracks => {
      // Update existing track or add new one
      const existingIndex = prevTracks.findIndex(track => track.id === data.id);
      if (existingIndex >= 0) {
        const newTracks = [...prevTracks];
        newTracks[existingIndex] = data;
        return newTracks;
      } else {
        return [...prevTracks, data];
      }
    });
  }, []);

  const handlePots = useCallback((data: PotData) => {
    setPots(prevPots => {
      // Add new pot data (pots are typically not updated, just added)
      return [...prevPots, data];
    });
  }, []);

  const handleConnect = useCallback(() => {
    setIsConnected(true);
    setConnectionError(null);
  }, []);

  const handleDisconnect = useCallback(() => {
    setIsConnected(false);
  }, []);

  const handleError = useCallback((error: Error) => {
    setConnectionError(error.message);
    setIsConnected(false);
  }, []);

  // Update callbacks when they change
  useEffect(() => {
    callbacksRef.current = {
      onTracks: handleTracks,
      onPots: handlePots,
      onConnect: handleConnect,
      onDisconnect: handleDisconnect,
      onError: handleError,
    };
  }, [handleTracks, handlePots, handleConnect, handleDisconnect, handleError]);

  const connect = useCallback((newPort: number) => {
    setConnectionError(null);
    setPort(newPort);
    socketService.connect(newPort, callbacksRef.current);
  }, []);

  const disconnect = useCallback(() => {
    socketService.disconnect();
    setIsConnected(false);
    setPort(null);
  }, []);

  const clearData = useCallback(() => {
    setTracks([]);
    setPots([]);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      socketService.disconnect();
    };
  }, []);

  // Update connection state based on socket service
  useEffect(() => {
    const checkConnection = () => {
      const connected = socketService.isConnected();
      const currentPort = socketService.getPort();
      
      setIsConnected(connected);
      setPort(currentPort);
    };

    // Check connection state periodically
    const interval = setInterval(checkConnection, 1000);
    
    // Initial check
    checkConnection();

    return () => clearInterval(interval);
  }, []);

  return {
    tracks,
    pots,
    isConnected,
    port,
    connectionError,
    connect,
    disconnect,
    clearData,
  };
};
