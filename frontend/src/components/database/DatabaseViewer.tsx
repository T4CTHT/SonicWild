import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { apiService } from '@/services/api';
import { 
  Database, 
  Search, 
  Download, 
  Upload, 
  RefreshCw,
  FileText,
  MapPin,
  Radio,
  Settings,
  BarChart3,
  Loader2,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';

const DatabaseViewer: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [micLocations, setMicLocations] = useState<any[]>([]);
  const [deviceConfigs, setDeviceConfigs] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  // Load all database data
  const loadDatabaseData = async () => {
    setIsLoading(true);
    try {
      const [statsData, projectsData, micsData, devicesData] = await Promise.all([
        apiService.getDatabaseStats(),
        apiService.getProjects(),
        apiService.getMicLocations(),
        apiService.getDeviceConfigs()
      ]);

      setStats(statsData);
      setProjects(projectsData);
      setMicLocations(micsData);
      setDeviceConfigs(devicesData);
    } catch (error) {
      console.error('Error loading database data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDatabaseData();
  }, []);

  const handleSearch = async (query: string) => {
    if (!query.trim()) {
      loadDatabaseData();
      return;
    }

    try {
      const [projectsResults, micsResults, devicesResults] = await Promise.all([
        apiService.searchProjects(query),
        apiService.searchMicLocations(query),
        apiService.searchDeviceConfigs(query)
      ]);

      setProjects(projectsResults);
      setMicLocations(micsResults);
      setDeviceConfigs(devicesResults);
    } catch (error) {
      console.error('Search error:', error);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin mr-2" />
        <span>Loading database...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Database className="w-6 h-6" />
            Database Viewer
          </h1>
          <p className="text-muted-foreground">
            View and manage ZODAS TXT database
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={loadDatabaseData}
            disabled={isLoading}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              // Download database file
              window.open('/api/download-database', '_blank');
            }}
          >
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Search */}
      <Card className="p-4">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <Label htmlFor="search">Search Database</Label>
            <Input
              id="search"
              placeholder="Search projects, mics, or devices..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                handleSearch(e.target.value);
              }}
            />
          </div>
          <Button
            onClick={() => handleSearch(searchQuery)}
            disabled={isLoading}
          >
            <Search className="w-4 h-4 mr-2" />
            Search
          </Button>
        </div>
      </Card>

      {/* Database Stats */}
      {stats && (
        <Card className="p-4">
          <h3 className="font-semibold mb-4">Database Statistics</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{stats.projects}</div>
              <div className="text-sm text-muted-foreground">Projects</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{stats.micLocations}</div>
              <div className="text-sm text-muted-foreground">Mic Locations</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{stats.deviceConfigs}</div>
              <div className="text-sm text-muted-foreground">Device Configs</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">
                {formatFileSize(require('fs').statSync?.('zodas_database.txt')?.size || 0)}
              </div>
              <div className="text-sm text-muted-foreground">File Size</div>
            </div>
          </div>
        </Card>
      )}

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="mics">Mic Locations</TabsTrigger>
          <TabsTrigger value="devices">Device Configs</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Project Overview */}
            <Card className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Project Overview
              </h3>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Total Projects:</span>
                  <span className="ml-2 font-medium">{projects.length}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Active Projects:</span>
                  <span className="ml-2 font-medium">{projects.filter(p => p.micLocations?.length > 0).length}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Total Mic Locations:</span>
                  <span className="ml-2 font-medium">{micLocations.length}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Deployed Mics:</span>
                  <span className="ml-2 font-medium">{micLocations.filter(m => m.deployed).length}</span>
                </div>
              </div>
            </Card>

            {/* Recent Activity */}
            <Card className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Recent Activity
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Projects Created:</span>
                  <span className="font-medium">{projects.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Mics Deployed:</span>
                  <span className="font-medium">{micLocations.filter(m => m.deployed).length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Devices Online:</span>
                  <span className="font-medium">{deviceConfigs.filter(d => d.isRealDevice).length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Database Size:</span>
                  <span className="font-medium">{formatFileSize(1024)}</span>
                </div>
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* Projects Tab */}
        <TabsContent value="projects">
          <div className="space-y-2">
            {projects.map((project) => (
              <Card key={project.id} className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">{project.name}</h4>
                    <p className="text-sm text-muted-foreground">{project.description}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span>Created: {formatDate(project.createdAt)}</span>
                      <span>Mics: {micLocations.filter(m => m.projectId === project.id).length}</span>
                    </div>
                  </div>
                  <Badge variant="outline">
                    {micLocations.filter(m => m.projectId === project.id).length} mics
                  </Badge>
                </div>
              </Card>
            ))}
            {projects.length === 0 && (
              <Card className="p-8 text-center">
                <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No projects found</h3>
                <p className="text-muted-foreground">
                  {searchQuery ? 'Try a different search term' : 'Create your first project'}
                </p>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Mic Locations Tab */}
        <TabsContent value="mics">
          <div className="space-y-2">
            {micLocations.map((mic) => (
              <Card key={mic.id} className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">{mic.name}</h4>
                    <p className="text-sm text-muted-foreground">
                      {mic.lat.toFixed(6)}, {mic.lng.toFixed(6)}
                    </p>
                    <div className="flex items-center gap-4 mt-2 text-xs">
                      <span className={`flex items-center gap-1 ${
                        mic.online ? 'text-green-600' : 'text-red-600'
                      }`}>
                        <CheckCircle className="w-3 h-3" />
                        {mic.online ? 'Online' : 'Offline'}
                      </span>
                      <span>Battery: {mic.battery}%</span>
                      <span>Signal: {mic.signalStrength}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={mic.deployed ? "status-online" : "status-offline"}>
                      {mic.deployed ? 'Deployed' : 'Not Deployed'}
                    </Badge>
                    <Badge className={mic.online ? "status-online" : "status-offline"}>
                      {mic.online ? 'Online' : 'Offline'}
                    </Badge>
                  </div>
                </div>
              </Card>
            ))}
            {micLocations.length === 0 && (
              <Card className="p-8 text-center">
                <MapPin className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No mic locations found</h3>
                <p className="text-muted-foreground">
                  {searchQuery ? 'Try a different search term' : 'Add mic locations to your projects'}
                </p>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Device Configs Tab */}
        <TabsContent value="devices">
          <div className="space-y-2">
            {deviceConfigs.map((device) => (
              <Card key={device.id} className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">{device.deviceId}</h4>
                    <p className="text-sm text-muted-foreground">{device.ip}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span>Project: {device.projectName}</span>
                      <span>Record: {device.recordMin}min</span>
                      <span>Schedule: {device.wakeTime}-{device.sleepTime}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={device.isRealDevice ? "status-online" : "status-warning"}>
                      {device.isRealDevice ? 'Real Device' : 'Simulated'}
                    </Badge>
                    <Badge variant="outline">
                      {device.ip}
                    </Badge>
                  </div>
                </div>
              </Card>
            ))}
            {deviceConfigs.length === 0 && (
              <Card className="p-8 text-center">
                <Radio className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No device configs found</h3>
                <p className="text-muted-foreground">
                  {searchQuery ? 'Try a different search term' : 'Connect devices to save configurations'}
                </p>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>

    </div>
  );
};

export default DatabaseViewer;
