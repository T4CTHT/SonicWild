import { NavLink } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { 
  Home, 
  Archive, 
  Settings2,
  Activity,
  Menu,
  X
} from "lucide-react";
import { useSidebar } from "@/contexts/SidebarContext";

const Navigation = () => {
  const { isSidebarOpen, toggleSidebar } = useSidebar();
  
  const navItems = [
    { path: "/", icon: Home, label: "Dashboard" },
    { path: "/setup", icon: Settings2, label: "System Setup" },
    { path: "/live", icon: Activity, label: "Live Monitoring" },
    { path: "/archive", icon: Archive, label: "Archive Data" },
  ];

  return (
    <nav className={`border-r border-border bg-card/30 transition-all duration-300 ${
      isSidebarOpen ? 'w-60' : 'w-16'
    }`}>
      <div className="p-4">
        <div className={`flex items-center justify-between mb-6 ${isSidebarOpen ? '' : 'justify-center'}`}>
          <div className={`flex items-center gap-2 ${isSidebarOpen ? '' : 'justify-center'}`}>
            <Activity className="w-6 h-6 text-accent" />
            {isSidebarOpen && <h1 className="text-xl font-bold text-primary">ZODAS</h1>}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            className="h-8 w-8"
          >
            {isSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </Button>
        </div>
        
        <div className="space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200 ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                } ${isSidebarOpen ? '' : 'justify-center'}`
              }
              title={!isSidebarOpen ? item.label : undefined}
            >
              <item.icon className="w-4 h-4" />
              {isSidebarOpen && <span className="font-medium">{item.label}</span>}
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  );
};

export default Navigation;