import { io, Socket } from 'socket.io-client';

export interface TrackData {
  id: string;
  tag: string;
  x: number;
  y: number;
  z: number;
  activity: number;
}

export interface PotData {
  x: number;
  y: number;
  z: number;
  E: number;
}

export interface SocketServiceCallbacks {
  onTracks?: (data: TrackData) => void;
  onPots?: (data: PotData) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Error) => void;
}

class SocketService {
  private socket: Socket | null = null;
  private port: number | null = null;
  private callbacks: SocketServiceCallbacks = {};

  connect(port: number, callbacks: SocketServiceCallbacks = {}): void {
    if (this.socket && this.port === port) {
      console.log('Socket already connected to port', port);
      return;
    }

    this.disconnect();
    this.callbacks = callbacks;
    this.port = port;

    const socketUrl = `http://localhost:${port}`;
    console.log('Connecting to socket:', socketUrl);

    this.socket = io(socketUrl, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      },
      transports: ['websocket', 'polling']
    });

    this.socket.on('connect', () => {
      console.log('Socket connected to port', port);
      this.callbacks.onConnect?.();
    });

    this.socket.on('disconnect', () => {
      console.log('Socket disconnected from port', port);
      this.callbacks.onDisconnect?.();
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      this.callbacks.onError?.(error);
    });

    this.socket.on('tracks', (data: TrackData) => {
      console.log('Received tracks data:', data);
      this.callbacks.onTracks?.(data);
    });

    this.socket.on('pots', (data: PotData) => {
      console.log('Received pots data:', data);
      this.callbacks.onPots?.(data);
    });
  }

  disconnect(): void {
    if (this.socket) {
      console.log('Disconnecting socket from port', this.port);
      this.socket.disconnect();
      this.socket = null;
      this.port = null;
    }
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  getPort(): number | null {
    return this.port;
  }

  // Emit events to server if needed
  emit(event: string, data: any): void {
    if (this.socket) {
      this.socket.emit(event, data);
    }
  }
}

export const socketService = new SocketService();
