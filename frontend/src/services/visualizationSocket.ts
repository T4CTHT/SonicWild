// Socket.IO service for real-time visualization data
import { io, Socket } from 'socket.io-client';

class VisualizationSocket {
  private socket: Socket | null = null;
  private isConnected = false;

  constructor() {
    this.connect();
  }

  private connect() {
    try {
      this.socket = io('http://localhost:3000', {
        transports: ['websocket', 'polling'],
        timeout: 20000,
      });

      this.socket.on('connect', () => {
        console.log('✅ Connected to visualization server');
        this.isConnected = true;
      });

      this.socket.on('disconnect', () => {
        console.log('❌ Disconnected from visualization server');
        this.isConnected = false;
      });

      this.socket.on('connect_error', (error) => {
        console.error('❌ Connection error:', error);
        this.isConnected = false;
      });

    } catch (error) {
      console.error('❌ Failed to initialize socket:', error);
    }
  }

  public onTracks(callback: (data: any) => void) {
    if (this.socket) {
      this.socket.on('tracks', callback);
    }
  }

  public onPots(callback: (data: any) => void) {
    if (this.socket) {
      this.socket.on('pots', callback);
    }
  }

  public offTracks(callback: (data: any) => void) {
    if (this.socket) {
      this.socket.off('tracks', callback);
    }
  }

  public offPots(callback: (data: any) => void) {
    if (this.socket) {
      this.socket.off('pots', callback);
    }
  }

  public getConnectionStatus(): boolean {
    return this.isConnected;
  }

  public disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }
}

export default VisualizationSocket;
