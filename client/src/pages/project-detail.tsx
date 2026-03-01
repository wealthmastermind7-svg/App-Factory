import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { PhaseBadge, PhaseProgress } from "@/components/phase-badge";
import { AgentActivity } from "@/components/agent-activity";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Project, ProjectMetrics, AgentLog } from "@shared/schema";
import { PHASES } from "@shared/schema";
import {
  ArrowLeft, Skull, Star, Zap, Users, TrendingUp,
  DollarSign, Shield, Upload, ChevronRight, Package
} from "lucide-react";
import { Link } from "wouter";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer
} from "recharts";

const installData = [
  { day: "W1", installs: 0 },
  { day: "W2", installs: 12 },
  { day: "W3", installs: 45 },
  { day: "W4", installs: 89 },
];

export default function ProjectDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const { data: project, isLoading } = useQuery<Project>({
    queryKey: ["/api/projects", slug],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${slug}`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
  });

  const { data: metrics } = useQuery<ProjectMetrics>({
    queryKey: ["/api/metrics", project?.id],
    queryFn: async () => {
      const res = await fetch(`/api/metrics/${project?.id}`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
    enabled: !!project,
  });

  const { data: logs = [] } = useQuery<AgentLog[]>({
    queryKey: ["/api/logs", project?.id],
    queryFn: async () => {
      const res = await fetch(`/api/logs?projectId=${project?.id}`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
    enabled: !!project,
  });

  const killMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/projects/${project?.id}/kill`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Project killed", description: "The project has been marked as killed." });
    },
  });

  const promoteMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/projects/${project?.id}/promote`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Project promoted", description: "Promoted to portfolio track." });
    },
  });

  const advanceMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/projects/${project?.id}/advance`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      toast({ title: "Phase advanced", description: "Project moved to next phase." });
    },
  });

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 space-y-4 max-w-screen-xl mx-auto">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-4 sm:p-6 text-center">
        <p className="text-muted-foreground">Project not found</p>
        <Link href="/projects">
          <Button variant="outline" size="sm" className="mt-3">Back to Projects</Button>
        </Link>
      </div>
    );
  }

  const currentPhaseIdx = PHASES.indexOf(project.phase as any);
  const isKilled = project.status === "killed";
  const isPortfolio = project.track === "portfolio";

  return (
    <div className="p-4 sm:p-6 max-w-screen-xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/projects">
          <Button size="icon" variant="ghost" data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
            <Badge variant="outline" className={`border-0 text-xs ${isPortfolio ? "bg-purple-500/15 text-purple-600 dark:text-purple-400" : "bg-blue-500/15 text-blue-600 dark:text-blue-400"}`}>
              {isPortfolio ? <Star className="mr-0.5 h-2.5 w-2.5" /> : null}
              {project.track}
            </Badge>
            {isKilled && (
              <Badge variant="outline" className="border-0 bg-red-500/15 text-red-600 dark:text-red-400 text-xs">
                <Skull className="mr-0.5 h-2.5 w-2.5" />killed
              </Badge>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-foreground leading-tight truncate">{project.name}</h1>
          <p className="text-xs text-muted-foreground">{project.bundleId} · v{project.version}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {!isKilled && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => advanceMutation.mutate()}
            disabled={advanceMutation.isPending || currentPhaseIdx >= PHASES.length - 1}
            data-testid="button-advance-phase"
            className="gap-1.5"
          >
            <ChevronRight className="h-3.5 w-3.5" />
            Advance Phase
          </Button>
        )}
        {!isPortfolio && !isKilled && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => promoteMutation.mutate()}
            disabled={promoteMutation.isPending}
            data-testid="button-promote"
            className="gap-1.5"
          >
            <Star className="h-3.5 w-3.5" />
            Promote
          </Button>
        )}
        {project.phase === "uploaded" && !isKilled && (
          <Button
            size="sm"
            className="gap-1.5 bg-green-600 hover:bg-green-600 text-white"
            data-testid="button-submit-review"
          >
            <Upload className="h-3.5 w-3.5" />
            Submit for Review
          </Button>
        )}
        {!isKilled && (
          <Button
            size="sm"
            variant="destructive"
            onClick={() => killMutation.mutate()}
            disabled={killMutation.isPending}
            data-testid="button-kill"
            className="gap-1.5"
          >
            <Skull className="h-3.5 w-3.5" />
            Kill
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" />
              Phase Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            <div className="mb-4">
              <PhaseProgress phase={project.phase as any} />
            </div>
            <div className="space-y-1">
              {PHASES.map((phase, idx) => (
                <div
                  key={phase}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs transition-colors ${
                    idx < currentPhaseIdx
                      ? "text-muted-foreground"
                      : idx === currentPhaseIdx
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground/50"
                  }`}
                >
                  <div className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${
                    idx < currentPhaseIdx ? "bg-green-500" :
                    idx === currentPhaseIdx ? "bg-primary animate-pulse" : "bg-muted"
                  }`} />
                  <span className="capitalize">{phase.replace(/_/g, " ")}</span>
                  {idx === currentPhaseIdx && (
                    <Badge variant="outline" className="border-0 bg-primary/10 text-primary text-[10px] px-1 py-0 ml-auto">current</Badge>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          {metrics && (
            <Card>
              <CardHeader className="px-4 pt-4 pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  Metrics
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/30 rounded-md p-3">
                    <div className="flex items-center gap-1.5 mb-1">
                      <Users className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Installs</span>
                    </div>
                    <p className="text-lg font-bold tabular-nums">{metrics.installs.toLocaleString()}</p>
                  </div>
                  <div className="bg-muted/30 rounded-md p-3">
                    <div className="flex items-center gap-1.5 mb-1">
                      <TrendingUp className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Conversion</span>
                    </div>
                    <p className="text-lg font-bold tabular-nums">{metrics.trialConversion.toFixed(1)}%</p>
                  </div>
                  <div className="bg-muted/30 rounded-md p-3">
                    <div className="flex items-center gap-1.5 mb-1">
                      <DollarSign className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Revenue</span>
                    </div>
                    <p className="text-lg font-bold tabular-nums">${metrics.revenue.toLocaleString()}</p>
                  </div>
                  <div className="bg-muted/30 rounded-md p-3">
                    <div className="flex items-center gap-1.5 mb-1">
                      <Shield className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">D1 Retention</span>
                    </div>
                    <p className="text-lg font-bold tabular-nums">{metrics.retentionDay1.toFixed(0)}%</p>
                  </div>
                </div>
                <div className="mt-3">
                  <ResponsiveContainer width="100%" height={80}>
                    <AreaChart data={installData} margin={{ top: 0, right: 0, left: -40, bottom: 0 }}>
                      <defs>
                        <linearGradient id="ig" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="day" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Area type="monotone" dataKey="installs" stroke="hsl(var(--primary))" strokeWidth={1.5} fill="url(#ig)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="px-4 pt-4 pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" />
                Quality Gate
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">Quality Score</span>
                <span className="text-sm font-bold tabular-nums">{project.qualityScore.toFixed(1)} / 10</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted mb-3">
                <div
                  className={`h-2 rounded-full transition-all ${
                    project.qualityScore >= 8.5 ? "bg-green-500" :
                    project.qualityScore >= 7.5 ? "bg-amber-500" : "bg-red-500"
                  }`}
                  style={{ width: `${(project.qualityScore / 10) * 100}%` }}
                />
              </div>
              <div className="flex items-center gap-3 text-xs">
                <div className="flex items-center gap-1">
                  <div className={`h-1.5 w-1.5 rounded-full ${project.qualityScore >= 7.5 ? "bg-green-500" : "bg-muted"}`} />
                  <span className="text-muted-foreground">Experiment threshold (7.5)</span>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs mt-1">
                <div className="flex items-center gap-1">
                  <div className={`h-1.5 w-1.5 rounded-full ${project.qualityScore >= 8.5 ? "bg-purple-500" : "bg-muted"}`} />
                  <span className="text-muted-foreground">Portfolio threshold (8.5)</span>
                </div>
              </div>
              {project.failures > 0 && (
                <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                  {project.failures} failure{project.failures !== 1 ? "s" : ""} recorded
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <AgentActivity logs={logs} maxHeight="400px" />
    </div>
  );
}
