import React, { createContext, useContext, useState, ReactNode } from 'react';

interface DeviceInfo {
  ip: string;
  config: {
    device_id: string;
    project_name: string;
    record: string;
    pause: string;
    wake: string;
    sleep: string;
  };
  battery: string;
  signal: string;
  memory: string;
  error?: string;
}

interface DeviceContextType {
  connectedDevice: DeviceInfo | null;
  setConnectedDevice: (device: DeviceInfo | null) => void;
  deviceSettings: any;
  setDeviceSettings: (settings: any) => void;
  isConnected: boolean;
  setIsConnected: (connected: boolean) => void;
}

const DeviceContext = createContext<DeviceContextType | undefined>(undefined);

export const useDevice = () => {
  const context = useContext(DeviceContext);
  if (context === undefined) {
    throw new Error('useDevice must be used within a DeviceProvider');
  }
  return context;
};

interface DeviceProviderProps {
  children: ReactNode;
}

export const DeviceProvider: React.FC<DeviceProviderProps> = ({ children }) => {
  const [connectedDevice, setConnectedDevice] = useState<DeviceInfo | null>(null);
  const [deviceSettings, setDeviceSettings] = useState<any>(null);
  const [isConnected, setIsConnected] = useState(false);

  return (
    <DeviceContext.Provider
      value={{
        connectedDevice,
        setConnectedDevice,
        deviceSettings,
        setDeviceSettings,
        isConnected,
        setIsConnected,
      }}
    >
      {children}
    </DeviceContext.Provider>
  );
};
