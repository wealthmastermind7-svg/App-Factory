import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AgentLog, Project } from "@shared/schema";
import { AGENTS } from "@shared/schema";
import { Activity, Search, AlertCircle, CheckCircle, Info, RefreshCw, X, ChevronDown, ChevronUp } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const levelConfig = {
  info: { icon: Info, color: "text-blue-500", bg: "bg-blue-500/10" },
  success: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-500/10" },
  error: { icon: AlertCircle, color: "text-red-500", bg: "bg-red-500/10" },
  warn: { icon: AlertCircle, color: "text-amber-500", bg: "bg-amber-500/10" },
};

const agentColors: Record<string, string> = {
  OrionResearch: "text-blue-500",
  VegaValidation: "text-purple-500",
  TitanFeasibility: "text-indigo-500",
  NovaPRD: "text-cyan-500",
  VulcanExpoBuilder: "text-amber-500",
  AegisReviewer: "text-orange-500",
  SentinelQuality: "text-yellow-500",
  GlyphAssets: "text-lime-500",
  MercuryASO: "text-green-500",
  EchoPromo: "text-teal-500",
  PulseMarketing: "text-emerald-500",
};

const agentShortNames: Record<string, string> = {
  OrionResearch: "Orion",
  VegaValidation: "Vega",
  TitanFeasibility: "Titan",
  NovaPRD: "Nova",
  VulcanExpoBuilder: "Vulcan",
  AegisReviewer: "Aegis",
  SentinelQuality: "Sentinel",
  GlyphAssets: "Glyph",
  MercuryASO: "Mercury",
  EchoPromo: "Echo",
  PulseMarketing: "Pulse",
};

function LogRow({ log, project }: { log: AgentLog; project?: Project }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = levelConfig[log.level as keyof typeof levelConfig] ?? levelConfig.info;
  const LevelIcon = cfg.icon;
  const hasOutput = !!log.output;

  return (
    <div className="p-3 rounded-lg bg-card border border-card-border text-xs" data-testid={`log-row-${log.id}`}>
      <div className="flex gap-3">
        <div className={`flex-shrink-0 h-6 w-6 flex items-center justify-center rounded-md ${cfg.bg}`}>
          <LevelIcon className={`h-3 w-3 ${cfg.color}`} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className={`font-semibold ${agentColors[log.agent] ?? "text-foreground"}`}>{log.agent}</span>
            <Badge variant="outline" className="border-0 bg-muted text-muted-foreground text-[10px] px-1 py-0">
              {log.phase}
            </Badge>
            {project && (
              <Badge variant="outline" className="border-0 bg-muted text-muted-foreground text-[10px] px-1 py-0">
                {project.name}
              </Badge>
            )}
            <span className="text-muted-foreground ml-auto text-[10px]">
              {log.createdAt ? formatDistanceToNow(new Date(log.createdAt), { addSuffix: true }) : "recently"}
            </span>
          </div>
          <p className="text-muted-foreground leading-relaxed break-words">{log.message}</p>
          {hasOutput && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 mt-1.5 text-[10px] text-primary hover:underline"
            >
              {expanded ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
              {expanded ? "Hide agent output" : "View agent output"}
            </button>
          )}
        </div>
      </div>
      {expanded && hasOutput && (
        <div className={`mt-2 ml-9 p-2 rounded text-[10px] leading-relaxed whitespace-pre-wrap break-words ${cfg.bg} max-h-64 overflow-y-auto`}>
          {log.output}
        </div>
      )}
    </div>
  );
}

export default function Logs() {
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [agentFilter, setAgentFilter] = useState<string>("all");

  const { data: logs = [], isLoading, refetch, isFetching } = useQuery<AgentLog[]>({
    queryKey: ["/api/logs"],
  });

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const hasFilters = search !== "" || levelFilter !== "all" || agentFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setLevelFilter("all");
    setAgentFilter("all");
  };

  const filtered = logs.filter((l) => {
    const matchSearch = search
      ? l.message.toLowerCase().includes(search.toLowerCase()) ||
        l.agent.toLowerCase().includes(search.toLowerCase())
      : true;
    const matchLevel = levelFilter === "all" || l.level === levelFilter;
    const matchAgent = agentFilter === "all" || l.agent === agentFilter;
    return matchSearch && matchLevel && matchAgent;
  });

  return (
    <div className="p-4 sm:p-6 max-w-screen-xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Agent Logs</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{logs.length} total log entries</p>
        </div>
        <div className="flex items-center gap-2">
          {hasFilters && (
            <Button
              size="sm"
              variant="outline"
              onClick={clearFilters}
              data-testid="button-clear-filters"
              className="gap-1.5 text-xs"
            >
              <X className="h-3 w-3" />
              Clear
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
            data-testid="button-refresh-logs"
            className="gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search logs..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-search-logs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Level:</span>
          {["all", "info", "success", "warn", "error"].map((l) => (
            <button
              key={l}
              onClick={() => setLevelFilter(l)}
              data-testid={`filter-level-${l}`}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                levelFilter === l ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Agent:</span>
          <button
            onClick={() => setAgentFilter("all")}
            className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
              agentFilter === "all" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}
          >
            All
          </button>
          {AGENTS.map((a) => (
            <button
              key={a}
              onClick={() => setAgentFilter(a)}
              data-testid={`filter-agent-${a}`}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                agentFilter === a ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              {agentShortNames[a] ?? a}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Activity className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm font-medium text-muted-foreground">
              {hasFilters ? "No logs match your filters" : "No logs yet"}
            </p>
            {hasFilters && (
              <Button variant="outline" size="sm" onClick={clearFilters} className="mt-3 gap-1.5">
                <X className="h-3 w-3" />
                Clear filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((log) => {
            const project = projects.find((p) => p.id === log.projectId);
            return <LogRow key={log.id} log={log} project={project} />;
          })}
        </div>
      )}
    </div>
  );
}
