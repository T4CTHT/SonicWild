import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { 
  Play, 
  Pause, 
  Square, 
  SkipBack, 
  SkipForward,
  Volume2,
  BarChart3,
  MapPin,
  Calendar,
  Clock,
  FileAudio,
  Download,
  Eye,
  Settings,
  Loader2,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';

interface ArchiveFile {
  id: string;
  name: string;
  date: string;
  time: string;
  duration: number; // in seconds
  size: number; // in MB
  micId: string;
  location: {
    lat: number;
    lng: number;
  };
  project: string;
  type: 'audio' | 'data' | 'both';
  status: 'available' | 'processing' | 'error';
}

interface ArchiveViewerProps {
  projectId?: string;
  onPlayback: (file: ArchiveFile) => void;
  onViewData: (file: ArchiveFile) => void;
}

const ArchiveViewer: React.FC<ArchiveViewerProps> = ({ 
  projectId, 
  onPlayback, 
  onViewData 
}) => {
  const [files, setFiles] = useState<ArchiveFile[]>([]);
  const [filteredFiles, setFilteredFiles] = useState<ArchiveFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<ArchiveFile | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [filter, setFilter] = useState({
    search: '',
    micId: '',
    dateFrom: '',
    dateTo: '',
    type: 'all'
  });
  const [isLoading, setIsLoading] = useState(true);

  // Load archive files (simulated data)
  useEffect(() => {
    const loadArchiveFiles = async () => {
      setIsLoading(true);
      
      // Simulate loading archive files
      const mockFiles: ArchiveFile[] = [
        {
          id: '1',
          name: 'Forest_Study_2024_MA001_20241201_060000',
          date: '2024-12-01',
          time: '06:00:00',
          duration: 1800, // 30 minutes
          size: 45.2,
          micId: 'MA-001',
          location: { lat: 12.950339, lng: 77.688126 },
          project: 'Forest_Study_2024',
          type: 'both',
          status: 'available'
        },
        {
          id: '2',
          name: 'Forest_Study_2024_MA002_20241201_060000',
          date: '2024-12-01',
          time: '06:00:00',
          duration: 1800,
          size: 43.8,
          micId: 'MA-002',
          location: { lat: 12.950500, lng: 77.688300 },
          project: 'Forest_Study_2024',
          type: 'both',
          status: 'available'
        },
        {
          id: '3',
          name: 'Forest_Study_2024_MA003_20241201_060000',
          date: '2024-12-01',
          time: '06:00:00',
          duration: 1800,
          size: 44.1,
          micId: 'MA-003',
          location: { lat: 12.950200, lng: 77.688500 },
          project: 'Forest_Study_2024',
          type: 'both',
          status: 'available'
        },
        {
          id: '4',
          name: 'Forest_Study_2024_MA001_20241201_063000',
          date: '2024-12-01',
          time: '06:30:00',
          duration: 1800,
          size: 46.3,
          micId: 'MA-001',
          location: { lat: 12.950339, lng: 77.688126 },
          project: 'Forest_Study_2024',
          type: 'both',
          status: 'available'
        },
        {
          id: '5',
          name: 'Forest_Study_2024_MA002_20241201_063000',
          date: '2024-12-01',
          time: '06:30:00',
          duration: 1800,
          size: 44.7,
          micId: 'MA-002',
          location: { lat: 12.950500, lng: 77.688300 },
          project: 'Forest_Study_2024',
          type: 'both',
          status: 'processing'
        }
      ];

      setFiles(mockFiles);
      setFilteredFiles(mockFiles);
      setIsLoading(false);
    };

    loadArchiveFiles();
  }, [projectId]);

  // Filter files based on search criteria
  useEffect(() => {
    let filtered = files;

    if (filter.search) {
      filtered = filtered.filter(file => 
        file.name.toLowerCase().includes(filter.search.toLowerCase()) ||
        file.micId.toLowerCase().includes(filter.search.toLowerCase())
      );
    }

    if (filter.micId) {
      filtered = filtered.filter(file => file.micId === filter.micId);
    }

    if (filter.dateFrom) {
      filtered = filtered.filter(file => file.date >= filter.dateFrom);
    }

    if (filter.dateTo) {
      filtered = filtered.filter(file => file.date <= filter.dateTo);
    }

    if (filter.type !== 'all') {
      filtered = filtered.filter(file => file.type === filter.type);
    }

    setFilteredFiles(filtered);
  }, [files, filter]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (sizeInMB: number) => {
    if (sizeInMB < 1) {
      return `${(sizeInMB * 1024).toFixed(0)} KB`;
    }
    return `${sizeInMB.toFixed(1)} MB`;
  };

  const handlePlay = (file: ArchiveFile) => {
    setSelectedFile(file);
    setIsPlaying(true);
    setCurrentTime(0);
    onPlayback(file);
  };

  const handlePause = () => {
    setIsPlaying(false);
  };

  const handleStop = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    setSelectedFile(null);
  };

  const handleViewData = (file: ArchiveFile) => {
    onViewData(file);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'available':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'processing':
        return <Loader2 className="w-4 h-4 text-yellow-500 animate-spin" />;
      case 'error':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-gray-500" />;
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'audio':
        return <FileAudio className="w-4 h-4" />;
      case 'data':
        return <BarChart3 className="w-4 h-4" />;
      case 'both':
        return <Volume2 className="w-4 h-4" />;
      default:
        return <FileAudio className="w-4 h-4" />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin mr-2" />
        <span>Loading archive files...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Archive Viewer</h1>
          <p className="text-muted-foreground">
            Browse and playback recorded audio and data files
          </p>
        </div>
        <Badge variant="outline">
          {filteredFiles.length} files found
        </Badge>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <h3 className="font-semibold mb-4">Filters</h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <Label htmlFor="search">Search</Label>
            <Input
              id="search"
              placeholder="Search files..."
              value={filter.search}
              onChange={(e) => setFilter(prev => ({ ...prev, search: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="micId">Microphone</Label>
            <select
              id="micId"
              value={filter.micId}
              onChange={(e) => setFilter(prev => ({ ...prev, micId: e.target.value }))}
              className="w-full p-2 border border-border rounded-md"
            >
              <option value="">All Mics</option>
              <option value="MA-001">MA-001</option>
              <option value="MA-002">MA-002</option>
              <option value="MA-003">MA-003</option>
            </select>
          </div>
          <div>
            <Label htmlFor="dateFrom">From Date</Label>
            <Input
              id="dateFrom"
              type="date"
              value={filter.dateFrom}
              onChange={(e) => setFilter(prev => ({ ...prev, dateFrom: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="dateTo">To Date</Label>
            <Input
              id="dateTo"
              type="date"
              value={filter.dateTo}
              onChange={(e) => setFilter(prev => ({ ...prev, dateTo: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="type">File Type</Label>
            <select
              id="type"
              value={filter.type}
              onChange={(e) => setFilter(prev => ({ ...prev, type: e.target.value }))}
              className="w-full p-2 border border-border rounded-md"
            >
              <option value="all">All Types</option>
              <option value="audio">Audio Only</option>
              <option value="data">Data Only</option>
              <option value="both">Audio + Data</option>
            </select>
          </div>
        </div>
      </Card>

      {/* File List */}
      <div className="space-y-2">
        {filteredFiles.map((file) => (
          <Card 
            key={file.id} 
            className={`p-4 cursor-pointer transition-all ${
              selectedFile?.id === file.id 
                ? 'border-primary bg-primary/10' 
                : 'border-border hover:border-primary/50'
            }`}
            onClick={() => setSelectedFile(file)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                {getStatusIcon(file.status)}
                <div className="flex items-center gap-2">
                  {getTypeIcon(file.type)}
                  <div>
                    <div className="font-medium">{file.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {file.micId} • {file.date} {file.time}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <div className="text-right text-sm">
                  <div>{formatDuration(file.duration)}</div>
                  <div className="text-muted-foreground">{formatFileSize(file.size)}</div>
                </div>
                
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleViewData(file);
                    }}
                    disabled={file.status !== 'available'}
                  >
                    <Eye className="w-4 h-4 mr-1" />
                    View Data
                  </Button>
                  <Button
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePlay(file);
                    }}
                    disabled={file.status !== 'available'}
                  >
                    <Play className="w-4 h-4 mr-1" />
                    Play
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Playback Controls */}
      {selectedFile && (
        <Card className="p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Now Playing</h3>
                <p className="text-sm text-muted-foreground">{selectedFile.name}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleStop}
                >
                  <Square className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  onClick={isPlaying ? handlePause : () => handlePlay(selectedFile)}
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Progress 
                value={(currentTime / selectedFile.duration) * 100} 
                className="w-full" 
              />
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>{formatDuration(currentTime)}</span>
                <span>{formatDuration(selectedFile.duration)}</span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="speed">Speed:</Label>
                <select
                  id="speed"
                  value={playbackSpeed}
                  onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
                  className="p-1 border border-border rounded"
                >
                  <option value={0.5}>0.5x</option>
                  <option value={1}>1x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2x</option>
                </select>
              </div>
              
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">
                  {selectedFile.location.lat.toFixed(6)}, {selectedFile.location.lng.toFixed(6)}
                </span>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Empty State */}
      {filteredFiles.length === 0 && (
        <Card className="p-8 text-center">
          <FileAudio className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">No files found</h3>
          <p className="text-muted-foreground">
            Try adjusting your filters or check if files are still processing.
          </p>
        </Card>
      )}
    </div>
  );
};

export default ArchiveViewer;

