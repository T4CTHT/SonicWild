import { useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

export interface TriangulationPoint {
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
}

interface UseTriangulationDataResult {
  activePoints: TriangulationPoint[];
  allPoints: TriangulationPoint[];
  isConnected: boolean;
  connect: (serverUrl: string) => void;
  disconnect: () => void;
  clearPoints: () => void;
  setFadeDuration: (seconds: number) => void;
}

export const useTriangulationData = (
  fadeDuration: number = 5
): UseTriangulationDataResult => {
  const [activePoints, setActivePoints] = useState<TriangulationPoint[]>([]);
  const [allPoints, setAllPoints] = useState<TriangulationPoint[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const cleanupIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback((serverUrl: string) => {
    if (socketRef.current?.connected) {
      console.log('Already connected to triangulation server');
      return;
    }

    console.log('🔌 Connecting to triangulation server:', serverUrl);
    
    const socket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      console.log('✅ Connected to triangulation server', serverUrl);
      setIsConnected(true);
    });

    socket.on('disconnect', () => {
      console.log('❌ Disconnected from triangulation server');
      setIsConnected(false);
    });

    socket.on('triangulatedPosition', (data: Omit<TriangulationPoint, 'displayUntil'>) => {
      const point: TriangulationPoint = {
        ...data,
        displayUntil: Date.now() + fadeDuration * 1000,
      };

      console.log(`📍 Triangulated Position Received:
        → ComboID: ${point.comboID}
        → Lat/Lng: ${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}
        → Confidence: ${point.confidenceLevel}
        → Radius: ${point.radius.toFixed(2)}m
        → Coherence: ${point.coherence.toFixed(3)}
        → StdDevRelMag: ${point.stdDevRelMag.toFixed(4)}
        → Origin IP: ${point.originIP}
        → Status: ${point.status}
        → Display Until: ${new Date(point.displayUntil).toLocaleTimeString()}
      `);

      setAllPoints(prev => [...prev, point]);
      setActivePoints(prev => {
        const filtered = prev.filter(p => p.comboID !== point.comboID);
        return [...filtered, point];
      });
    });


    socket.on('connect_error', (error) => {
      console.error('❌ Connection error:', error);
    });

    socketRef.current = socket;
  }, [fadeDuration]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      console.log('🔌 Disconnecting from triangulation server');
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    }
  }, []);

  const clearPoints = useCallback(() => {
    setActivePoints([]);
    setAllPoints([]);
  }, []);

  const setFadeDuration = useCallback((seconds: number) => {
    // This is handled by the parent component passing a new fadeDuration
    // We keep this function for consistency with the interface
  }, []);

  // Cleanup expired points
  useEffect(() => {
    cleanupIntervalRef.current = setInterval(() => {
      const now = Date.now();
      setActivePoints(prev => 
        prev.filter(point => !point.displayUntil || point.displayUntil > now)
      );
    }, 1000);

    return () => {
      if (cleanupIntervalRef.current) {
        clearInterval(cleanupIntervalRef.current);
      }
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
      if (cleanupIntervalRef.current) {
        clearInterval(cleanupIntervalRef.current);
      }
    };
  }, [disconnect]);

  return {
    activePoints,
    allPoints,
    isConnected,
    connect,
    disconnect,
    clearPoints,
    setFadeDuration,
  };
};