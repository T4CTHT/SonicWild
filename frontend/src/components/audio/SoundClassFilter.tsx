import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { 
  Bird,
  Wind,
  Waves,
  TreePine,
  Truck,
  Users,
  Volume2,
  VolumeX,
  Filter
} from "lucide-react";

const SoundClassFilter = () => {
  const [enabledClasses, setEnabledClasses] = useState({
    birds: true,
    mammals: true,
    insects: false,
    wind: true,
    water: false,
    vehicles: false,
    human: true,
    unknown: true
  });

  const [globalMute, setGlobalMute] = useState(false);

  const soundClasses = [
    { 
      id: 'birds', 
      label: 'Bird Calls', 
      icon: Bird, 
      color: 'bg-blue-500',
      count: 127,
      recent: true
    },
    { 
      id: 'mammals', 
      label: 'Mammal Sounds', 
      icon: TreePine, 
      color: 'bg-green-500',
      count: 45,
      recent: true
    },
    { 
      id: 'insects', 
      label: 'Insect Activity', 
      icon: Wind, 
      color: 'bg-yellow-500',
      count: 203,
      recent: false
    },
    { 
      id: 'wind', 
      label: 'Wind/Weather', 
      icon: Wind, 
      color: 'bg-gray-500',
      count: 89,
      recent: true
    },
    { 
      id: 'water', 
      label: 'Water Sounds', 
      icon: Waves, 
      color: 'bg-cyan-500',
      count: 34,
      recent: false
    },
    { 
      id: 'vehicles', 
      label: 'Vehicles', 
      icon: Truck, 
      color: 'bg-red-500',
      count: 12,
      recent: false
    },
    { 
      id: 'human', 
      label: 'Human Activity', 
      icon: Users, 
      color: 'bg-purple-500',
      count: 67,
      recent: true
    },
    { 
      id: 'unknown', 
      label: 'Unclassified', 
      icon: Volume2, 
      color: 'bg-muted',
      count: 156,
      recent: true
    }
  ];

  const handleClassToggle = (classId: string) => {
    setEnabledClasses(prev => ({
      ...prev,
      [classId]: !prev[classId as keyof typeof prev]
    }));
  };

  const enableAll = () => {
    const allEnabled = Object.keys(enabledClasses).reduce((acc, key) => ({
      ...acc,
      [key]: true
    }), {} as typeof enabledClasses);
    setEnabledClasses(allEnabled);
  };

  const disableAll = () => {
    const allDisabled = Object.keys(enabledClasses).reduce((acc, key) => ({
      ...acc,
      [key]: false
    }), {} as typeof enabledClasses);
    setEnabledClasses(allDisabled);
  };

  const totalEnabled = Object.values(enabledClasses).filter(Boolean).length;
  const totalDetections = soundClasses.reduce((sum, cls) => 
    enabledClasses[cls.id as keyof typeof enabledClasses] ? sum + cls.count : sum, 0
  );

  return (
    <Card className="card-professional">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-primary" />
          <h3 className="text-lg font-semibold">Sound Class Filtering</h3>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={globalMute ? () => {} : () => setGlobalMute(true)}
            className={globalMute ? "bg-destructive/20 text-destructive" : ""}
          >
            {globalMute ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </Button>
          <Badge variant="outline">
            {totalEnabled}/{soundClasses.length} Active
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {soundClasses.map((soundClass) => {
          const Icon = soundClass.icon;
          const isEnabled = enabledClasses[soundClass.id as keyof typeof enabledClasses];
          
          return (
            <div
              key={soundClass.id}
              className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                isEnabled && !globalMute
                  ? 'border-primary bg-primary/10' 
                  : 'border-muted bg-muted/30'
              } ${globalMute ? 'opacity-50' : ''}`}
              onClick={() => !globalMute && handleClassToggle(soundClass.id)}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className={`p-2 rounded ${soundClass.color} ${isEnabled && !globalMute ? '' : 'opacity-50'}`}>
                  <Icon className="w-4 h-4 text-white" />
                </div>
                <Checkbox
                  checked={isEnabled && !globalMute}
                  disabled={globalMute}
                  onCheckedChange={() => handleClassToggle(soundClass.id)}
                />
              </div>
              
              <div className="space-y-1">
                <h4 className="font-medium text-sm">{soundClass.label}</h4>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{soundClass.count} detected</span>
                  {soundClass.recent && (
                    <Badge variant="outline" className="text-xs">Recent</Badge>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={enableAll} disabled={globalMute}>
            Enable All
          </Button>
          <Button variant="outline" size="sm" onClick={disableAll} disabled={globalMute}>
            Disable All
          </Button>
        </div>
        
        <div className="text-sm text-muted-foreground">
          <strong>{totalDetections}</strong> total detections from active classes
        </div>
      </div>

      {globalMute && (
        <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-sm text-destructive">All sound monitoring muted</span>
            <Button variant="outline" size="sm" onClick={() => setGlobalMute(false)}>
              Unmute
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
};

export default SoundClassFilter;