import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AgentLog, Project } from "@shared/schema";
import { AGENTS } from "@shared/schema";
import { Cpu, Clock, Play, Loader2, Info } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

const agentDescriptions: Record<string, string> = {
  OrionResearch: "Market research & opportunity discovery",
  VegaValidation: "Validates market demand and competition",
  TitanFeasibility: "Technical & resource feasibility analysis",
  NovaPRD: "Product requirements document generation",
  VulcanExpoBuilder: "Expo app scaffolding & EAS build trigger",
  AegisReviewer: "App Store review guideline compliance",
  SentinelQuality: "Quality scoring & kill/promote decisions",
  GlyphAssets: "Icon & screenshot asset brief generation",
  MercuryASO: "App Store metadata & keyword optimization",
  EchoPromo: "Promotional copy & launch content creation",
  PulseMarketing: "UA plan & growth campaign strategy",
};

const agentColors: Record<string, { bg: string; text: string; dot: string }> = {
  OrionResearch: { bg: "bg-blue-500/10", text: "text-blue-600 dark:text-blue-400", dot: "bg-blue-500" },
  VegaValidation: { bg: "bg-purple-500/10", text: "text-purple-600 dark:text-purple-400", dot: "bg-purple-500" },
  TitanFeasibility: { bg: "bg-indigo-500/10", text: "text-indigo-600 dark:text-indigo-400", dot: "bg-indigo-500" },
  NovaPRD: { bg: "bg-cyan-500/10", text: "text-cyan-600 dark:text-cyan-400", dot: "bg-cyan-500" },
  VulcanExpoBuilder: { bg: "bg-amber-500/10", text: "text-amber-600 dark:text-amber-400", dot: "bg-amber-500" },
  AegisReviewer: { bg: "bg-orange-500/10", text: "text-orange-600 dark:text-orange-400", dot: "bg-orange-500" },
  SentinelQuality: { bg: "bg-yellow-500/10", text: "text-yellow-600 dark:text-yellow-400", dot: "bg-yellow-500" },
  GlyphAssets: { bg: "bg-lime-500/10", text: "text-lime-600 dark:text-lime-400", dot: "bg-lime-500" },
  MercuryASO: { bg: "bg-green-500/10", text: "text-green-600 dark:text-green-400", dot: "bg-green-500" },
  EchoPromo: { bg: "bg-teal-500/10", text: "text-teal-600 dark:text-teal-400", dot: "bg-teal-500" },
  PulseMarketing: { bg: "bg-emerald-500/10", text: "text-emerald-600 dark:text-emerald-400", dot: "bg-emerald-500" },
};

function AgentCard({ agent, lastLog, errors, successes, total }: {
  agent: string;
  lastLog: AgentLog | undefined;
  errors: number;
  successes: number;
  total: number;
}) {
  const { toast } = useToast();
  const colors = agentColors[agent] ?? { bg: "bg-muted", text: "text-foreground", dot: "bg-muted-foreground" };

  const runMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/agents/${agent}/run`, {}).then((r) => r.json() as Promise<{ ok: boolean; projectName?: string; error?: string }>),
    onSuccess: (data: { ok: boolean; projectName?: string; error?: string }) => {
      if (data.ok) {
        queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
        queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
        toast({
          title: `${agent} started`,
          description: `Running on project: ${data.projectName ?? "unknown"}`,
        });
      } else {
        toast({
          title: "No project to run",
          description: data.error ?? "No active project found for this agent's phase",
          variant: "destructive",
        });
      }
    },
    onError: () => {
      toast({
        title: "Run failed",
        description: "No active project in this agent's phase",
        variant: "destructive",
      });
    },
  });

  return (
    <Card className="hover-elevate" data-testid={`card-agent-${agent}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md ${colors.bg}`}>
            <Cpu className={`h-4 w-4 ${colors.text}`} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 mb-0.5">
              <h3 className={`text-sm font-semibold ${colors.text} truncate`}>{agent}</h3>
              {total > 0 && <div className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${colors.dot}`} />}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{agentDescriptions[agent]}</p>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-border grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-sm font-bold tabular-nums">{total}</p>
            <p className="text-[10px] text-muted-foreground">runs</p>
          </div>
          <div>
            <p className="text-sm font-bold tabular-nums text-green-600 dark:text-green-400">{successes}</p>
            <p className="text-[10px] text-muted-foreground">success</p>
          </div>
          <div>
            <p className="text-sm font-bold tabular-nums text-red-600 dark:text-red-400">{errors}</p>
            <p className="text-[10px] text-muted-foreground">errors</p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground min-w-0">
            {lastLog ? (
              <>
                <Clock className="h-2.5 w-2.5 flex-shrink-0" />
                <span className="truncate">
                  {lastLog.createdAt
                    ? formatDistanceToNow(new Date(lastLog.createdAt), { addSuffix: true })
                    : "recently"}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground/50">Never run</span>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 h-7 text-xs flex-shrink-0"
            onClick={() => runMutation.mutate()}
            disabled={runMutation.isPending}
            data-testid={`button-run-agent-${agent}`}
          >
            {runMutation.isPending
              ? <Loader2 className="h-3 w-3 animate-spin" />
              : <Play className="h-3 w-3" />}
            Run
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Agents() {
  const { data: logs = [], isLoading } = useQuery<AgentLog[]>({
    queryKey: ["/api/logs"],
  });

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const hasProjects = projects.length > 0;

  const agentStats = AGENTS.map((agent) => {
    const agentLogs = logs.filter((l) => l.agent === agent);
    const lastLog = agentLogs[0];
    const errors = agentLogs.filter((l) => l.level === "error").length;
    const successes = agentLogs.filter((l) => l.level === "success").length;
    return { agent, lastLog, errors, successes, total: agentLogs.length };
  });

  return (
    <div className="p-4 sm:p-6 max-w-screen-xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-foreground">Agent Layer</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{AGENTS.length} specialized AI agents — powered by Moonshot Kimi</p>
      </div>

      {!hasProjects && !isLoading && (
        <div className="flex items-start gap-3 p-4 rounded-lg bg-blue-500/10 border border-blue-500/20 text-sm">
          <Info className="h-4 w-4 text-blue-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-blue-600 dark:text-blue-400 mb-1">No projects yet</p>
            <p className="text-muted-foreground text-xs leading-relaxed">
              The Run button triggers an agent on a project that is currently in that agent's phase.
              Create a project first — OrionResearch will fire automatically when you do.
            </p>
            <Link href="/projects">
              <Button size="sm" variant="outline" className="mt-2 h-7 text-xs gap-1.5">
                Go to Projects
              </Button>
            </Link>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-lg" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {agentStats.map(({ agent, lastLog, errors, successes, total }) => (
            <AgentCard key={agent} agent={agent} lastLog={lastLog} errors={errors} successes={successes} total={total} />
          ))}
        </div>
      )}
    </div>
  );
}
