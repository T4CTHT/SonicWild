// Data Simulator for ZODAS Visualization
// Simulates real-time data by sending JSON data to TCP ports 9002 and 9003

interface PotData {
  timeStamp: number;
  src: Array<{
    x: number;
    y: number;
    z: number;
    E: number;
  }>;
}

interface TrackData {
  timeStamp: number;
  src: Array<{
    id: number;
    tag: string;
    x: number;
    y: number;
    z: number;
    activity: number;
  }>;
}

class DataSimulator {
  private potsData: PotData[] = [];
  private tracksData: TrackData[] = [];
  private isSimulating = false;
  private simulationInterval: NodeJS.Timeout | null = null;
  private currentIndex = 0;
  private playbackSpeed = 1; // 1 = normal speed, 2 = 2x speed, etc.

  constructor() {
    this.loadData();
  }

  private async loadData() {
    try {
      // Load pots data
      const potsResponse = await fetch('/1507250909_ChatakX1_pots.json');
      const potsText = await potsResponse.text();
      this.potsData = this.parseJSONLines(potsText);

      // Load tracks data
      const tracksResponse = await fetch('/1507250909_ChatakX1_tracks.json');
      const tracksText = await tracksResponse.text();
      this.tracksData = this.parseJSONLines(tracksText);

      console.log(`Loaded ${this.potsData.length} pots records and ${this.tracksData.length} tracks records`);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  }

  private parseJSONLines(text: string): any[] {
    const lines = text.trim().split('\n');
    return lines.map(line => {
      try {
        return JSON.parse(line);
      } catch (error) {
        console.warn('Failed to parse JSON line:', line);
        return null;
      }
    }).filter(item => item !== null);
  }

  public startSimulation() {
    if (this.isSimulating) return;
    
    this.isSimulating = true;
    this.currentIndex = 0;
    
    console.log('Starting data simulation...');
    
    // Send data every 100ms (10 FPS)
    this.simulationInterval = setInterval(() => {
      this.sendData();
    }, 100 / this.playbackSpeed);
  }

  public stopSimulation() {
    if (!this.isSimulating) return;
    
    this.isSimulating = false;
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
    }
    
    console.log('Stopped data simulation');
  }

  public setPlaybackSpeed(speed: number) {
    this.playbackSpeed = Math.max(0.1, Math.min(10, speed));
    
    if (this.isSimulating) {
      this.stopSimulation();
      this.startSimulation();
    }
  }

  private sendData() {
    if (this.currentIndex >= this.potsData.length || this.currentIndex >= this.tracksData.length) {
      // Loop back to beginning
      this.currentIndex = 0;
    }

    // Send pots data
    if (this.potsData[this.currentIndex]) {
      this.sendToPort(9003, this.potsData[this.currentIndex]);
    }

    // Send tracks data
    if (this.tracksData[this.currentIndex]) {
      this.sendToPort(9002, this.tracksData[this.currentIndex]);
    }

    this.currentIndex++;
  }

  private sendToPort(port: number, data: any) {
    // Create a simple HTTP request to the backend to simulate TCP data
    fetch(`http://localhost:3000/simulate-data`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        port,
        data
      })
    }).catch(error => {
      console.warn(`Failed to send data to port ${port}:`, error);
    });
  }

  public getProgress(): number {
    if (this.potsData.length === 0) return 0;
    return (this.currentIndex / this.potsData.length) * 100;
  }

  public getTotalRecords(): number {
    return Math.min(this.potsData.length, this.tracksData.length);
  }

  public getCurrentRecord(): number {
    return this.currentIndex;
  }
}

export default DataSimulator;
