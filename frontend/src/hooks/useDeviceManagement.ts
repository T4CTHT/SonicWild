import { useState, useCallback } from 'react';
import { apiService, DeviceConnection, DeviceSettings, GlobalSettings } from '@/services/api';

export interface UseDeviceManagementReturn {
  // Connection state
  isConnecting: boolean;
  connectionError: string | null;
  isConnected: boolean;
  connectedDevices: any[];
  
  // Device settings
  globalSettings: GlobalSettings | null;
  isSettingsLoading: boolean;
  settingsError: string | null;
  
  // Command execution
  isCommandRunning: boolean;
  commandOutput: string | null;
  commandError: string | null;
  
  // Actions
  connectDevices: (connection: DeviceConnection) => Promise<GlobalSettings>;
  updateSettings: (settings: DeviceSettings) => Promise<string>;
  runCommand: (command: { ipAddress: string; userId: string; password: string; commandType: string; filterValue?: string }) => Promise<string>;
  stopCommand: (connection: DeviceConnection) => Promise<string>;
  getGlobalSettings: () => Promise<GlobalSettings>;
  clearErrors: () => void;
  loadConnectionState: () => void;
  saveConnectionState: (devices: any[]) => void;
}

export const useDeviceManagement = (): UseDeviceManagementReturn => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectedDevices, setConnectedDevices] = useState<any[]>([]);
  
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings | null>(null);
  const [isSettingsLoading, setIsSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  
  const [isCommandRunning, setIsCommandRunning] = useState(false);
  const [commandOutput, setCommandOutput] = useState<string | null>(null);
  const [commandError, setCommandError] = useState<string | null>(null);

  const connectDevices = useCallback(async (connection: DeviceConnection): Promise<GlobalSettings> => {
    setIsConnecting(true);
    setConnectionError(null);
    
    try {
      const settings = await apiService.syncDeviceValues(connection);
      setGlobalSettings(settings);
      return settings;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to connect to device';
      setConnectionError(errorMessage);
      throw error;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const updateSettings = useCallback(async (settings: DeviceSettings): Promise<string> => {
    setIsSettingsLoading(true);
    setSettingsError(null);
    
    try {
      const result = await apiService.updateSettings(settings);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to update settings';
      setSettingsError(errorMessage);
      throw error;
    } finally {
      setIsSettingsLoading(false);
    }
  }, []);

  const runCommand = useCallback(async (command: { ipAddress: string; userId: string; password: string; commandType: string; filterValue?: string }): Promise<string> => {
    setIsCommandRunning(true);
    setCommandError(null);
    setCommandOutput(null);
    
    try {
      const result = await apiService.runCommand(command);
      setCommandOutput(result);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to run command';
      setCommandError(errorMessage);
      throw error;
    } finally {
      setIsCommandRunning(false);
    }
  }, []);

  const stopCommand = useCallback(async (connection: DeviceConnection): Promise<string> => {
    setIsCommandRunning(true);
    setCommandError(null);
    
    try {
      const result = await apiService.stopCommand(connection);
      setCommandOutput(result);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to stop command';
      setCommandError(errorMessage);
      throw error;
    } finally {
      setIsCommandRunning(false);
    }
  }, []);

  const getGlobalSettings = useCallback(async (): Promise<GlobalSettings> => {
    setIsSettingsLoading(true);
    setSettingsError(null);
    
    try {
      const settings = await apiService.getGlobalSettings();
      setGlobalSettings(settings);
      return settings;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get settings';
      setSettingsError(errorMessage);
      throw error;
    } finally {
      setIsSettingsLoading(false);
    }
  }, []);

  const clearErrors = useCallback(() => {
    setConnectionError(null);
    setSettingsError(null);
    setCommandError(null);
  }, []);

  const loadConnectionState = useCallback(() => {
    try {
      const savedDevices = localStorage.getItem('connectedDevices');
      const savedConnectionState = localStorage.getItem('deviceConnectionState');
      
      if (savedDevices) {
        const devices = JSON.parse(savedDevices);
        setConnectedDevices(devices);
        setIsConnected(devices.length > 0);
        console.log('Loaded connection state:', { deviceCount: devices.length, isConnected: devices.length > 0 });
      }
      
      if (savedConnectionState) {
        const state = JSON.parse(savedConnectionState);
        setIsConnected(state.isConnected);
      }
    } catch (error) {
      console.error('Error loading connection state:', error);
    }
  }, []);

  const saveConnectionState = useCallback((devices: any[]) => {
    try {
      setConnectedDevices(devices);
      setIsConnected(devices.length > 0);
      
      localStorage.setItem('connectedDevices', JSON.stringify(devices));
      localStorage.setItem('deviceConnectionState', JSON.stringify({ 
        isConnected: devices.length > 0,
        connectedDevices: devices,
        lastUpdated: new Date().toISOString()
      }));
      
      console.log('Saved connection state:', { deviceCount: devices.length, isConnected: devices.length > 0 });
    } catch (error) {
      console.error('Error saving connection state:', error);
    }
  }, []);

  return {
    isConnecting,
    connectionError,
    isConnected,
    connectedDevices,
    globalSettings,
    isSettingsLoading,
    settingsError,
    isCommandRunning,
    commandOutput,
    commandError,
    connectDevices,
    updateSettings,
    runCommand,
    stopCommand,
    getGlobalSettings,
    clearErrors,
    loadConnectionState,
    saveConnectionState,
  };
};
