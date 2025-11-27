import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { 
  Settings2, 
  Monitor, 
  Archive,
  ArrowRight 
} from "lucide-react";

const QuickActions = () => {
  const navigate = useNavigate();

  const actions = [
    {
      label: "Start New Deployment",
      description: "Configure and deploy mic arrays",
      icon: Settings2,
      path: "/setup",
    },
    {
      label: "View Live Data",
      description: "Monitor real-time audio streams",
      icon: Monitor,
      path: "/live",
    },
    {
      label: "Access Archive",
      description: "Review recorded data",
      icon: Archive,
      path: "/archive",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {actions.map((action, index) => (
        <div
          key={index}
          className="card-professional hover:transform hover:scale-105 transition-all duration-200 cursor-pointer"
          onClick={() => navigate(action.path)}
        >
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-lg bg-primary/20 border border-primary/30">
              <action.icon className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-foreground mb-1">{action.label}</h3>
              <p className="text-sm text-muted-foreground mb-3">{action.description}</p>
              <div className="flex items-center text-primary text-sm font-medium">
                Go to {action.label.split(' ')[0]} <ArrowRight className="w-4 h-4 ml-1" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default QuickActions;