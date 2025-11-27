# ZODAS System Integration Guide

## Overview
This document describes the integrated ZODAS system that combines real device detection with simulation fallback for testing and development.

## System Architecture

### 1. Device Detection Flow
```
1. Auto-detect real ZODAS devices on network
2. If no real devices found → Fall back to simulation
3. User can connect to either real or simulated devices
4. All devices provide same interface for visualization
```

### 2. Key Components

#### Backend (server.js)
- **Real Device Support**: SSH connection to actual ZODAS devices
- **Device Simulator**: Mimics real device behavior with pre-recorded data
- **Project Management**: Local JSON file storage for projects and mic locations
- **API Endpoints**: RESTful API for frontend communication

#### Frontend (React + TypeScript)
- **Device Scanner**: Auto-detects devices with fallback to simulation
- **Setup Page**: Complete project configuration workflow
- **Live Visualization**: 3D sphere plot with real-time data
- **Archive Viewer**: Playback of recorded data

#### Core JS Files (public/js/)
- **sphere-plot.js**: Field-tested 3D visualization (unchanged)
- **pi_commands_script.js**: Device command interface
- **socket-connection.js**: Real-time data handling

## Installation & Setup

### 1. Install Dependencies
```bash
# Backend dependencies
npm install

# Frontend dependencies
cd frontend
npm install
```

### 2. Start the System
```bash
# Terminal 1: Start backend server
node server.js

# Terminal 2: Start frontend
cd frontend
npm run dev

# Terminal 3: Start device simulator (optional)
node device_simulator.js
```

### 3. Test the System
```bash
# Run comprehensive test
node test_system.js
```

## Usage Flow

### 1. Device Discovery
1. Open http://localhost:5173
2. Click "Scan & Connect" in Device Discovery section
3. System will:
   - First scan for real ZODAS devices
   - If none found, load simulated devices
   - Display all available devices with status indicators

### 2. Device Connection
1. Click on any discovered device
2. System will:
   - Connect to real device (if available)
   - OR start simulation for testing
   - Load device settings and configuration

### 3. Project Setup
1. Navigate to Setup page
2. Follow 6-step setup process:
   - Base Camp Setup (GPS location)
   - Map Loading & Coverage
   - Mic Placement Planning
   - Device Connection
   - Recording Settings
   - Test & Deploy

### 4. Live Monitoring
1. Navigate to Live Visualization
2. View real-time 3D sphere plot
3. Data comes from:
   - Real devices (if connected)
   - Simulated devices (for testing)

## API Endpoints

### Device Management
- `GET /simulate-devices` - Get simulated devices
- `POST /start-device-simulation` - Start device simulation
- `POST /stop-device-simulation` - Stop device simulation
- `GET /device-status/:deviceIp` - Get device status
- `GET /running-devices` - Get running devices

### Project Management
- `POST /save-project` - Save project configuration
- `GET /projects` - Get all projects
- `GET /project/:projectId` - Get specific project

### Real Device Communication
- `POST /sync-values` - Sync with real device
- `POST /updateSettings` - Update device settings
- `POST /run-command` - Execute device commands
- `POST /stop-command` - Stop device commands

## Data Flow

### Real Device Path
```
Real Device → SSH → Backend → Socket.IO → Frontend → 3D Visualization
```

### Simulation Path
```
JSON Data → Device Simulator → TCP → Backend → Socket.IO → Frontend → 3D Visualization
```

## File Structure

```
DesktopViewer/
├── server.js                 # Main backend server
├── device_simulator.js       # Device simulation logic
├── test_system.js           # System test script
├── projects.json            # Local project storage
├── frontend/                # React frontend
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── services/        # API services
│   │   └── pages/           # Main pages
│   └── public/js/           # Core JS files
└── public/                  # Static files
    ├── js/                  # Legacy JS files
    └── html/                # HTML pages
```

## Configuration

### Device Simulation
The device simulator uses pre-recorded data from:
- `1507250909_ChatakX1_pots.json` - Potentials data
- `1507250909_ChatakX1_tracks.json` - Tracks data

### Real Device Credentials
Default credentials for real devices:
- Username: `chatak`
- Password: `chatak`

### Port Configuration
- Backend API: `3000`
- Frontend Dev: `5173`
- TCP Data: `9002` (tracks), `9003` (pots)
- Socket.IO: Dynamic ports assigned per session

## Troubleshooting

### No Devices Found
1. Check if real devices are on network
2. Verify device credentials
3. System will automatically fall back to simulation

### Simulation Not Working
1. Ensure backend server is running
2. Check if data files exist
3. Verify TCP ports 9002/9003 are available

### Frontend Issues
1. Check if backend is running on port 3000
2. Verify API endpoints are responding
3. Check browser console for errors

## Development Notes

### Adding New Features
1. Backend: Add endpoints in `server.js`
2. Frontend: Add API calls in `api.ts`
3. Components: Update React components as needed
4. Core JS: Modify existing files in `public/js/`

### Testing
- Use `test_system.js` for comprehensive testing
- Real devices: Test with actual ZODAS hardware
- Simulation: Test with pre-recorded data

### Deployment
- Backend: Deploy `server.js` with dependencies
- Frontend: Build with `npm run build`
- Data: Ensure data files are accessible
- Network: Configure firewall for required ports

## Future Enhancements

1. **Multi-device Support**: Handle multiple real devices simultaneously
2. **Advanced Simulation**: More realistic device behavior simulation
3. **Data Persistence**: Database integration for projects
4. **Real-time Analytics**: Advanced data analysis features
5. **Mobile Support**: Responsive design for mobile devices

