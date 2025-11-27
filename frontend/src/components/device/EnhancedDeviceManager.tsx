import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { 
  Download,
  Upload,
  Edit3,
  Trash2,
  HardDrive,
  FileAudio,
  Wifi,
  Settings,
  RefreshCw
} from "lucide-react";

interface DeviceManagerProps {
  devices: Array<{
    id: string;
    name: string;
    originalId: string;
    battery: number;
    memory: number;
    filesCount: number;
    online: boolean;
    lastSync: string;
  }>;
  onDeviceRename: (deviceId: string, newName: string) => void;
  onFileTransfer: (deviceId: string) => void;
  onDiagnostics: (deviceId: string) => void;
}

const EnhancedDeviceManager = ({ 
  devices, 
  onDeviceRename, 
  onFileTransfer, 
  onDiagnostics 
}: DeviceManagerProps) => {
  const [editingDevice, setEditingDevice] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [transferringDevice, setTransferringDevice] = useState<string | null>(null);

  const handleStartEdit = (device: { id: string; name: string }) => {
    setEditingDevice(device.id);
    setNewName(device.name);
  };

  const handleSaveEdit = (deviceId: string) => {
    if (newName.trim()) {
      onDeviceRename(deviceId, newName.trim());
      setEditingDevice(null);
      setNewName("");
      toast.success("Device renamed successfully");
    }
  };

  const handleCancelEdit = () => {
    setEditingDevice(null);
    setNewName("");
  };

  const handleFileTransfer = async (deviceId: string) => {
    setTransferringDevice(deviceId);
    toast.info("Starting file transfer...");
    
    // Simulate file transfer
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    onFileTransfer(deviceId);
    setTransferringDevice(null);
    toast.success("Files transferred successfully");
  };

  const handleDiagnostics = (deviceId: string) => {
    onDiagnostics(deviceId);
    toast.info("Running diagnostics...");
  };

  return (
    <Card className="card-professional">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Settings className="w-5 h-5 text-primary" />
          Enhanced Device Management
        </h3>
        
        <Button variant="outline" onClick={() => window.location.reload()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh All
        </Button>
      </div>

      <div className="space-y-4">
        {devices.map((device) => (
          <div
            key={device.id}
            className="p-4 rounded-lg border border-border bg-muted/20 space-y-4"
          >
            {/* Device Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {editingDevice === device.id ? (
                  <div className="flex items-center gap-2">
                    <Input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-32 h-8"
                      autoFocus
                    />
                    <Button
                      size="sm"
                      onClick={() => handleSaveEdit(device.id)}
                    >
                      Save
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCancelEdit}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h4 className="font-medium text-lg">{device.name}</h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleStartEdit(device)}
                    >
                      <Edit3 className="w-3 h-3" />
                    </Button>
                  </div>
                )}
                
                <Badge variant="outline" className="text-xs">
                  {device.originalId}
                </Badge>
                
                <Badge className={device.online ? "status-online" : "status-offline"}>
                  <Wifi className="w-3 h-3 mr-1" />
                  {device.online ? "Online" : "Offline"}
                </Badge>
              </div>
            </div>

            {/* Device Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Battery</div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all ${
                        device.battery > 70 ? 'bg-secondary' :
                        device.battery > 30 ? 'bg-warning' : 'bg-destructive'
                      }`}
                      style={{ width: `${device.battery}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">{device.battery}%</span>
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Memory</div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary transition-all"
                      style={{ width: `${device.memory}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">{device.memory}%</span>
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Audio Files</div>
                <div className="flex items-center gap-1">
                  <FileAudio className="w-4 h-4 text-accent" />
                  <span className="text-sm font-medium">{device.filesCount} files</span>
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Last Sync</div>
                <div className="text-sm">{device.lastSync}</div>
              </div>
            </div>

            {/* Device Actions */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleFileTransfer(device.id)}
                disabled={!device.online || transferringDevice === device.id}
              >
                {transferringDevice === device.id ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Transfer Files
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDiagnostics(device.id)}
                disabled={!device.online}
              >
                <HardDrive className="w-4 h-4 mr-2" />
                Diagnostics
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                disabled={!device.online}
              >
                <Upload className="w-4 h-4 mr-2" />
                Upload Config
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Clear Data
              </Button>
            </div>

            {/* Transfer Progress */}
            {transferringDevice === device.id && (
              <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Transferring audio files...</span>
                  <span className="text-sm text-muted-foreground">75%</span>
                </div>
                <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-primary transition-all duration-500"
                    style={{ width: '75%' }}
                  />
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Transferred 15/20 files (2.3 GB / 3.1 GB)
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Bulk Actions */}
      <div className="mt-6 p-4 bg-muted/30 rounded-lg">
        <div className="flex items-center justify-between">
          <h4 className="font-medium">Bulk Actions</h4>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-2" />
              Transfer All Files
            </Button>
            <Button variant="outline" size="sm">
              <RefreshCw className="w-4 h-4 mr-2" />
              Sync All Devices
            </Button>
            <Button variant="outline" size="sm">
              <Settings className="w-4 h-4 mr-2" />
              Batch Configure
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default EnhancedDeviceManager;