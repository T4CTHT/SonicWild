import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { apiService } from '@/services/api';
import { 
  FolderOpen, 
  Plus, 
  Check, 
  Loader2,
  Calendar,
  MapPin,
  Radio,
  AlertTriangle,
  CheckCircle
} from 'lucide-react';

interface Project {
  id: string;
  name: string;
  description?: string;
  baseLocation?: { lat: number; lng: number };
  micLocations?: any[];
  settings?: any;
  createdAt: string;
  updatedAt: string;
}

interface ProjectSelectorProps {
  onProjectSelect: (project: Project) => void;
  selectedProjectId?: string;
}

const ProjectSelector: React.FC<ProjectSelectorProps> = ({ 
  onProjectSelect, 
  selectedProjectId 
}) => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Load projects from database
  const loadProjects = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const projectsData = await apiService.getProjects();
      setProjects(projectsData);
    } catch (error) {
      console.error('Error loading projects:', error);
      setError('Failed to load projects from database');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  // Create new project
  const handleCreateProject = async () => {
    if (!newProjectName.trim()) {
      setError('Project name is required');
      return;
    }

    setIsCreating(true);
    setError(null);

    try {
      const projectData = {
        name: newProjectName.trim()
      };

      console.log('Creating project with data:', projectData);
      const response = await apiService.saveProject(projectData);
      
      if (response.success) {
        // Reload projects to include the new one
        await loadProjects();
        
        // Select the new project
        const newProject = projects.find(p => p.id === response.projectId) || response.project;
        if (newProject) {
          onProjectSelect(newProject);
        }
        
        // Reset form
        setNewProjectName('');
        setShowCreateForm(false);
        setError(null);
        
        // Redirect to device connection page for new project
        window.location.href = '/device-connection';
      }
    } catch (error) {
      console.error('Error creating project:', error);
      setError('Failed to create project');
    } finally {
      setIsCreating(false);
    }
  };

  // Select existing project
  const handleSelectProject = (project: Project) => {
    onProjectSelect(project);
  };

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  // Get project stats
  const getProjectStats = (project: Project) => {
    const micCount = project.micLocations?.length || 0;
    const deployedMics = project.micLocations?.filter(m => m.deployed).length || 0;
    return { micCount, deployedMics };
  };

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          <span>Loading projects from database...</span>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <FolderOpen className="w-5 h-5" />
            Select Project
          </h2>
          <p className="text-sm text-muted-foreground">
            Choose an existing project or create a new one
          </p>
        </div>
        <Button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="button-professional"
        >
          <Plus className="w-4 h-4 mr-2" />
          New Project
        </Button>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Create New Project Form */}
      {showCreateForm && (
        <Card className="p-4 border-primary/20 bg-primary/5">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Create New Project
          </h3>
          <div className="space-y-4">
            <div>
              <Label htmlFor="projectName">Project Name</Label>
              <Input
                id="projectName"
                placeholder="Enter project name..."
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleCreateProject()}
                disabled={isCreating}
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleCreateProject}
                disabled={isCreating || !newProjectName.trim()}
                className="button-professional"
              >
                {isCreating ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 mr-2" />
                )}
                Create Project
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowCreateForm(false);
                  setNewProjectName('');
                  setError(null);
                }}
                disabled={isCreating}
              >
                Cancel
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Projects List */}
      <div className="space-y-2">
        {projects.length === 0 ? (
          <Card className="p-8 text-center">
            <FolderOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No Projects Found</h3>
            <p className="text-muted-foreground mb-4">
              Create your first project to get started
            </p>
            <Button
              onClick={() => setShowCreateForm(true)}
              className="button-professional"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create First Project
            </Button>
          </Card>
        ) : (
          projects.map((project) => {
            const stats = getProjectStats(project);
            const isSelected = selectedProjectId === project.id;
            
            return (
              <Card 
                key={project.id} 
                className={`p-4 cursor-pointer transition-all ${
                  isSelected 
                    ? 'border-primary bg-primary/10 ring-2 ring-primary/20' 
                    : 'border-border hover:border-primary/50 hover:bg-primary/5'
                }`}
                onClick={() => handleSelectProject(project)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <h4 className="font-medium text-lg">{project.name}</h4>
                      {isSelected && (
                        <Badge className="status-online">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Selected
                        </Badge>
                      )}
                    </div>
                    
                    {project.description && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {project.description}
                      </p>
                    )}
                    
                    <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>Created: {formatDate(project.createdAt)}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        <span>Mics: {stats.micCount}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Radio className="w-3 h-3" />
                        <span>Deployed: {stats.deployedMics}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">
                      {stats.micCount} mics
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectProject(project);
                      }}
                    >
                      Select
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

    </div>
  );
};

export default ProjectSelector;
