const fs = require('fs');
const path = require('path');

class DatabaseManager {
  constructor(dbFile = 'zodas_database.txt') {
    this.dbFile = dbFile;
    this.data = this.loadDatabase();
  }

  // Load database from TXT file
  loadDatabase() {
    try {
      if (!fs.existsSync(this.dbFile)) {
        this.initializeDatabase();
        return this.getDefaultData();
      }

      const content = fs.readFileSync(this.dbFile, 'utf8');
      const parsedData = this.parseDatabase(content);
      console.log('📁 Database loaded from file:', this.dbFile);
      console.log('📊 Projects found:', parsedData.projects.length);
      return parsedData;
    } catch (error) {
      console.error('Error loading database:', error);
      return this.getDefaultData();
    }
  }

  // Reload database from file (useful when file is manually edited)
  reloadDatabase() {
    console.log('🔄 Reloading database from file...');
    this.data = this.loadDatabase();
    return this.data;
  }

  // Initialize empty database
  initializeDatabase() {
    const defaultData = this.getDefaultData();
    this.saveDatabase(defaultData);
  }

  // Get default database structure
  getDefaultData() {
    return {
      projects: [],
      micLocations: [],
      deviceConfigs: [],
      metadata: {
        version: '1.0',
        created: new Date().toISOString(),
        lastModified: new Date().toISOString()
      }
    };
  }

  // Parse database content from TXT format
  parseDatabase(content) {
    const lines = content.split('\n');
    const data = this.getDefaultData();
    let currentSection = null;
    let currentObject = null;
    let inObject = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      if (line.startsWith('[') && line.endsWith(']')) {
        // Section header
        currentSection = line.slice(1, -1);
        currentObject = null;
        inObject = false;
      } else if (line.startsWith('{')) {
        // Object start
        currentObject = {};
        inObject = true;
      } else if (line.startsWith('}') && inObject) {
        // Object end - save to appropriate section
        if (currentSection === 'projects') {
          data.projects.push(currentObject);
        } else if (currentSection === 'micLocations') {
          data.micLocations.push(currentObject);
        } else if (currentSection === 'deviceConfigs') {
          data.deviceConfigs.push(currentObject);
        }
        currentObject = null;
        inObject = false;
      } else if (line.includes(':') && inObject) {
        // Key-value pair within object
        const colonIndex = line.indexOf(':');
        const key = line.substring(0, colonIndex).trim();
        const value = line.substring(colonIndex + 1).trim();
        currentObject[key] = this.parseValue(value);
      } else if (line.includes(':') && currentSection === 'metadata') {
        // Metadata
        const colonIndex = line.indexOf(':');
        const key = line.substring(0, colonIndex).trim();
        const value = line.substring(colonIndex + 1).trim();
        data.metadata[key] = this.parseValue(value);
      }
    }

