import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Project, AppIdea, DiscoveryRun } from "@shared/schema";
import {
  Clock, Play, Zap, TrendingUp, Lightbulb, Search,
  Activity, CheckCircle, Loader2, RefreshCw
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Link } from "wouter";

interface SchedulerStatus {
  active: number;
  queued: number;
  appsCompletedToday: number;
  maxParallel: number;
  lastDiscovery: string | null;
  nextDiscovery: string;
  discoveryRunning: boolean;
}

function Countdown({ target }: { target: string }) {
  const [remaining, setRemaining] = useState("");

  useEffect(() => {
    const update = () => {
      const diff = new Date(target).getTime() - Date.now();
      if (diff <= 0) { setRemaining("now"); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setRemaining(`${h}h ${m}m ${s}s`);
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [target]);

  return <span data-testid="text-countdown">{remaining}</span>;
}

function scoreColor(score: number): string {
  if (score >= 8) return "bg-green-500/15 text-green-600 dark:text-green-400";
  if (score >= 6) return "bg-amber-500/15 text-amber-600 dark:text-amber-400";
  return "bg-red-500/15 text-red-600 dark:text-red-400";
}

function sourceLabel(source?: string | null): string {
  if (!source) return "scout";
  if (source.includes("reddit")) return "reddit";
  if (source.includes("producthunt")) return "producthunt";
  if (source.includes("appstore")) return "appstore";
  return source.split("/")[0] ?? "scout";
}

export default function Scheduler() {
  const { toast } = useToast();

  const { data: status, isLoading: statusLoading } = useQuery<SchedulerStatus>({
    queryKey: ["/api/scheduler/status"],
    refetchInterval: 10000,
  });

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    refetchInterval: 10000,
  });

  const { data: ideas = [] } = useQuery<AppIdea[]>({
    queryKey: ["/api/ideas"],
    refetchInterval: 10000,
  });

  const { data: discoveryRuns = [] } = useQuery<DiscoveryRun[]>({
    queryKey: ["/api/scheduler/discovery-runs"],
    refetchInterval: 30000,
  });

  const discoverMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/scheduler/discover", {}),
    onSuccess: () => {
      toast({ title: "Discovery started", description: "KimiScout is scanning Reddit, App Store & Product Hunt..." });
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ["/api/ideas"] });
        queryClient.invalidateQueries({ queryKey: ["/api/scheduler/discovery-runs"] });
        queryClient.invalidateQueries({ queryKey: ["/api/scheduler/status"] });
      }, 3000);
    },
  });

  const activeProjects = projects.filter((p) => p.runStatus === "running");
  const topIdeas = ideas.filter((i) => i.status === "discovered" || i.status === "queued")
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // Daily throughput: count uploaded projects by day (last 7 days)
  const throughputData = (() => {
    const days: { day: string; apps: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const count = projects.filter((p) => {
        if (p.phase !== "uploaded") return false;
        const upd = p.updatedAt ? new Date(p.updatedAt) : null;
        return upd && upd >= d && upd < next;
      }).length;
      days.push({ day: format(d, "EEE"), apps: count });
    }
    return days;
  })();

  return (
    <div className="p-4 sm:p-6 max-w-screen-xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Factory Floor</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Autonomous 24/7 app production scheduler</p>
        </div>
        <Button
          size="sm"
          onClick={() => discoverMutation.mutate()}
          disabled={discoverMutation.isPending || status?.discoveryRunning}
          className="gap-1.5"
          data-testid="button-run-discovery"
        >
          {discoverMutation.isPending || status?.discoveryRunning
            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
            : <Search className="h-3.5 w-3.5" />}
          {status?.discoveryRunning ? "Scanning..." : "Run Discovery"}
        </Button>
      </div>

      {/* Status bar */}
      {statusLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-1.5 mb-1">
                {(status?.active ?? 0) > 0 && <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />}
                <Activity className="h-4 w-4 text-green-500" />
              </div>
              <p className="text-2xl font-bold tabular-nums text-green-600 dark:text-green-400" data-testid="stat-active">{status?.active ?? 0}</p>
              <p className="text-xs text-muted-foreground">Active pipelines</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <Lightbulb className="h-4 w-4 text-amber-500 mx-auto mb-1" />
              <p className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400" data-testid="stat-queued">{status?.queued ?? 0}</p>
              <p className="text-xs text-muted-foreground">Ideas queued</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <CheckCircle className="h-4 w-4 text-primary mx-auto mb-1" />
              <p className="text-2xl font-bold tabular-nums text-primary" data-testid="stat-completed">{status?.appsCompletedToday ?? 0}</p>
              <p className="text-xs text-muted-foreground">Completed today</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <Clock className="h-4 w-4 text-muted-foreground mx-auto mb-1" />
              <p className="text-sm font-bold text-foreground tabular-nums">
                {status?.nextDiscovery ? <Countdown target={status.nextDiscovery} /> : "—"}
              </p>
              <p className="text-xs text-muted-foreground">Next discovery</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Parallel capacity bar */}
      {status && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium">Pipeline capacity</p>
              <span className="text-xs text-muted-foreground">{status.active} / {status.maxParallel} slots used</span>
            </div>
            <Progress value={(status.active / status.maxParallel) * 100} className="h-2" />
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Active pipeline */}
        <Card>
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              Active Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            {activeProjects.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs text-muted-foreground">No pipelines currently running</p>
                <p className="text-xs text-muted-foreground mt-1">KimiScout will auto-promote ideas when capacity opens</p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeProjects.map((p) => (
                  <Link key={p.id} href={`/projects/${p.slug}`}>
                    <div className="flex items-center gap-3 p-2.5 rounded-md bg-muted/30 hover:bg-muted/50 transition-colors cursor-pointer" data-testid={`active-project-${p.id}`}>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-foreground truncate">{p.name}</p>
                        <p className="text-[10px] text-muted-foreground capitalize">{p.phase.replace(/_/g, " ")} phase</p>
                      </div>
                      <Badge variant="outline" className="border-0 bg-primary/10 text-primary text-[10px] px-1.5 flex-shrink-0">
                        running
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top ideas queue */}
        <Card>
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Top Queued Ideas
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            {topIdeas.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs text-muted-foreground">No queued ideas yet</p>
                <p className="text-xs text-muted-foreground mt-1">Run discovery to find app opportunities</p>
              </div>
            ) : (
              <div className="space-y-2">
                {topIdeas.map((idea) => (
                  <div key={idea.id} className="flex items-center gap-2 p-2.5 rounded-md bg-muted/30" data-testid={`queued-idea-${idea.id}`}>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground truncate">{idea.title}</p>
                      <p className="text-[10px] text-muted-foreground">{sourceLabel(idea.source)}</p>
                    </div>
                    <Badge variant="outline" className={`border-0 text-[10px] px-1.5 flex-shrink-0 ${scoreColor(idea.score)}`}>
                      {idea.score.toFixed(1)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Discovery history */}
        <Card>
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Search className="h-4 w-4 text-blue-500" />
              Discovery History
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            {discoveryRuns.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs text-muted-foreground">No discovery runs yet</p>
                <p className="text-xs text-muted-foreground mt-1">First run starts 30s after server boot</p>
              </div>
            ) : (
              <div className="space-y-2">
                {discoveryRuns.map((run) => (
                  <div key={run.id} className="flex items-center gap-3 p-2.5 rounded-md bg-muted/30" data-testid={`discovery-run-${run.id}`}>
                    <RefreshCw className="h-3.5 w-3.5 text-blue-500 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground">
                        {run.ideasFound} found · {run.ideasPromoted} promoted
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {run.createdAt ? formatDistanceToNow(new Date(run.createdAt), { addSuffix: true }) : "just now"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Daily throughput chart */}
        <Card>
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-green-500" />
              Apps Completed (7 days)
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            {throughputData.every((d) => d.apps === 0) ? (
              <div className="py-8 text-center">
                <p className="text-xs text-muted-foreground">No apps completed yet</p>
                <p className="text-xs text-muted-foreground mt-1">Chart will populate as projects reach "uploaded" phase</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={throughputData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <XAxis dataKey="day" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ fontSize: 11, borderRadius: 6, border: "none", background: "hsl(var(--card))", color: "hsl(var(--card-foreground))" }}
                    formatter={(v: number) => [v, "apps"]}
                  />
                  <Bar dataKey="apps" radius={[3, 3, 0, 0]}>
                    {throughputData.map((_, i) => (
                      <Cell key={i} fill="hsl(var(--primary))" fillOpacity={0.8} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* All projects status */}
      <Card>
        <CardHeader className="px-4 pt-4 pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Play className="h-4 w-4 text-primary" />
            All Projects
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-0">
          {projects.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">No projects yet. Run discovery or create a project.</p>
          ) : (
            <div className="space-y-1.5">
              {projects.map((p) => (
                <Link key={p.id} href={`/projects/${p.slug}`}>
                  <div className="flex items-center gap-3 px-2 py-1.5 rounded-md hover:bg-muted/40 transition-colors cursor-pointer" data-testid={`project-row-${p.id}`}>
                    <div className={`h-2 w-2 rounded-full flex-shrink-0 ${
                      p.status === "killed" ? "bg-red-500" :
                      p.runStatus === "running" ? "bg-green-500 animate-pulse" :
                      p.runStatus === "error" ? "bg-amber-500" :
                      p.phase === "uploaded" ? "bg-blue-500" : "bg-muted-foreground/30"
                    }`} />
                    <p className="text-xs font-medium text-foreground truncate flex-1">{p.name}</p>
                    <p className="text-[10px] text-muted-foreground capitalize flex-shrink-0">{p.phase.replace(/_/g, " ")}</p>
                    {p.autopilot && p.status !== "killed" && (
                      <Zap className="h-3 w-3 text-primary flex-shrink-0" />
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
