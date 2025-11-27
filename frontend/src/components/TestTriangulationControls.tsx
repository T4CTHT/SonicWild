import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Target, Play, Pause, RotateCcw } from 'lucide-react';

// Test triangulation points
const TEST_POINTS = [
  { lat: 12.946600, lng: 77.678250 },
  { lat: 12.946550, lng: 77.678200 },
  { lat: 12.946525, lng: 77.678275 },
  { lat: 12.946575, lng: 77.678175 },
  { lat: 12.946625, lng: 77.678225 },
  { lat: 12.946500, lng: 77.678225 },
  { lat: 12.946575, lng: 77.678275 },
  { lat: 12.946575, lng: 77.678125 },
  { lat: 12.946650, lng: 77.678175 },
  { lat: 12.946525, lng: 77.678175 },
  { lat: 12.946600, lng: 77.678300 },
  { lat: 12.946550, lng: 77.678300 },
  { lat: 12.946500, lng: 77.678275 },
  { lat: 12.946650, lng: 77.678275 },
  { lat: 12.946625, lng: 77.678125 },
  { lat: 12.946525, lng: 77.678125 },
  { lat: 12.946600, lng: 77.678100 },
  { lat: 12.946550, lng: 77.678100 },
  { lat: 12.946575, lng: 77.678325 },
  { lat: 12.946575, lng: 77.678075 }
];

interface TestTriangulationControlsProps {
  onPointsUpdate: (points: any[]) => void;
  isActive: boolean;
  onToggle: (active: boolean) => void;
}

export const TestTriangulationControls: React.FC<TestTriangulationControlsProps> = ({
  onPointsUpdate,
  isActive,
  onToggle
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Auto-play simulation - add points one by one
  useEffect(() => {
    if (!isPlaying || !isActive) return;

    const interval = setInterval(() => {
      setCurrentIndex(prev => {
        const nextIndex = (prev + 1) % TEST_POINTS.length;
        
        // Create triangulation point with metadata
        const point = {
          comboID: `TEST_${nextIndex}`,
          lat: TEST_POINTS[nextIndex].lat,
          lng: TEST_POINTS[nextIndex].lng,
          timestamp: Date.now(),
          status: ['Strong', 'Medium', 'Weak'][Math.floor(Math.random() * 3)] as any,
          coherence: 0.8 + Math.random() * 0.2,
          stdDevRelMag: Math.random() * 0.05,
          radius: 10 + Math.random() * 40,
          confidenceLevel: ['Strong', 'Medium', 'Weak'][Math.floor(Math.random() * 3)] as any,
          originIP: '192.168.0.84',
          displayUntil: Date.now() + 5000 // 5 seconds display
        };

        // Get existing points and add new one
        onPointsUpdate([point]);
        
        return nextIndex;
      });
    }, 1000); // Add a new point every second

    return () => clearInterval(interval);
  }, [isPlaying, isActive, onPointsUpdate]);

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentIndex(0);
    onPointsUpdate([]);
  };

  const handleAddAll = () => {
    const allPoints = TEST_POINTS.map((point, index) => ({
      comboID: `TEST_${index}`,
      lat: point.lat,
      lng: point.lng,
      timestamp: Date.now(),
      status: 'Winner' as any,
      coherence: 0.9,
      stdDevRelMag: 0.02,
      radius: 25,
      confidenceLevel: 'Strong' as any,
      originIP: '192.168.0.84',
      displayUntil: Date.now() + 30000 // 30 seconds display
    }));
    
    onPointsUpdate(allPoints);
    setIsPlaying(false);
  };

  return (
    <div className="flex items-center gap-3 p-3 bg-purple-50 border border-purple-200 rounded-lg">
      <div className="flex items-center gap-2">
        <Target className="w-5 h-5 text-purple-600" />
        <span className="font-medium text-purple-900">Test Mode</span>
      </div>
      
      <Badge variant="outline" className="bg-white">
        {currentIndex + 1} / {TEST_POINTS.length}
      </Badge>

      <div className="flex gap-2">
        <Button
          size="sm"
          variant={isPlaying ? "destructive" : "default"}
          onClick={handlePlayPause}
          disabled={!isActive}
        >
          {isPlaying ? (
            <>
              <Pause className="w-4 h-4 mr-1" />
              Pause
            </>
          ) : (
            <>
              <Play className="w-4 h-4 mr-1" />
              Play
            </>
          )}
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={handleAddAll}
          disabled={!isActive}
        >
          Show All
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={handleReset}
        >
          <RotateCcw className="w-4 h-4 mr-1" />
          Reset
        </Button>
      </div>

      <div className="text-xs text-purple-700 ml-auto">
        Simulated triangulation data
      </div>
    </div>
  );
};

// Hook for test triangulation data
export const useTestTriangulationData = () => {
  const [testPoints, setTestPoints] = useState<any[]>([]);
  const [isTestMode, setIsTestMode] = useState(false);

  const addTestPoints = (points: any[]) => {
    setTestPoints(prev => {
      // Remove duplicates by comboID and add new points
      const existingIds = new Set(prev.map(p => p.comboID));
      const newPoints = points.filter(p => !existingIds.has(p.comboID));
      return [...prev, ...newPoints];
    });
  };

  const clearTestPoints = () => {
    setTestPoints([]);
  };

  // Auto-cleanup expired points
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setTestPoints(prev => 
        prev.filter(point => !point.displayUntil || point.displayUntil > now)
      );
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return {
    testPoints,
    isTestMode,
    setIsTestMode,
    addTestPoints,
    clearTestPoints
  };
};

