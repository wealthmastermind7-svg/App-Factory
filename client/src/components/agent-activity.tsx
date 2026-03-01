import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AgentLog } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { AlertCircle, CheckCircle, Info, Cpu } from "lucide-react";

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

const levelIcon = {
  info: <Info className="h-3 w-3 text-blue-500" />,
  success: <CheckCircle className="h-3 w-3 text-green-500" />,
  error: <AlertCircle className="h-3 w-3 text-red-500" />,
  warn: <AlertCircle className="h-3 w-3 text-amber-500" />,
};

interface AgentActivityProps {
  logs: AgentLog[];
  maxHeight?: string;
  showHeader?: boolean;
}

export function AgentActivity({ logs, maxHeight = "320px", showHeader = true }: AgentActivityProps) {
  return (
    <Card>
      {showHeader && (
        <CardHeader className="pb-2 px-4 pt-4">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Cpu className="h-4 w-4 text-primary" />
            Agent Activity
          </CardTitle>
        </CardHeader>
      )}
      <CardContent className={showHeader ? "px-4 pb-4 pt-0" : "p-4"}>
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Cpu className="h-8 w-8 text-muted-foreground/40 mb-2" />
            <p className="text-sm text-muted-foreground">No agent activity yet</p>
          </div>
        ) : (
          <ScrollArea style={{ maxHeight }}>
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex gap-2 p-2 rounded-md bg-muted/30 text-xs"
                  data-testid={`log-entry-${log.id}`}
                >
                  <div className="flex-shrink-0 mt-0.5">
                    {levelIcon[log.level as keyof typeof levelIcon] ?? levelIcon.info}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1 mb-0.5">
                      <span className={`font-semibold ${agentColors[log.agent] ?? "text-foreground"}`}>
                        {log.agent}
                      </span>
                      <Badge variant="outline" className="border-0 bg-muted text-muted-foreground text-[10px] px-1 py-0">
                        {log.phase}
                      </Badge>
                      <span className="text-muted-foreground ml-auto text-[10px]">
                        {log.createdAt ? formatDistanceToNow(new Date(log.createdAt), { addSuffix: true }) : "just now"}
                      </span>
                    </div>
                    <p className="text-muted-foreground break-words leading-relaxed">{log.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
