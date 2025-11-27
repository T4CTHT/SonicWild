const API_BASE_URL = 'http://localhost:3000';

export interface DeviceConnection {
  ipAddress: string;
  userId: string;
  password: string;
}

export interface DeviceSettings {
  projectName: string;
  deviceId: string;
  recordMin: number;
  pauseMin: number;
  wakeTime: string;
  sleepTime: string;
  ipAddress: string;
  userId: string;
  password: string;
}

export interface CommandRequest {
  ipAddress: string;
  userId: string;
  password: string;
  commandType: string;
  filterValue?: string;
}

export interface GlobalSettings {
  deviceId: string;
  pauseMin: string;
  projectName: string;
  recordMin: string;
  sleepTime: string;
  wakeTime: string;
  PortForSession?: number;
}

class ApiService {
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API Error: ${response.status} - ${errorText}`);
    }

    // Handle text responses (like command outputs)
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('text/html')) {
      return response.text() as T;
    }

    return response.json();
  }

  // Sync device values and get current settings
  async syncDeviceValues(connection: DeviceConnection): Promise<GlobalSettings> {
    return this.request<GlobalSettings>('/sync-values', {
      method: 'POST',
      body: JSON.stringify(connection),
    });
  }

  // Get global settings
  async getGlobalSettings(): Promise<GlobalSettings> {
    return this.request<GlobalSettings>('/global-settings');
  }

  // Update device settings
  async updateSettings(settings: DeviceSettings): Promise<string> {
    return this.request<string>('/updateSettings', {
      method: 'POST',
      body: JSON.stringify(settings),
    });
  }

  // Run command on device
  async runCommand(command: CommandRequest): Promise<string> {
    return this.request<string>('/run-command', {
      method: 'POST',
      body: JSON.stringify(command),
    });
  }

  // Stop command on device
  async stopCommand(connection: DeviceConnection): Promise<string> {
    return this.request<string>('/stop-command', {
      method: 'POST',
      body: JSON.stringify(connection),
    });
  }

  // Device Simulation - REMOVED
  // Simulation functionality has been removed to prevent automatic data parsing

  // Project Management
  async saveProject(projectData: {
    name: string;
  }): Promise<{ success: boolean; projectId: string; project: any }> {
    return this.request<{ success: boolean; projectId: string; project: any }>('/save-project', {
      method: 'POST',
      body: JSON.stringify(projectData),
    });
  }

  async getProjects(): Promise<any[]> {
    return this.request<any[]>('/projects');
  }

  async getProject(projectId: string): Promise<any> {
    return this.request<any>(`/project/${projectId}`);
  }

  async deleteProject(projectId: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/project/${projectId}`, {
      method: 'DELETE',
    });
  }

  async updateProjectSettings(projectId: string, settings: any, baseLocation?: any, micLocations?: any[]): Promise<{ success: boolean; project: any }> {
    return this.request<{ success: boolean; project: any }>('/update-project-settings', {
      method: 'POST',
      body: JSON.stringify({ projectId, settings, baseLocation, micLocations }),
    });
  }

  // Mic Location Management
  async saveMicLocation(micData: {
    id?: string;
    name: string;
    lat: number;
    lng: number;
    deployed?: boolean;
    signalStrength?: 'strong' | 'medium' | 'weak';
    battery?: number;
    memory?: number;
    online?: boolean;
    deviceId?: string;
    projectId?: string;
  }): Promise<{ success: boolean; mic: any }> {
    return this.request<{ success: boolean; mic: any }>('/save-mic-location', {
      method: 'POST',
      body: JSON.stringify(micData),
    });
  }

  async getMicLocations(projectId?: string): Promise<any[]> {
    const url = projectId ? `/mic-locations?projectId=${projectId}` : '/mic-locations';
    return this.request<any[]>(url);
  }

  async getMicLocation(micId: string): Promise<any> {
    return this.request<any>(`/mic-location/${micId}`);
  }

  async deleteMicLocation(micId: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/mic-location/${micId}`, {
      method: 'DELETE',
    });
  }

  // Device Configuration Management
  async saveDeviceConfig(deviceData: {
    id?: string;
    ip: string;
    deviceId: string;
    projectName: string;
    recordMin?: number;
    pauseMin?: number;
    wakeTime?: string;
    sleepTime?: string;
    userId?: string;
    password?: string;
    isRealDevice?: boolean;
  }): Promise<{ success: boolean; device: any }> {
    return this.request<{ success: boolean; device: any }>('/save-device-config', {
      method: 'POST',
      body: JSON.stringify(deviceData),
    });
  }

  async getDeviceConfigs(): Promise<any[]> {
    return this.request<any[]>('/device-configs');
  }

  async getDeviceConfig(deviceId: string): Promise<any> {
    return this.request<any>(`/device-config/${deviceId}`);
  }

  // Global Settings - REMOVED
  // All settings are now project-based

  // Database Statistics
  async getDatabaseStats(): Promise<any> {
    return this.request<any>('/database-stats');
  }

  // Search
  async searchProjects(query: string): Promise<any[]> {
    return this.request<any[]>(`/search/projects?q=${encodeURIComponent(query)}`);
  }

  async searchMicLocations(query: string): Promise<any[]> {
    return this.request<any[]>(`/search/mic-locations?q=${encodeURIComponent(query)}`);
  }

  async searchDeviceConfigs(query: string): Promise<any[]> {
    return this.request<any[]>(`/search/device-configs?q=${encodeURIComponent(query)}`);
  }
}

export const apiService = new ApiService();
