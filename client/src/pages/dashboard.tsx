import { useQuery } from "@tanstack/react-query";
import { StatCard } from "@/components/stat-card";
import { ProjectCard } from "@/components/project-card";
import { AgentActivity } from "@/components/agent-activity";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import type { Project, ProjectMetrics, AgentLog } from "@shared/schema";
import {
  Layers, Skull, Star, Zap, DollarSign, TrendingUp, ArrowRight, Activity
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer
} from "recharts";

type RevenuePoint = { day: string; revenue: number };

export default function Dashboard() {
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: allMetrics = [], isLoading: metricsLoading } = useQuery<ProjectMetrics[]>({
    queryKey: ["/api/metrics"],
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery<AgentLog[]>({
    queryKey: ["/api/logs"],
  });

  const { data: revenueData = [] } = useQuery<RevenuePoint[]>({
    queryKey: ["/api/analytics/revenue"],
  });

  const active = projects.filter((p) => p.status === "active");
  const killed = projects.filter((p) => p.status === "killed");
  const portfolio = projects.filter((p) => p.track === "portfolio");
  const totalRevenue = allMetrics.reduce((s, m) => s + m.revenue, 0);
  const totalInstalls = allMetrics.reduce((s, m) => s + m.installs, 0);

  const recentProjects = projects.slice(0, 4);
  const recentLogs = logs.slice(0, 8);

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-screen-xl mx-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Control Panel</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Atlas App Foundry — autonomous pipeline</p>
        </div>
        <Badge variant="outline" className="border-green-500/40 bg-green-500/10 text-green-600 dark:text-green-400 flex items-center gap-1.5 flex-shrink-0">
          <div className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
          Live
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {projectsLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)
        ) : (
          <>
            <StatCard label="Active" value={active.length} sub="running projects" icon={Layers} color="blue" data-testid="stat-active" />
            <StatCard label="Portfolio" value={portfolio.length} sub="promoted apps" icon={Star} color="purple" data-testid="stat-portfolio" />
            <StatCard label="Total Revenue" value={`$${totalRevenue.toLocaleString()}`} sub="all time" icon={DollarSign} color="green" data-testid="stat-revenue" />
            <StatCard label="Installs" value={totalInstalls.toLocaleString()} sub="across all apps" icon={TrendingUp} color="amber" data-testid="stat-installs" />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-primary" />
              Revenue (7 days)
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            {revenueData.length === 0 ? (
              <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">
                No revenue data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={revenueData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--card-border))",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                    formatter={(v: number) => [`$${v}`, "Revenue"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    fill="url(#revGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Pipeline Status
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0 space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-border">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span className="text-sm">Active</span>
              </div>
              <span className="text-sm font-bold tabular-nums">{active.length}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-border">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-purple-500" />
                <span className="text-sm">Portfolio</span>
              </div>
              <span className="text-sm font-bold tabular-nums">{portfolio.length}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-border">
              <div className="flex items-center gap-2">
                <Skull className="h-3 w-3 text-red-500" />
                <span className="text-sm">Killed</span>
              </div>
              <span className="text-sm font-bold tabular-nums">{killed.length}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2">
                <Zap className="h-3 w-3 text-amber-500" />
                <span className="text-sm">Total</span>
              </div>
              <span className="text-sm font-bold tabular-nums">{projects.length}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Recent Projects</h2>
            <Link href="/projects">
              <Button variant="ghost" size="sm" data-testid="link-all-projects" className="text-xs gap-1">
                View all <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </div>
          {projectsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-lg" />)}
            </div>
          ) : recentProjects.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center">
                <Layers className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No projects yet</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {recentProjects.map((p) => (
                <ProjectCard
                  key={p.id}
                  project={p}
                  metrics={allMetrics.find((m) => m.projectId === p.id)}
                />
              ))}
            </div>
          )}
        </div>

        <div>
          {logsLoading ? (
            <Skeleton className="h-64 rounded-lg" />
          ) : (
            <AgentActivity logs={recentLogs} />
          )}
        </div>
      </div>
    </div>
  );
}
