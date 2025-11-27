import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  BarChart3,
  Activity,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2
} from "lucide-react";

interface SpectrogramData {
  micId: string;
  frequencies: number[];
  amplitudes: number[][];
  timeRange: [number, number];
  isActive: boolean;
}

interface ParallelSpectrogramProps {
  micArrays: string[];
  selectedMics?: string[];
  onMicToggle?: (micId: string) => void;
}

const ParallelSpectrogram = ({ micArrays, selectedMics = [], onMicToggle }: ParallelSpectrogramProps) => {
  const [viewMode, setViewMode] = useState<'grid' | 'stacked' | 'overlay'>('grid');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeRange, setActiveRange] = useState<'full' | '1k' | '5k' | '10k'>('full');

  // Mock spectrogram data
  const spectrogramData: SpectrogramData[] = micArrays.map(micId => ({
    micId,
    frequencies: Array.from({ length: 50 }, (_, i) => i * 400), // 0-20kHz
    amplitudes: Array.from({ length: 100 }, () => 
      Array.from({ length: 50 }, () => Math.random() * 100)
    ),
    timeRange: [0, 60], // 60 seconds
    isActive: selectedMics.includes(micId)
  }));

  const getFrequencyRange = () => {
    switch (activeRange) {
      case '1k': return [0, 1000];
      case '5k': return [0, 5000];
      case '10k': return [0, 10000];
      default: return [0, 20000];
    }
  };

  const SpectrogramView = ({ data }: { data: SpectrogramData }) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h4 className="font-medium">{data.micId}</h4>
          <Badge variant={data.isActive ? "default" : "outline"}>
            {data.isActive ? "Active" : "Inactive"}
          </Badge>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onMicToggle?.(data.micId)}
          >
            {data.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </Button>
        </div>
      </div>
      
      <div className={`relative bg-black rounded border border-border overflow-hidden ${
        isFullscreen ? 'h-32' : 'h-24'
      }`}>
        {/* Simulated Spectrogram */}
        <div className="absolute inset-0">
          {data.amplitudes.map((timeSlice, timeIndex) => (
            <div
              key={timeIndex}
              className="absolute top-0 bottom-0"
              style={{ 
                left: `${(timeIndex / data.amplitudes.length) * 100}%`,
                width: `${100 / data.amplitudes.length}%`
              }}
            >
              {timeSlice.map((amplitude, freqIndex) => (
                <div
                  key={freqIndex}
                  className="absolute"
                  style={{
                    bottom: `${(freqIndex / timeSlice.length) * 100}%`,
                    height: `${100 / timeSlice.length}%`,
                    backgroundColor: `hsl(${240 + amplitude * 1.2}, 70%, ${30 + amplitude * 0.7}%)`,
                    opacity: data.isActive ? amplitude / 100 : 0.3
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        
        {/* Frequency Labels */}
        <div className="absolute left-0 top-0 bottom-0 w-8 bg-muted/90 border-r border-border">
          <div className="h-full flex flex-col justify-between text-xs p-1">
            <span>{getFrequencyRange()[1] / 1000}k</span>
            <span>{getFrequencyRange()[1] / 2000}k</span>
            <span>0</span>
          </div>
        </div>
        
        {/* Time Labels */}
        <div className="absolute bottom-0 left-8 right-0 h-6 bg-muted/90 border-t border-border">
          <div className="h-full flex justify-between items-center text-xs px-2">
            <span>0s</span>
            <span>30s</span>
            <span>60s</span>
          </div>
        </div>

        {/* Activity Indicator */}
        {data.isActive && (
          <div className="absolute top-2 right-2">
            <Activity className="w-4 h-4 text-accent animate-pulse" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <Card className="card-professional">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          <h3 className="text-lg font-semibold">Parallel Spectrogram Viewer</h3>
        </div>
        
        <div className="flex items-center gap-2">
          <Select value={viewMode} onValueChange={(value: any) => setViewMode(value)}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="grid">Grid View</SelectItem>
              <SelectItem value="stacked">Stacked</SelectItem>
              <SelectItem value="overlay">Overlay</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={activeRange} onValueChange={(value: any) => setActiveRange(value)}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="full">20kHz</SelectItem>
              <SelectItem value="10k">10kHz</SelectItem>
              <SelectItem value="5k">5kHz</SelectItem>
              <SelectItem value="1k">1kHz</SelectItem>
            </SelectContent>
          </Select>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsFullscreen(!isFullscreen)}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {viewMode === 'grid' && (
        <div className={`grid gap-4 ${
          spectrogramData.length === 1 ? 'grid-cols-1' :
          spectrogramData.length === 2 ? 'grid-cols-2' :
          'grid-cols-3'
        }`}>
          {spectrogramData.map((data) => (
            <SpectrogramView key={data.micId} data={data} />
          ))}
        </div>
      )}

      {viewMode === 'stacked' && (
        <div className="space-y-4">
          {spectrogramData.map((data) => (
            <SpectrogramView key={data.micId} data={data} />
          ))}
        </div>
      )}

      {viewMode === 'overlay' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Combined Spectrograms</h4>
            <div className="flex gap-1">
              {spectrogramData.map((data, index) => (
                <div
                  key={data.micId}
                  className="flex items-center gap-1 text-xs"
                >
                  <div 
                    className="w-3 h-3 rounded"
                    style={{ backgroundColor: `hsl(${index * 120}, 70%, 50%)` }}
                  />
                  <span>{data.micId}</span>
                </div>
              ))}
            </div>
          </div>
          
          <div className={`relative bg-black rounded border border-border overflow-hidden ${
            isFullscreen ? 'h-48' : 'h-32'
          }`}>
            {/* Combined Overlay View */}
            <div className="absolute inset-0">
              {spectrogramData.map((data, dataIndex) => (
                <div key={data.micId} className="absolute inset-0" style={{ 
                  opacity: data.isActive ? 0.7 : 0.2 
                }}>
                  {data.amplitudes.map((timeSlice, timeIndex) => (
                    <div
                      key={timeIndex}
                      className="absolute top-0 bottom-0"
                      style={{ 
                        left: `${(timeIndex / data.amplitudes.length) * 100}%`,
                        width: `${100 / data.amplitudes.length}%`
                      }}
                    >
                      {timeSlice.map((amplitude, freqIndex) => (
                        <div
                          key={freqIndex}
                          className="absolute"
                          style={{
                            bottom: `${(freqIndex / timeSlice.length) * 100}%`,
                            height: `${100 / timeSlice.length}%`,
                            backgroundColor: `hsl(${dataIndex * 120}, 70%, ${30 + amplitude * 0.7}%)`,
                            opacity: amplitude / 100
                          }}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="mt-4 flex items-center justify-between p-3 bg-muted/30 rounded-lg">
        <div className="flex gap-2">
          <Badge variant="outline">
            {spectrogramData.filter(d => d.isActive).length} / {spectrogramData.length} Active
          </Badge>
          <Badge variant="outline">
            Range: {activeRange === 'full' ? '20kHz' : activeRange}
          </Badge>
        </div>
        
        <div className="text-sm text-muted-foreground">
          Real-time frequency analysis across all microphone arrays
        </div>
      </div>
    </Card>
  );
};

export default ParallelSpectrogram;