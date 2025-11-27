import { Bell, User, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  project?: string;
  device?: string;
}

const Header = ({ project = "Forest Watch", device = "MA-001" }: HeaderProps) => {
  return (
    <header className="h-14 border-b border-border bg-card/20 flex items-center justify-between px-4">
      <div className="flex items-center gap-4">
        <div className="text-sm text-muted-foreground">
          <span className="font-medium">{project}</span>
          <span className="mx-2">•</span>
          <span className="font-medium">{device}</span>
        </div>
      </div>
      
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 text-sm">
          <Wifi className="w-4 h-4 text-accent" />
          <span className="text-accent font-medium">Online</span>
        </div>
        
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <Bell className="w-4 h-4" />
        </Button>
        
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <User className="w-4 h-4" />
        </Button>
      </div>
    </header>
  );
};

export default Header;