import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  Layers,
  Cpu,
  Lightbulb,
  BarChart3,
  Zap,
  Activity,
  Timer,
  Settings,
} from "lucide-react";

interface SchedulerStatus {
  active: number;
  queued: number;
  discoveryRunning: boolean;
}

const navItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Projects", url: "/projects", icon: Layers },
  { title: "Agents", url: "/agents", icon: Cpu },
  { title: "Idea Queue", url: "/ideas", icon: Lightbulb },
  { title: "Scheduler", url: "/scheduler", icon: Timer },
  { title: "Analytics", url: "/analytics", icon: BarChart3 },
  { title: "Logs", url: "/logs", icon: Activity },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const [location] = useLocation();

  const { data: status } = useQuery<SchedulerStatus>({
    queryKey: ["/api/scheduler/status"],
    refetchInterval: 30000,
  });

  const isActive = status && status.active > 0;

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
            <Zap className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-sidebar-foreground">Atlas</p>
            <p className="text-xs text-muted-foreground">App Foundry v1</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Control</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const active = location === item.url || (item.url !== "/" && location.startsWith(item.url));
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      data-active={active}
                      className="data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
                    >
                      <Link href={item.url}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border px-4 py-3">
        <Link href="/scheduler">
          <div className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity" data-testid="sidebar-scheduler-status">
            <div className={`h-2 w-2 rounded-full flex-shrink-0 ${isActive ? "bg-green-500 animate-pulse" : "bg-muted-foreground/40"}`} />
            <span className="text-xs text-muted-foreground">
              {status?.discoveryRunning
                ? "Scout scanning..."
                : isActive
                  ? `${status!.active} running · ${status!.queued} queued`
                  : "Scheduler idle"}
            </span>
          </div>
        </Link>
      </SidebarFooter>
    </Sidebar>
  );
}
