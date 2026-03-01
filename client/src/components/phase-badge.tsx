import { Badge } from "@/components/ui/badge";
import { PHASES, type Phase } from "@shared/schema";

const phaseColors: Record<Phase, string> = {
  research: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  validation: "bg-purple-500/15 text-purple-600 dark:text-purple-400",
  feasibility: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  prd: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
  build: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  review: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  quality: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  assets: "bg-lime-500/15 text-lime-600 dark:text-lime-400",
  aso: "bg-green-500/15 text-green-600 dark:text-green-400",
  promo: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
  marketing: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  ready_for_eas: "bg-pink-500/15 text-pink-600 dark:text-pink-400",
  building: "bg-red-500/15 text-red-600 dark:text-red-400",
  uploaded: "bg-green-500/20 text-green-700 dark:text-green-300",
};

const phaseLabels: Record<Phase, string> = {
  research: "Research",
  validation: "Validation",
  feasibility: "Feasibility",
  prd: "PRD",
  build: "Build",
  review: "Review",
  quality: "Quality",
  assets: "Assets",
  aso: "ASO",
  promo: "Promo",
  marketing: "Marketing",
  ready_for_eas: "EAS Ready",
  building: "Building",
  uploaded: "Uploaded",
};

export function PhaseIndex(phase: Phase): number {
  return PHASES.indexOf(phase);
}

interface PhaseBadgeProps {
  phase: Phase;
  size?: "sm" | "default";
}

export function PhaseBadge({ phase, size = "default" }: PhaseBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={`border-0 font-medium ${phaseColors[phase]} ${size === "sm" ? "text-xs px-1.5 py-0" : ""}`}
    >
      {phaseLabels[phase]}
    </Badge>
  );
}

interface PhaseProgressProps {
  phase: Phase;
}

export function PhaseProgress({ phase }: PhaseProgressProps) {
  const idx = PHASES.indexOf(phase);
  const total = PHASES.length;
  const pct = Math.round(((idx + 1) / total) * 100);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <PhaseBadge phase={phase} size="sm" />
        <span className="text-xs text-muted-foreground">{pct}%</span>
      </div>
      <div className="h-1 w-full rounded-full bg-muted">
        <div
          className="h-1 rounded-full bg-primary transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