    return data;
  }

  // Parse value based on type
  parseValue(value) {
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (value === 'null') return null;
    if (value.startsWith('{') && value.endsWith('}')) {
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    }
    if (value.startsWith('[') && value.endsWith(']')) {
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    }
    if (!isNaN(value) && value !== '') {
      return parseFloat(value);
    }
    return value;
  }

  // Save database to TXT file
  saveDatabase(data) {
    try {
      let content = '';
      
      // Metadata
      content += '[metadata]\n';
      for (const [key, value] of Object.entries(data.metadata)) {
        content += `${key}: ${this.stringifyValue(value)}\n`;
      }
      content += '\n';


      // Projects
      content += '[projects]\n';
      data.projects.forEach(project => {
        content += '{\n';
        for (const [key, value] of Object.entries(project)) {
          content += `  ${key}: ${this.stringifyValue(value)}\n`;
        }
        content += '}\n';
      });
      content += '\n';

      // Mic Locations
      content += '[micLocations]\n';
      data.micLocations.forEach(mic => {
        content += '{\n';
        for (const [key, value] of Object.entries(mic)) {
          content += `  ${key}: ${this.stringifyValue(value)}\n`;
        }
        content += '}\n';
      });
      content += '\n';

      // Device Configs
      content += '[deviceConfigs]\n';
      data.deviceConfigs.forEach(device => {
        content += '{\n';
        for (const [key, value] of Object.entries(device)) {
          content += `  ${key}: ${this.stringifyValue(value)}\n`;
        }
        content += '}\n';
      });

      fs.writeFileSync(this.dbFile, content, 'utf8');
      data.metadata.lastModified = new Date().toISOString();
      this.data = data;
    } catch (error) {
      console.error('Error saving database:', error);
      throw error;
    }
  }

  // Stringify value for storage
  stringifyValue(value) {
    if (typeof value === 'object' && value !== null) {
      return JSON.stringify(value);
    }
    return String(value);
  }

  // Project Management
  saveProject(projectData) {
    const project = {
      id: projectData.id || Date.now().toString(),
      name: projectData.name,
      description: projectData.description || '',
      baseLocation: projectData.baseLocation,
      micLocations: projectData.micLocations || [],
      settings: projectData.settings || {},
      createdAt: projectData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Remove existing project with same ID
    this.data.projects = this.data.projects.filter(p => p.id !== project.id);
    this.data.projects.push(project);
    this.saveDatabase(this.data);
    return project;
  }

  getProject(projectId) {
    return this.data.projects.find(p => p.id === projectId);
  }

  getAllProjects() {
    return this.data.projects;
  }

  deleteProject(projectId) {
    this.data.projects = this.data.projects.filter(p => p.id !== projectId);
    this.saveDatabase(this.data);
  }

  // Mic Location Management
  saveMicLocation(micData) {
    const mic = {
      id: micData.id || Date.now().toString(),
      name: micData.name,
      lat: micData.lat,
      lng: micData.lng,
      deployed: micData.deployed || false,
      signalStrength: micData.signalStrength || 'medium',
      battery: micData.battery || 100,
      memory: micData.memory || 0,
      online: micData.online || false,
      deviceId: micData.deviceId || null,
      projectId: micData.projectId || null,
      createdAt: micData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Remove existing mic with same ID
    this.data.micLocations = this.data.micLocations.filter(m => m.id !== mic.id);
    this.data.micLocations.push(mic);
    this.saveDatabase(this.data);
    return mic;
  }

  getMicLocation(micId) {
    return this.data.micLocations.find(m => m.id === micId);
  }

  getMicLocationsByProject(projectId) {
    return this.data.micLocations.filter(m => m.projectId === projectId);
  }

  getAllMicLocations() {
    return this.data.micLocations;
  }

  deleteMicLocation(micId) {
    this.data.micLocations = this.data.micLocations.filter(m => m.id !== micId);
    this.saveDatabase(this.data);
  }

  // Device Configuration Management
  saveDeviceConfig(deviceData) {
    const device = {
      id: deviceData.id || Date.now().toString(),
      ip: deviceData.ip,
      deviceId: deviceData.deviceId,
      projectName: deviceData.projectName,
      recordMin: deviceData.recordMin || 0,
      pauseMin: deviceData.pauseMin || 0,
      wakeTime: deviceData.wakeTime || '00:00',
      sleepTime: deviceData.sleepTime || '00:00',
      userId: deviceData.userId || 'chatak',
      password: deviceData.password || 'chatak',
      isRealDevice: deviceData.isRealDevice || false,
      lastConnected: deviceData.lastConnected || new Date().toISOString(),
      createdAt: deviceData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Remove existing device with same ID
    this.data.deviceConfigs = this.data.deviceConfigs.filter(d => d.id !== device.id);
    this.data.deviceConfigs.push(device);
    this.saveDatabase(this.data);
    return device;
  }

  getDeviceConfig(deviceId) {
    return this.data.deviceConfigs.find(d => d.id === deviceId);
  }

  getDeviceConfigByIp(ip) {
    return this.data.deviceConfigs.find(d => d.ip === ip);
  }

  getAllDeviceConfigs() {
    return this.data.deviceConfigs;
  }

  deleteDeviceConfig(deviceId) {
    this.data.deviceConfigs = this.data.deviceConfigs.filter(d => d.id !== deviceId);
    this.saveDatabase(this.data);
  }


  // Quick Access Methods
  getDatabaseStats() {
    return {
      projects: this.data.projects.length,
      micLocations: this.data.micLocations.length,
      deviceConfigs: this.data.deviceConfigs.length,
      lastModified: this.data.metadata.lastModified
    };
  }

  // Backup and Restore
  backupDatabase(backupFile) {
    const backupPath = backupFile || `zodas_backup_${Date.now()}.txt`;
    fs.copyFileSync(this.dbFile, backupPath);
    return backupPath;
  }

  restoreDatabase(backupFile) {
    if (fs.existsSync(backupFile)) {
      fs.copyFileSync(backupFile, this.dbFile);
      this.data = this.loadDatabase();
      return true;
    }
    return false;
  }

  // Search functionality
  searchProjects(query) {
    return this.data.projects.filter(project => 
      project.name.toLowerCase().includes(query.toLowerCase()) ||
      project.description.toLowerCase().includes(query.toLowerCase())
    );
  }

  searchMicLocations(query) {
    return this.data.micLocations.filter(mic => 
      mic.name.toLowerCase().includes(query.toLowerCase()) ||
      mic.deviceId?.toLowerCase().includes(query.toLowerCase())
    );
  }

  searchDeviceConfigs(query) {
    return this.data.deviceConfigs.filter(device => 
      device.deviceId.toLowerCase().includes(query.toLowerCase()) ||
      device.ip.includes(query) ||
      device.projectName.toLowerCase().includes(query.toLowerCase())
    );
  }
}

module.exports = DatabaseManager;
