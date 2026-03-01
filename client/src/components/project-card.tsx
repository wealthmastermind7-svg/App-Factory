import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PhaseProgress } from "@/components/phase-badge";
import type { Project, ProjectMetrics } from "@shared/schema";
import { TrendingUp, Users, DollarSign, ChevronRight, Skull, Star } from "lucide-react";

interface ProjectCardProps {
  project: Project;
  metrics?: ProjectMetrics;
}

export function ProjectCard({ project, metrics }: ProjectCardProps) {
  const trackColor = project.track === "portfolio"
    ? "bg-purple-500/15 text-purple-600 dark:text-purple-400"
    : "bg-blue-500/15 text-blue-600 dark:text-blue-400";

  const statusColor = project.status === "active"
    ? "bg-green-500/15 text-green-600 dark:text-green-400"
    : project.status === "killed"
    ? "bg-red-500/15 text-red-600 dark:text-red-400"
    : "bg-amber-500/15 text-amber-600 dark:text-amber-400";

  return (
    <Card
      className="hover-elevate transition-all duration-200"
      data-testid={`card-project-${project.id}`}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start gap-3 mb-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <Badge variant="outline" className={`border-0 text-xs ${trackColor}`}>
                {project.track === "portfolio" ? <Star className="mr-0.5 h-2.5 w-2.5" /> : null}
                {project.track}
              </Badge>
              <Badge variant="outline" className={`border-0 text-xs ${statusColor}`}>
                {project.status === "killed" && <Skull className="mr-0.5 h-2.5 w-2.5" />}
                {project.status}
              </Badge>
            </div>
            <h3 className="font-semibold text-sm text-foreground leading-tight truncate">{project.name}</h3>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">{project.bundleId}</p>
          </div>
          <Link href={`/projects/${project.slug}`}>
            <Button size="icon" variant="ghost" className="h-7 w-7 flex-shrink-0" data-testid={`link-project-${project.id}`}>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <div className="mb-3">
          <PhaseProgress phase={project.phase as any} />
        </div>

        {metrics && (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border">
            <div className="text-center">
              <div className="flex items-center justify-center gap-0.5 text-muted-foreground mb-0.5">
                <Users className="h-3 w-3" />
              </div>
              <p className="text-xs font-semibold tabular-nums">{metrics.installs.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">installs</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-0.5 text-muted-foreground mb-0.5">
                <TrendingUp className="h-3 w-3" />
              </div>
              <p className="text-xs font-semibold tabular-nums">{metrics.trialConversion.toFixed(1)}%</p>
              <p className="text-[10px] text-muted-foreground">conversion</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-0.5 text-muted-foreground mb-0.5">
                <DollarSign className="h-3 w-3" />
              </div>
              <p className="text-xs font-semibold tabular-nums">${metrics.revenue.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">revenue</p>
            </div>
          </div>
        )}

        {project.qualityScore > 0 && (
          <div className="mt-2 flex items-center gap-1.5">
            <div className="h-1.5 flex-1 rounded-full bg-muted">
              <div
                className="h-1.5 rounded-full bg-primary transition-all"
                style={{ width: `${(project.qualityScore / 10) * 100}%` }}
              />
            </div>
            <span className="text-[10px] text-muted-foreground tabular-nums">QS {project.qualityScore.toFixed(1)}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
