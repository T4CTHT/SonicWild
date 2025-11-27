import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { DeviceProvider } from "@/contexts/DeviceContext";
import { SidebarProvider } from "@/contexts/SidebarContext";
import Layout from "./components/layout/Layout";
import Dashboard from "./pages/Dashboard";
import Setup from "./pages/Setup";
import DeviceConnection from "./pages/DeviceConnection";
import LiveMonitoring from "./pages/LiveMonitoring";
import ArchiveViewer from "./pages/ArchiveViewer";
import NotFound from "./pages/NotFound";
import DeviceSettingsPage from "./pages/DeviceSettingsPage";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <DeviceProvider>
      <SidebarProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Layout><DeviceConnection /></Layout>} />
              <Route path="/device/:ip" element={<DeviceSettingsPage />} />
              <Route path="/dashboard" element={<Layout><Dashboard /></Layout>} />
              <Route path="/device-connection" element={<Layout><DeviceConnection /></Layout>} />
              <Route path="/setup" element={<Layout><Setup /></Layout>} />
              <Route path="/live" element={<Layout><LiveMonitoring /></Layout>} />
              <Route path="/archive" element={<Layout><ArchiveViewer /></Layout>} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </SidebarProvider>
    </DeviceProvider>
  </QueryClientProvider>
);

export default App;
