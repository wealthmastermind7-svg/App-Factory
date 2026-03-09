import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams } from "wouter";
import { useState, useEffect, useRef } from "react";
import { PhaseProgress } from "@/components/phase-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Project, ProjectMetrics, AgentLog } from "@shared/schema";
import { PHASES } from "@shared/schema";
import {
  ArrowLeft, Skull, Star, Users, TrendingUp,
  DollarSign, Shield, Upload, ChevronRight, Package, Trash2,
  Loader2, RefreshCw, ChevronDown, ChevronUp, Zap, ExternalLink, Copy, ImageIcon, Code, Download,
  Lock, CheckCircle2, AlertCircle, Clock, Pencil, Palette, RotateCcw
} from "lucide-react";
import { Link, useLocation } from "wouter";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer
} from "recharts";
import { formatDistanceToNow } from "date-fns";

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

function LogEntry({ log }: { log: AgentLog }) {
  const [expanded, setExpanded] = useState(false);
  const hasOutput = !!log.output;

  const levelBg: Record<string, string> = {
    info: "bg-blue-500/10",
    success: "bg-green-500/10",
    error: "bg-red-500/10",
    warn: "bg-amber-500/10",
  };

  return (
    <div className="flex gap-2 p-2 rounded-md bg-muted/30 text-xs" data-testid={`log-entry-${log.id}`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1 mb-0.5">
          <span className={`font-semibold ${agentColors[log.agent] ?? "text-foreground"}`}>{log.agent}</span>
          <Badge variant="outline" className="border-0 bg-muted text-muted-foreground text-[10px] px-1 py-0">{log.phase}</Badge>
          <span className="text-muted-foreground ml-auto text-[10px]">
            {log.createdAt ? formatDistanceToNow(new Date(log.createdAt), { addSuffix: true }) : "just now"}
          </span>
        </div>
        <p className="text-muted-foreground break-words leading-relaxed">{log.message}</p>
        {hasOutput && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 mt-1.5 text-[10px] text-primary hover:underline"
          >
            {expanded ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
            {expanded ? "Hide output" : "View agent output"}
          </button>
        )}
        {expanded && hasOutput && (
          <div className={`mt-2 p-2 rounded text-[10px] leading-relaxed whitespace-pre-wrap break-words ${levelBg[log.level] ?? "bg-muted/50"} max-h-48 overflow-y-auto`}>
            {log.output}
          </div>
        )}
      </div>
    </div>
  );
}


function EditableCaptionBadge({
  caption,
  onChange,
}: {
  caption: string;
  onChange: (val: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(caption);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setDraft(caption); }, [caption]);
  useEffect(() => { if (editing) inputRef.current?.focus(); }, [editing]);

  function commit() {
    onChange(draft);
    setEditing(false);
  }

  if (editing) {
    return (
      <div
        className="absolute top-2 left-2 right-2 z-20 flex gap-1"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          value={draft}
          maxLength={35}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") { setDraft(caption); setEditing(false); }
          }}
          className="flex-1 min-w-0 text-center text-[11px] font-bold bg-black/85 text-white rounded-full px-3 py-1.5 outline-none border border-white/40 placeholder:text-white/50"
          placeholder="Enter caption…"
          data-testid="input-caption-overlay"
        />
        <button
          onMouseDown={(e) => { e.preventDefault(); commit(); }}
          className="flex-shrink-0 bg-white/90 hover:bg-white text-black rounded-full w-7 h-7 flex items-center justify-center"
          data-testid="button-caption-done"
          aria-label="Save caption"
        >
          <CheckCircle2 className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      className="absolute top-2 left-2 right-2 z-20 flex justify-center"
      onClick={(e) => { e.stopPropagation(); setEditing(true); }}
    >
      <div className="group/badge flex items-center gap-1.5 bg-black/60 hover:bg-black/80 backdrop-blur-sm text-white rounded-2xl px-3 py-1.5 cursor-text max-w-[calc(100%-8px)] transition-colors">
        <span className="text-[11px] font-bold leading-tight text-center break-words line-clamp-2">{caption || "Click to edit"}</span>
        <Pencil className="h-2.5 w-2.5 flex-shrink-0 opacity-40 group-hover/badge:opacity-100 transition-opacity" />
      </div>
    </div>
  );
}

export default function ProjectDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  // Poll for agent run status
  useEffect(() => {
    if (!project?.id) return;

    const poll = async () => {
      if (project?.runStatus !== "running") return;
      try {
        const res = await fetch(`/api/projects/${project.id}/status`);
        if (!res.ok) return;
        const status = await res.json() as { runStatus: string };
        if (status.runStatus !== "running") {
          queryClient.invalidateQueries({ queryKey: ["/api/projects", slug] });
          queryClient.invalidateQueries({ queryKey: ["/api/logs", project.id] });
          queryClient.invalidateQueries({ queryKey: ["/api/metrics", project.id] });
          queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
          if (pollingRef.current) clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
      } catch { /* ignore */ }
    };

    if (project?.runStatus === "running") {
      pollingRef.current = setInterval(poll, 3000);
    }

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [project?.id, project?.runStatus, slug]);

  const installTrend = metrics ? [
    { week: "W1", installs: Math.round(metrics.installs * 0.08) },
    { week: "W2", installs: Math.round(metrics.installs * 0.18) },
    { week: "W3", installs: Math.round(metrics.installs * 0.35) },
    { week: "W4", installs: metrics.installs },
  ] : [];

  const killMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/projects/${project?.id}/kill`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      toast({ title: "Project killed", description: "The project has been marked as killed." });
    },
  });

  const promoteMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/projects/${project?.id}/promote`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      toast({ title: "Project promoted", description: "Promoted to portfolio track." });
    },
  });

  const advanceMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/projects/${project?.id}/advance`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", slug] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs", project?.id] });
      toast({ title: "Phase advanced", description: "Agent is now running in the background." });
    },
  });

  const submitReviewMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/projects/${project?.id}/submit-review`, {}).then((r) => r.json() as Promise<{ ok: boolean; message: string }>),
    onSuccess: (data: { ok: boolean; message: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs", project?.id] });
      toast({
        title: data.ok ? "Submitted for review" : "Submission note",
        description: data.message,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/projects/${project?.id}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/metrics"] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      toast({ title: "Project deleted", description: "The project has been permanently removed." });
      navigate("/projects");
    },
  });

  const syncMetricsMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/projects/${project?.id}/sync-metrics`, {}).then((r) => r.json() as Promise<{ ok: boolean; message?: string }>),
    onSuccess: (data: { ok: boolean; message?: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/metrics", project?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs", project?.id] });
      toast({
        title: data.ok ? "Metrics synced" : "Sync note",
        description: data.ok ? "Live data pulled from RevenueCat" : (data.message ?? "Check RevenueCat configuration"),
      });
    },
  });

  const [ascBundleIdInput, setAscBundleIdInput] = useState<string>("");

  type CaptionPreview = {
    appTitle: string;
    appSubtitle: string;
    captions: string[];
    screenTitles: string[];
    screenCount: number;
  };

  // Persist caption state in localStorage so it survives navigation / page reloads
  const captionStorageKey = project ? `atlas_captions_${project.id}` : null;
  const [captionPreview, setCaptionPreviewRaw] = useState<CaptionPreview | null>(() => {
    if (!project) return null;
    try {
      const saved = localStorage.getItem(`atlas_captions_${project.id}`);
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [editedCaptions, setEditedCaptionsRaw] = useState<string[]>(() => {
    if (!project) return [];
    try {
      const saved = localStorage.getItem(`atlas_captions_edited_${project.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  function setCaptionPreview(preview: CaptionPreview | null) {
    setCaptionPreviewRaw(preview);
    if (!captionStorageKey) return;
    if (preview === null) {
      localStorage.removeItem(captionStorageKey);
    } else {
      try { localStorage.setItem(captionStorageKey, JSON.stringify(preview)); } catch { /* quota */ }
    }
  }

  function setEditedCaptions(captions: string[]) {
    setEditedCaptionsRaw(captions);
    if (!captionStorageKey) return;
    if (captions.length === 0) {
      localStorage.removeItem(`atlas_captions_edited_${project?.id}`);
    } else {
      try { localStorage.setItem(`atlas_captions_edited_${project?.id}`, JSON.stringify(captions)); } catch { /* quota */ }
    }
  }

  type ComposedPreview = { dataUrl: string; fileName: string; index: number };

  // Persist composed previews in localStorage so they survive page reloads
  const previewStorageKey = project ? `atlas_previews_${project.id}` : null;
  const [composedPreviews, setComposedPreviewsRaw] = useState<ComposedPreview[] | null>(() => {
    if (!project) return null;
    try {
      const saved = localStorage.getItem(`atlas_previews_${project.id}`);
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });

  function setComposedPreviews(previews: ComposedPreview[] | null) {
    setComposedPreviewsRaw(previews);
    if (!previewStorageKey) return;
    if (previews === null) {
      localStorage.removeItem(previewStorageKey);
    } else {
      try { localStorage.setItem(previewStorageKey, JSON.stringify(previews)); } catch { /* quota */ }
    }
  }

  const [previewId, setPreviewId] = useState<string | null>(null);

  // Style pack picker — persisted per project
  const [selectedPack, setSelectedPackRaw] = useState<number>(() => {
    if (!project) return 0;
    try {
      const saved = localStorage.getItem(`atlas_pack_${project.id}`);
      const n = parseInt(saved ?? '', 10);
      return isNaN(n) ? 0 : n;
    } catch { return 0; }
  });

  function setSelectedPack(val: number) {
    setSelectedPackRaw(val);
    if (!project) return;
    try { localStorage.setItem(`atlas_pack_${project.id}`, String(val)); } catch { /* quota */ }
  }

  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);

  type StylePackPreview = { index: number; name: string; description: string; thumbnails: (string | null)[] };
  const [stylePacks, setStylePacks] = useState<StylePackPreview[] | null>(null);
  const [stylePacksLoading, setStylePacksLoading] = useState(false);

  async function loadTemplatePreviews() {
    if (stylePacks || stylePacksLoading || !project) return;
    setStylePacksLoading(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/template-previews`);
      const data = await res.json() as { packs?: StylePackPreview[]; error?: string };
      if (data.packs) setStylePacks(data.packs);
    } catch { /* ignore */ }
    setStylePacksLoading(false);
  }
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (project) {
      setAscBundleIdInput((project as any).ascBundleId ?? project.bundleId ?? "");
    }
  }, [project?.id]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setLightboxIndex(null); return; }
      if (!composedPreviews) return;
      if (e.key === "ArrowRight") setLightboxIndex((i) => i === null ? null : Math.min(i + 1, composedPreviews.length - 1));
      if (e.key === "ArrowLeft") setLightboxIndex((i) => i === null ? null : Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, composedPreviews]);

  // Auto-load template previews as soon as Stage 2 is active so they're ready when the picker opens
  useEffect(() => {
    const isStage2 = captionPreview !== null && composedPreviews === null;
    if (isStage2) {
      loadTemplatePreviews();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captionPreview, composedPreviews]);

  const runAsoMutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", `/api/projects/${project?.id}/run-aso`, { ascBundleId: ascBundleIdInput }).then(
        (r) => r.json() as Promise<{ ok: boolean; message: string }>
      ),
    onSuccess: (data: { ok: boolean; message: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/logs", project?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      toast({
        title: data.ok ? "MercuryASO activated" : "ASO note",
        description: data.message,
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to trigger MercuryASO agent.", variant: "destructive" });
    },
  });

  const setupMonetizationMutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", `/api/projects/${project?.id}/setup-monetization`, { ascBundleId: ascBundleIdInput }).then(
        (r) => r.json() as Promise<{
          ok: boolean;
          asc: { ok: boolean; monthlyProductId: string; annualProductId: string; message?: string };
          revenuecat: { ok: boolean; entitlementId?: string; offeringId?: string; offeringKey?: string; message?: string };
        }>
      ),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/logs", project?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", slug] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      const parts: string[] = [];
      if (data.asc?.ok) parts.push("ASC subscriptions created");
      else if (data.asc?.message) parts.push(`ASC: ${data.asc.message}`);
      if (data.revenuecat?.ok) parts.push(`RC offering: ${data.revenuecat.offeringKey}`);
      else if (data.revenuecat?.message) parts.push(`RC: ${data.revenuecat.message}`);
      toast({
        title: data.ok ? "Monetization setup complete" : "Monetization note",
        description: parts.join(" · ") || "Done",
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Monetization setup failed.", variant: "destructive" });
    },
  });

  const previewCaptionsMutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", `/api/projects/${project?.id}/preview-captions`, {}).then(
        (r) => r.json() as Promise<CaptionPreview & { error?: string }>
      ),
    onSuccess: (data) => {
      if (data.error) {
        toast({ title: "Preview error", description: data.error, variant: "destructive" });
        return;
      }
      setCaptionPreview(data);
      setEditedCaptions([...data.captions]);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to generate caption preview.", variant: "destructive" });
    },
  });

  const generateScreenshotsMutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", `/api/projects/${project?.id}/generate-screenshots`, {
        ascBundleId: ascBundleIdInput,
        captionsOverride: editedCaptions.length > 0 ? editedCaptions : undefined,
      }).then(
        (r) => r.json() as Promise<{ ok: boolean; composedCount: number; uploadedCount: number; message?: string; error?: string }>
      ),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/logs", project?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      if (data.error) {
        toast({ title: "Screenshots note", description: data.error, variant: "destructive" });
      } else {
        toast({
          title: data.ok ? "Screenshots uploaded" : "Screenshots composed",
          description: data.ok
            ? `${data.uploadedCount} of ${data.composedCount} screenshots uploaded to App Store Connect`
            : (data.message ?? `${data.composedCount} screenshots composed`),
        });
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Screenshot generation failed.", variant: "destructive" });
    },
  });

  const composePreviewMutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", `/api/projects/${project?.id}/compose-preview`, {
        captions: editedCaptions.length > 0 ? editedCaptions : undefined,
        packIndex: selectedPack,
      }).then((r) => r.json() as Promise<{ previewId: string; previews: ComposedPreview[]; composedCount: number; error?: string }>),
    onSuccess: (data) => {
      if (data.error) {
        toast({ title: "Compose error", description: data.error, variant: "destructive" });
        return;
      }
      setComposedPreviews(data.previews);
      setPreviewId(data.previewId);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to compose screenshots.", variant: "destructive" });
    },
  });

  const uploadPreviewedMutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", `/api/projects/${project?.id}/upload-previewed`, {
        previewId,
        ascBundleId: ascBundleIdInput || undefined,
      }).then((r) => r.json() as Promise<{ ok: boolean; composedCount?: number; uploadedCount?: number; message?: string; expired?: boolean; error?: string }>),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/logs", project?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      if (data.expired) {
        setComposedPreviews(null);
        setPreviewId(null);
        toast({ title: "Preview expired", description: "Preview timed out. Please re-compose your screenshots.", variant: "destructive" });
        return;
      }
      if (data.error) {
        toast({ title: "Upload note", description: data.error, variant: "destructive" });
        return;
      }
      // Keep previews visible after upload — don't clear them
      toast({
        title: data.ok ? "Screenshots uploaded" : "Upload note",
        description: data.ok
          ? `${data.uploadedCount} of ${data.composedCount} screenshots uploaded to App Store Connect`
          : (data.message ?? "Upload complete"),
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Upload to App Store Connect failed.", variant: "destructive" });
    },
  });

  const autopilotMutation = useMutation({
    mutationFn: (autopilot: boolean) => apiRequest("PATCH", `/api/projects/${project?.id}`, { autopilot }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", slug] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
  });

  const retryPhaseMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/projects/${project?.id}/retry-phase`).then((r) => r.json()),
    onSuccess: () => {
      toast({ title: "Retrying phase", description: `Restarting pipeline from "${project?.phase.replace(/_/g, " ")}" phase…` });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", slug] });
    },
    onError: () => {
      toast({ title: "Retry failed", variant: "destructive" });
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

  const currentPhaseIdx = PHASES.indexOf(project.phase as typeof PHASES[number]);
  const isKilled = project.status === "killed";
  const isPortfolio = project.track === "portfolio";
  const isUploaded = project.phase === "uploaded";
  const isRunning = project.runStatus === "running";
  const isError = project.runStatus === "error";

  return (
    <div className="p-4 sm:p-6 max-w-screen-xl mx-auto space-y-5">
      {isRunning && (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/10 border border-primary/20 text-sm" data-testid="banner-agent-running">
          <Loader2 className="h-4 w-4 animate-spin text-primary flex-shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="font-medium text-primary">Agent running</span>
            <span className="text-muted-foreground ml-1.5 capitalize">{project.phase.replace(/_/g, " ")} phase — results will appear in logs below</span>
          </div>
        </div>
      )}
      {isError && (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm" data-testid="banner-agent-error">
          <Shield className="h-4 w-4 text-red-500 flex-shrink-0" />
          <span className="font-medium text-red-600 dark:text-red-400 flex-1">Last agent run failed — check logs below</span>
          {!isUploaded && (
            <Button
              size="sm"
              variant="outline"
              data-testid="button-retry-phase-banner"
              className="gap-1.5 border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10 flex-shrink-0 text-xs"
              onClick={() => retryPhaseMutation.mutate()}
              disabled={retryPhaseMutation.isPending}
            >
              {retryPhaseMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
              Retry
            </Button>
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        <Link href="/projects">
          <Button size="icon" variant="ghost" data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
            <Badge variant="outline" className={`border-0 text-xs ${isPortfolio ? "bg-purple-500/15 text-purple-600 dark:text-purple-400" : "bg-blue-500/15 text-blue-600 dark:text-blue-400"}`}>
              {isPortfolio ? <Star className="mr-0.5 h-2.5 w-2.5 inline" /> : null}
              {project.track}
            </Badge>
            {isKilled && (
              <Badge variant="outline" className="border-0 bg-red-500/15 text-red-600 dark:text-red-400 text-xs">
                <Skull className="mr-0.5 h-2.5 w-2.5 inline" />killed
              </Badge>
            )}
            {isRunning && (
              <Badge variant="outline" className="border-0 bg-primary/15 text-primary text-xs">
                <Loader2 className="mr-0.5 h-2.5 w-2.5 inline animate-spin" />running
              </Badge>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-foreground leading-tight truncate">{project.name}</h1>
          <p className="text-xs text-muted-foreground">{project.bundleId} · v{project.version}</p>
        </div>
      </div>

      {/* Auto-pilot toggle */}
      {!isKilled && (
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border" data-testid="autopilot-panel">
          <div className="flex items-center gap-2.5">
            <Zap className={`h-4 w-4 flex-shrink-0 ${project.autopilot ? "text-primary" : "text-muted-foreground"}`} />
            <div>
              <p className="text-sm font-medium text-foreground">Auto-pilot</p>
              <p className="text-xs text-muted-foreground">
                {project.autopilot
                  ? "Advancing automatically through all phases"
                  : "Manual — click Advance Phase to proceed"}
              </p>
            </div>
          </div>
          <Switch
            checked={project.autopilot ?? true}
            onCheckedChange={(val) => autopilotMutation.mutate(val)}
            disabled={autopilotMutation.isPending}
            data-testid="switch-autopilot"
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {!isKilled && !project.autopilot && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => advanceMutation.mutate()}
            disabled={advanceMutation.isPending || isRunning || currentPhaseIdx >= PHASES.length - 1}
            data-testid="button-advance-phase"
            className="gap-1.5"
          >
            {advanceMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ChevronRight className="h-3.5 w-3.5" />}
            Advance Phase
          </Button>
        )}
        {!isKilled && !isUploaded && !isRunning && (project.runStatus === "idle" || project.runStatus === "error") && project.phase !== "research" && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => retryPhaseMutation.mutate()}
            disabled={retryPhaseMutation.isPending}
            data-testid="button-retry-phase"
            className="gap-1.5"
          >
            {retryPhaseMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
            Retry Phase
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
        {metrics && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => syncMetricsMutation.mutate()}
            disabled={syncMetricsMutation.isPending}
            data-testid="button-sync-metrics"
            className="gap-1.5"
          >
            {syncMetricsMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Sync Metrics
          </Button>
        )}
        {isUploaded && !isKilled && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" className="gap-1.5 bg-green-600 text-white" data-testid="button-submit-review">
                <Upload className="h-3.5 w-3.5" />
                Submit for Review
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Submit for App Store Review</AlertDialogTitle>
                <AlertDialogDescription>
                  This will submit <strong>{project.name}</strong> to the App Store for review via the App Store Connect API. Apple's review team will begin evaluating your app.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => submitReviewMutation.mutate()}
                  className="bg-green-600 text-white"
                  data-testid="button-confirm-submit-review"
                >
                  Submit for Review
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        {!isKilled && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="destructive" disabled={killMutation.isPending} data-testid="button-kill" className="gap-1.5">
                <Skull className="h-3.5 w-3.5" />
                Kill
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Kill this project?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will mark <strong>{project.name}</strong> as killed. The project will be stopped and excluded from the pipeline.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => killMutation.mutate()} className="bg-destructive text-destructive-foreground" data-testid="button-confirm-kill">
                  Kill Project
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="sm" variant="ghost" disabled={deleteMutation.isPending} data-testid="button-delete" className="gap-1.5 text-muted-foreground">
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete project permanently?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete <strong>{project.name}</strong>, all its metrics, and all agent logs. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => deleteMutation.mutate()} className="bg-destructive text-destructive-foreground" data-testid="button-confirm-delete">
                Delete Permanently
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" />
              Phase Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            <div className="mb-4">
              <PhaseProgress phase={project.phase as typeof PHASES[number]} />
            </div>
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {PHASES.map((phase, idx) => (
                <div
                  key={phase}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs transition-colors ${
                    idx < currentPhaseIdx ? "text-muted-foreground" :
                    idx === currentPhaseIdx ? "bg-primary/10 text-primary font-medium" :
                    "text-muted-foreground/50"
                  }`}
                >
                  <div className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${
                    idx < currentPhaseIdx ? "bg-green-500" :
                    idx === currentPhaseIdx && isRunning ? "bg-primary animate-pulse" :
                    idx === currentPhaseIdx ? "bg-primary" : "bg-muted"
                  }`} />
                  <span className="capitalize">{phase.replace(/_/g, " ")}</span>
                  {idx === currentPhaseIdx && (
                    <Badge variant="outline" className="border-0 bg-primary/10 text-primary text-[10px] px-1 py-0 ml-auto">
                      {isRunning ? "running" : "current"}
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {(() => {
            let hasShots = false;
            try { hasShots = JSON.parse((project as any).stitchScreenshots ?? "[]").length > 0; } catch {}

            const stage = composedPreviews !== null ? 3 : captionPreview !== null ? 2 : 1;

            if (!hasShots) {
              return (
                <Card data-testid="card-asc-screenshots" className="border-border/40 bg-muted/20 opacity-70">
                  <CardHeader className="px-4 pt-4 pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2 text-muted-foreground">
                      <ImageIcon className="h-4 w-4" />
                      App Store Screenshots
                      <Badge variant="outline" className="ml-auto text-[10px] px-1.5 py-0.5 border-border text-muted-foreground gap-1 flex items-center">
                        <Lock className="h-2.5 w-2.5" /> Step 2
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 pt-0 space-y-2">
                    <div className="flex items-start gap-2 rounded-md bg-amber-500/10 border border-amber-500/20 px-3 py-2.5">
                      <AlertCircle className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                      <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
                        <span className="font-semibold">Requires App Mockups first.</span> App mockups need to be generated before you can compose App Store screenshots. Once the pipeline generates mockups (see below), this section unlocks automatically.
                      </p>
                    </div>
                    <p className="text-[10px] text-muted-foreground leading-relaxed">
                      Generate premium 1242×2688 screenshots with 3D phone mockups, tilted devices, and dual-phone layouts — then upload directly to App Store Connect.
                    </p>
                  </CardContent>
                </Card>
              );
            }

            return (
              <>
                {/* Lightbox overlay */}
                {lightboxIndex !== null && composedPreviews && (
                  <div
                    data-testid="lightbox-overlay"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
                    onClick={() => setLightboxIndex(null)}
                  >
                    <button
                      data-testid="button-lightbox-close"
                      className="absolute top-4 right-4 text-white/70 hover:text-white text-2xl font-bold w-10 h-10 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors"
                      onClick={(e) => { e.stopPropagation(); setLightboxIndex(null); }}
                    >✕</button>
                    <button
                      data-testid="button-lightbox-prev"
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white w-10 h-10 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors disabled:opacity-30"
                      disabled={lightboxIndex === 0}
                      onClick={(e) => { e.stopPropagation(); setLightboxIndex(Math.max(0, lightboxIndex - 1)); }}
                    >←</button>
                    <img
                      data-testid={`lightbox-image-${lightboxIndex}`}
                      src={composedPreviews[lightboxIndex].dataUrl}
                      alt={`Screenshot ${lightboxIndex + 1}`}
                      className="max-w-[90vw] max-h-[90vh] object-contain rounded-xl shadow-2xl"
                      onClick={(e) => e.stopPropagation()}
                    />
                    <button
                      data-testid="button-lightbox-next"
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white w-10 h-10 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors disabled:opacity-30"
                      disabled={lightboxIndex === composedPreviews.length - 1}
                      onClick={(e) => { e.stopPropagation(); setLightboxIndex(Math.min(composedPreviews.length - 1, lightboxIndex + 1)); }}
                    >→</button>
                    <div className="absolute bottom-5 left-1/2 -translate-x-1/2 text-white/60 text-sm">
                      {lightboxIndex + 1} / {composedPreviews.length}
                    </div>
                  </div>
                )}

                {/* ── Template picker sheet ───────────────────────────── */}
                <Sheet open={templatePickerOpen} onOpenChange={setTemplatePickerOpen}>
                  <SheetContent side="bottom" className="max-h-[85vh] flex flex-col rounded-t-2xl px-4 pb-6">
                    <SheetHeader className="mb-3 flex-shrink-0">
                      <SheetTitle className="text-sm font-semibold">Choose Visual Style Pack</SheetTitle>
                      <p className="text-[11px] text-muted-foreground">
                        Each pack uses a curated mix of layouts — every screenshot looks distinct.
                      </p>
                    </SheetHeader>

                    {/* Pack grid */}
                    <div className="flex-1 overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border">
                      {stylePacksLoading && (
                        <div className="grid grid-cols-2 gap-3">
                          {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="rounded-xl bg-muted animate-pulse h-36" />
                          ))}
                        </div>
                      )}
                      {stylePacks && !stylePacksLoading && (
                        <div className="grid grid-cols-2 gap-3">
                          {stylePacks.map((pack) => {
                            const isSelected = selectedPack === pack.index;
                            return (
                              <button
                                key={pack.index}
                                data-testid={`pack-option-${pack.index}`}
                                className={`relative rounded-xl overflow-hidden border-2 transition-all text-left ${isSelected ? 'border-blue-500 shadow-lg shadow-blue-500/20' : 'border-border/40 hover:border-border'}`}
                                onClick={() => { setSelectedPack(pack.index); setTemplatePickerOpen(false); }}
                              >
                                {/* 3-thumbnail strip */}
                                <div className="flex h-24 gap-0.5 overflow-hidden bg-muted/60">
                                  {[0, 1, 2].map((pos) => {
                                    const thumb = pack.thumbnails[pos];
                                    return thumb ? (
                                      <img
                                        key={pos}
                                        src={thumb}
                                        alt={`${pack.name} preview ${pos + 1}`}
                                        className="flex-1 h-full object-cover object-top"
                                        loading="lazy"
                                      />
                                    ) : (
                                      <div key={pos} className="flex-1 h-full bg-muted flex items-center justify-center">
                                        <AlertCircle className="h-3 w-3 text-muted-foreground/40" />
                                      </div>
                                    );
                                  })}
                                </div>
                                {/* Pack name + description */}
                                <div className={`px-2.5 py-2 ${isSelected ? 'bg-blue-500' : 'bg-card'}`}>
                                  <p className={`text-[11px] font-semibold leading-none mb-0.5 ${isSelected ? 'text-white' : 'text-foreground'}`}>
                                    {pack.name}
                                  </p>
                                  <p className={`text-[10px] leading-tight ${isSelected ? 'text-blue-100' : 'text-muted-foreground'}`}>
                                    {pack.description}
                                  </p>
                                </div>
                                {isSelected && (
                                  <div className="absolute top-1.5 right-1.5 bg-blue-500 rounded-full p-0.5 shadow">
                                    <CheckCircle2 className="h-3 w-3 text-white" />
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {!stylePacks && !stylePacksLoading && (
                        <p className="text-xs text-muted-foreground text-center py-8">
                          Open this picker after captions are generated to load previews.
                        </p>
                      )}
                    </div>
                  </SheetContent>
                </Sheet>

                <Card data-testid="card-asc-screenshots" className="border-blue-500/30 bg-blue-500/5">
                  <CardHeader className="px-4 pt-4 pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <ImageIcon className="h-4 w-4 text-blue-400" />
                      App Store Screenshots
                      <div className="ml-auto flex items-center gap-1.5">
                        {stage === 2 && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 border-blue-500/40 text-blue-500">
                            {editedCaptions.length} headings ready
                          </Badge>
                        )}
                        {stage === 3 && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 border-emerald-500/40 text-emerald-500">
                            {composedPreviews!.length} composed
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 border-border">1242×2688</Badge>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 border-blue-500/40 text-blue-500 gap-1 flex items-center">
                          <CheckCircle2 className="h-2.5 w-2.5" /> Step 2
                        </Badge>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 pt-0 space-y-3">

                    {/* Stage 1 — Generate headings */}
                    {stage === 1 && (
                      <>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          Generate branded App Store screenshots with premium templates — including 3D-style phone mockups, tilted devices, and dual-phone layouts. Preview and edit AI-written headings before composing.
                        </p>
                        <Button
                          size="sm"
                          data-testid="button-preview-captions"
                          className="gap-1.5 w-full text-xs bg-blue-600 hover:bg-blue-700 text-white border-0"
                          onClick={() => previewCaptionsMutation.mutate()}
                          disabled={previewCaptionsMutation.isPending}
                        >
                          {previewCaptionsMutation.isPending ? (
                            <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating headings…</>
                          ) : (
                            <><ImageIcon className="h-3.5 w-3.5" /> Preview &amp; Edit Headings</>
                          )}
                        </Button>
                      </>
                    )}

                    {/* Stage 2 — Edit headings → Compose */}
                    {stage === 2 && captionPreview && (
                      <>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-medium text-foreground">Screenshot headings</p>
                            <button
                              data-testid="button-reset-captions"
                              className="text-[10px] text-muted-foreground hover:text-foreground underline"
                              onClick={() => { setCaptionPreview(null); setEditedCaptions([]); setComposedPreviews(null); setPreviewId(null); }}
                            >
                              Reset
                            </button>
                          </div>
                          <p className="text-[10px] text-muted-foreground leading-relaxed">
                            Edit the headline for each screenshot, then click Compose to see actual designed images.
                          </p>
                          <div className="space-y-2 max-h-64 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border">
                            {editedCaptions.map((caption, i) => (
                              <div key={i} className="space-y-0.5" data-testid={`caption-row-${i}`}>
                                <label className="text-[10px] text-muted-foreground truncate block">
                                  {i + 1}. {captionPreview.screenTitles[i] ?? `Screen ${i + 1}`}
                                </label>
                                <input
                                  data-testid={`input-caption-${i}`}
                                  type="text"
                                  value={caption}
                                  maxLength={35}
                                  onChange={(e) => {
                                    const next = [...editedCaptions];
                                    next[i] = e.target.value;
                                    setEditedCaptions(next);
                                  }}
                                  className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                        {/* Template selector */}
                        <button
                          data-testid="button-choose-template"
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/15 transition-colors text-left"
                          onClick={() => { setTemplatePickerOpen(true); loadTemplatePreviews(); }}
                        >
                          <Palette className="h-4 w-4 text-blue-400 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-semibold text-blue-300 leading-none mb-0.5">Visual Style</p>
                            <p className="text-[10px] text-blue-400/70 truncate">
                              {stylePacks
                                ? (stylePacks[selectedPack]?.name ?? `Pack ${selectedPack}`)
                                : ['Showcase', 'Editorial', 'Bold & Colorful', 'Clean & Light', 'Dynamic Angles', 'Minimal Dark'][selectedPack] ?? `Pack ${selectedPack}`}
                            </p>
                          </div>
                          {/* Tiny thumbnail strip — shows 3 thumbnails from selected pack */}
                          {stylePacks && stylePacks[selectedPack] && (
                            <div className="flex gap-0.5 flex-shrink-0">
                              {stylePacks[selectedPack].thumbnails
                                .filter(Boolean)
                                .slice(0, 3)
                                .map((thumb, i) => (
                                  <img
                                    key={i}
                                    src={thumb!}
                                    alt={`Pack preview ${i + 1}`}
                                    className="h-8 w-4 object-cover rounded-sm border border-white/10"
                                  />
                                ))}
                            </div>
                          )}
                          {stylePacksLoading && (
                            <Loader2 className="h-3.5 w-3.5 text-blue-400/50 animate-spin flex-shrink-0" />
                          )}
                          <ChevronRight className="h-3.5 w-3.5 text-blue-400/50 flex-shrink-0" />
                        </button>

                        <Button
                          size="sm"
                          data-testid="button-compose-screenshots"
                          className="gap-1.5 w-full text-xs bg-blue-600 hover:bg-blue-700 text-white border-0"
                          onClick={() => composePreviewMutation.mutate()}
                          disabled={composePreviewMutation.isPending}
                        >
                          {composePreviewMutation.isPending ? (
                            <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Composing screenshots…</>
                          ) : (
                            <><ImageIcon className="h-3.5 w-3.5" /> Compose Screenshots</>
                          )}
                        </Button>
                      </>
                    )}

                    {/* Stage 3 — Visual gallery + Upload */}
                    {stage === 3 && composedPreviews && (
                      <>
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-medium text-foreground">Composed screenshots</p>
                          <button
                            data-testid="button-reedit-captions"
                            className="text-[10px] text-muted-foreground hover:text-foreground underline"
                            onClick={() => { setComposedPreviews(null); setPreviewId(null); }}
                          >
                            Re-edit
                          </button>
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          Click the pill on any screenshot to edit its headline, then Re-compose.
                        </p>

                        {/* 2-column thumbnail grid with inline caption editing */}
                        <div className="grid grid-cols-2 gap-2">
                          {composedPreviews.map((preview) => {
                            const i = preview.index;
                            return (
                              <div
                                key={i}
                                data-testid={`screenshot-thumb-${i}`}
                                className="relative rounded-lg overflow-hidden border border-border/60 bg-muted aspect-[9/19.5]"
                              >
                                {/* Image — click opens lightbox */}
                                <img
                                  src={preview.dataUrl}
                                  alt={`Screenshot ${i + 1}`}
                                  className="w-full h-full object-cover cursor-pointer"
                                  loading="lazy"
                                  onClick={() => setLightboxIndex(i)}
                                />

                                {/* Inline caption editing overlay */}
                                {editedCaptions[i] !== undefined && (
                                  <EditableCaptionBadge
                                    caption={editedCaptions[i]}
                                    onChange={(val) => {
                                      const next = [...editedCaptions];
                                      next[i] = val;
                                      setEditedCaptions(next);
                                    }}
                                  />
                                )}

                                {/* Index badge */}
                                <div className="absolute bottom-1 left-1 text-[9px] text-white/80 bg-black/40 px-1 rounded pointer-events-none">
                                  {i + 1}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Re-compose button */}
                        <Button
                          size="sm"
                          data-testid="button-recompose-screenshots"
                          variant="outline"
                          className="gap-1.5 w-full text-xs"
                          onClick={() => composePreviewMutation.mutate()}
                          disabled={composePreviewMutation.isPending}
                        >
                          {composePreviewMutation.isPending ? (
                            <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Recomposing…</>
                          ) : (
                            <><RefreshCw className="h-3.5 w-3.5" /> Re-compose with edits</>
                          )}
                        </Button>

                        {(() => {
                          const hasReplitBuild = !!(project as any).replitLink;
                          const hasAscBundle = !!ascBundleIdInput && !ascBundleIdInput.startsWith("com.atlas.");

                          if (!hasReplitBuild || !hasAscBundle) {
                            const missingItems: string[] = [];
                            if (!hasReplitBuild) missingItems.push("Complete Step 3 (Build in Replit)");
                            if (!hasAscBundle) missingItems.push("Enter your App Store Connect Bundle ID in Step 4");
                            return (
                              <div className="rounded-md border border-border/40 bg-muted/30 px-3 py-2.5 space-y-1.5">
                                <div className="flex items-center gap-1.5">
                                  <Lock className="h-3 w-3 text-muted-foreground shrink-0" />
                                  <p className="text-[10px] font-medium text-muted-foreground">Upload locked</p>
                                </div>
                                <ul className="space-y-0.5">
                                  {missingItems.map((item, idx) => (
                                    <li key={idx} className="text-[10px] text-muted-foreground flex items-start gap-1">
                                      <span className="mt-0.5 shrink-0">•</span>
                                      <span>{item}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            );
                          }

                          return (
                            <Button
                              size="sm"
                              data-testid="button-upload-previewed"
                              className="gap-1.5 w-full text-xs bg-emerald-600 hover:bg-emerald-700 text-white border-0"
                              onClick={() => uploadPreviewedMutation.mutate()}
                              disabled={uploadPreviewedMutation.isPending}
                            >
                              {uploadPreviewedMutation.isPending ? (
                                <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading to App Store Connect…</>
                              ) : (
                                <><Upload className="h-3.5 w-3.5" /> Upload to App Store Connect →</>
                              )}
                            </Button>
                          );
                        })()}
                      </>
                    )}

                  </CardContent>
                </Card>
              </>
            );
          })()}

          {(() => {
            let screenshots: { url: string; title: string; section: string; html?: string }[] = [];
            try { screenshots = JSON.parse((project as any).stitchScreenshots ?? "[]"); } catch {}
            const onboardingShots = screenshots.filter(s => s.section === "onboarding");
            const mainShots = screenshots.filter(s => s.section === "main");
            const showLabels = onboardingShots.length > 0 && mainShots.length > 0;
            const isGeminiFallback = screenshots.some(s => s.url?.startsWith("data:"));

            const downloadPng = async (url: string, title: string) => {
              try {
                const res = await fetch(url);
                const blob = await res.blob();
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `${title.replace(/[^a-z0-9]/gi, "_")}.png`;
                a.click();
                URL.revokeObjectURL(a.href);
              } catch {
                window.open(url, "_blank");
              }
            };

            const ScreenCard = ({ s, testId }: { s: typeof screenshots[0]; testId: string }) => (
              <div className="flex-shrink-0 flex flex-col items-center gap-1" data-testid={testId}>
                <div className="relative w-[100px] h-[185px] rounded-[18px] border-2 border-border overflow-hidden bg-muted group">
                  <img src={s.url} alt={s.title} className="w-full h-full object-cover" loading="lazy" />
                  <div className="absolute top-1 right-1 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {s.html && (
                      <button
                        data-testid={`${testId}-copy-html`}
                        title="Copy HTML code"
                        className="w-6 h-6 rounded-md bg-black/70 hover:bg-black/90 flex items-center justify-center"
                        onClick={() => {
                          navigator.clipboard.writeText(s.html!);
                          toast({ title: "HTML copied", description: `${s.title} code copied to clipboard.` });
                        }}
                      >
                        <Code className="h-3 w-3 text-white" />
                      </button>
                    )}
                    {s.url && !s.url.startsWith("data:") && (
                      <button
                        data-testid={`${testId}-download-png`}
                        title="Download PNG"
                        className="w-6 h-6 rounded-md bg-black/70 hover:bg-black/90 flex items-center justify-center"
                        onClick={() => downloadPng(s.url, s.title)}
                      >
                        <Download className="h-3 w-3 text-white" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[9px] text-muted-foreground truncate w-[100px] text-center">{s.title}</p>
              </div>
            );

            const mockupFailed = screenshots.length === 0 && project.phase === "ready_for_eas" && project.runStatus === "idle";

            if (screenshots.length === 0) {
              return (
                <Card data-testid="card-mockup-gallery" className="border-border/50">
                  <CardHeader className="px-4 pt-4 pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <span className="text-base">📱</span>
                      App Mockups
                      <Badge variant="outline" className={`ml-auto text-[10px] px-1.5 py-0.5 gap-1 flex items-center ${mockupFailed ? "border-amber-500 text-amber-600 dark:text-amber-400" : "border-primary/40 text-primary"}`}>
                        {mockupFailed ? <AlertCircle className="h-2.5 w-2.5" /> : <Clock className="h-2.5 w-2.5" />} Step 1
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 pt-0 space-y-2">
                    {mockupFailed ? (
                      <div className="flex items-start gap-2 rounded-md bg-amber-500/10 border border-amber-500/30 px-3 py-2.5">
                        <AlertCircle className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          <span className="font-semibold text-amber-600 dark:text-amber-400">Visual design generation failed.</span> Click <strong>'Retry Phase'</strong> to regenerate the app screen mockups — this is required before the app can complete.
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 rounded-md bg-primary/5 border border-primary/20 px-3 py-2.5">
                        <Clock className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          <span className="font-semibold text-foreground">Mockups pending.</span> The AI design pipeline automatically generates app screen mockups as this project advances through its build phases. Once generated, they'll appear here and unlock App Store screenshot composition.
                        </p>
                      </div>
                    )}
                    <p className="text-[10px] text-muted-foreground leading-relaxed">
                      Mockups are generated by the AI design pipeline — onboarding flow + main feature screens — and serve as the visual foundation for all App Store assets.
                    </p>
                  </CardContent>
                </Card>
              );
            }

            return (
              <Card data-testid="card-mockup-gallery">
                <CardHeader className="px-4 pt-4 pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <span className="text-base">📱</span>
                    App Mockups
                    <div className="ml-auto flex items-center gap-1.5">
                      <Badge
                        data-testid="badge-mockup-source"
                        variant="outline"
                        className={`text-[10px] px-1.5 py-0.5 ${isGeminiFallback ? "border-amber-500 text-amber-600 dark:text-amber-400" : "border-blue-500 text-blue-600 dark:text-blue-400"}`}
                      >
                        {isGeminiFallback ? "AI Mockup" : "Design"}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 border-border">
                        {screenshots.length} screens
                      </Badge>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 border-primary/40 text-primary gap-1 flex items-center">
                        <CheckCircle2 className="h-2.5 w-2.5" /> Step 1
                      </Badge>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 space-y-4">
                  {showLabels && onboardingShots.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">Onboarding Flow</span>
                        <span className="text-[10px] text-muted-foreground">({onboardingShots.length} screens)</span>
                      </div>
                      <div className="flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
                        {onboardingShots.map((s, i) => (
                          <ScreenCard key={i} s={s} testId={`mockup-onboarding-${i}`} />
                        ))}
                      </div>
                    </div>
                  )}
                  {showLabels && mainShots.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">Main Screens</span>
                        <span className="text-[10px] text-muted-foreground">({mainShots.length} screens)</span>
                      </div>
                      <div className="flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
                        {mainShots.map((s, i) => (
                          <ScreenCard key={i} s={s} testId={`mockup-main-${i}`} />
                        ))}
                      </div>
                    </div>
                  )}
                  {!showLabels && (
                    <div className="flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
                      {screenshots.map((s, i) => (
                        <ScreenCard key={i} s={s} testId={`mockup-screen-${i}`} />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })()}

          <Card data-testid="card-replit-agent" className="border-[#F26207]/40 bg-[#F26207]/5">
            <CardHeader className="px-4 pt-4 pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <div className="h-4 w-4 rounded-sm bg-[#F26207] flex items-center justify-center flex-shrink-0">
                  <span className="text-[9px] font-bold text-white leading-none">R</span>
                </div>
                Build Full App in Replit
                <Badge variant="outline" className="ml-auto text-[10px] px-1.5 py-0.5 border-[#F26207]/50 text-[#F26207] gap-1 flex items-center">
                  <CheckCircle2 className="h-2.5 w-2.5" /> Step 3
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0 space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Copy the pre-loaded prompt below and paste it directly into Replit Agent to build a complete production app — PostgreSQL database, JWT auth, Express API &amp; RevenueCat subscriptions.
              </p>
              <div className="flex items-start gap-2 rounded-md bg-[#F26207]/8 border border-[#F26207]/20 px-3 py-2">
                <AlertCircle className="h-3.5 w-3.5 text-[#F26207] mt-0.5 shrink-0" />
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  <span className="font-semibold text-foreground">Bundle ID matters.</span> When Replit deploys your app, note the registered bundle ID (e.g. <span className="font-mono">app.replit.yourapp</span>) — you'll need it in Step 4 for App Store Connect and RevenueCat setup.
                </p>
              </div>
              {(project as any).replitPrompt ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5 w-full text-xs"
                    data-testid="button-copy-replit-prompt"
                    onClick={() => {
                      navigator.clipboard.writeText((project as any).replitPrompt);
                      toast({ title: "Prompt copied", description: "Paste it into Replit Agent's prompt box to build your app." });
                    }}
                  >
                    <Copy className="h-3 w-3" />
                    Copy prompt to clipboard
                  </Button>
                  <p className="text-[10px] text-muted-foreground text-center">
                    New to Replit?{" "}
                    <a
                      href="https://replit.com/refer/wealthmastermin"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#F26207] hover:underline"
                      data-testid="link-replit-referral"
                    >
                      Create a free account →
                    </a>
                  </p>
                </>
              ) : (
                <div className="flex items-center gap-2 py-2 px-3 rounded-md bg-muted/40 border border-border">
                  <Loader2 className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
                  <p className="text-[11px] text-muted-foreground">
                    Replit prompt generates automatically once this app reaches the build phase
                  </p>
                </div>
              )}
              <div className="pt-1 border-t border-border/50">
                <p className="text-[10px] text-muted-foreground font-mono break-all leading-relaxed">
                  {project.bundleId}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-mercury-aso" className="border-green-500/40 bg-green-500/5">
            <CardHeader className="px-4 pt-4 pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500 flex-shrink-0" />
                MercuryASO — App Store Optimization
                <Badge variant="outline" className="ml-auto text-[10px] px-1.5 py-0.5 border-green-500/40 text-green-600 dark:text-green-400 gap-1 flex items-center">
                  <CheckCircle2 className="h-2.5 w-2.5" /> Step 4
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0 space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Generate AI-written App Store metadata (title, subtitle, keywords, description) and upload it directly to App Store Connect.
              </p>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground" htmlFor="input-asc-bundle-id">
                  App Store Connect Bundle ID
                </label>
                <input
                  id="input-asc-bundle-id"
                  data-testid="input-asc-bundle-id"
                  type="text"
                  value={ascBundleIdInput}
                  onChange={(e) => setAscBundleIdInput(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2 rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-green-500"
                  placeholder="com.yourcompany.appname"
                />
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  Enter the bundle ID from your Replit-built app (Step 3). This must match exactly what's registered in App Store Connect — it may differ from Atlas's generated ID (e.g. <span className="font-mono">app.replit.yourapp</span>).
                </p>
              </div>
              <Button
                size="sm"
                data-testid="button-activate-aso"
                className="gap-1.5 w-full text-xs bg-green-600 hover:bg-green-700 text-white border-0"
                onClick={() => runAsoMutation.mutate()}
                disabled={runAsoMutation.isPending || !ascBundleIdInput}
              >
                {runAsoMutation.isPending ? (
                  <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Activating MercuryASO…</>
                ) : (
                  <>Activate MercuryASO →</>
                )}
              </Button>

              {/* ── Monetization Setup — Step 5 ── */}
              {(() => {
                const hasProperBundleId = !!ascBundleIdInput && !ascBundleIdInput.startsWith("com.atlas.");
                const monetizationLocked = !hasProperBundleId;
                return (
                  <div className={`pt-3 border-t border-border/50 space-y-2 ${monetizationLocked ? "opacity-60" : ""}`}>
                    <div className="flex items-center gap-1.5">
                      <DollarSign className="h-3.5 w-3.5 text-indigo-400" />
                      <span className="text-xs font-semibold text-foreground">RevenueCat Monetization</span>
                      <Badge variant="outline" className={`ml-auto text-[10px] px-1.5 py-0.5 gap-1 flex items-center ${monetizationLocked ? "border-border text-muted-foreground" : "border-indigo-500/40 text-indigo-500"}`}>
                        {monetizationLocked ? <Lock className="h-2.5 w-2.5" /> : <CheckCircle2 className="h-2.5 w-2.5" />}
                        Step 5
                      </Badge>
                    </div>
                    {monetizationLocked ? (
                      <div className="flex items-start gap-2 rounded-md bg-amber-500/10 border border-amber-500/20 px-3 py-2">
                        <AlertCircle className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                        <p className="text-[10px] text-amber-700 dark:text-amber-400 leading-relaxed">
                          <span className="font-semibold">Requires a valid Bundle ID first.</span> Complete Step 3 (Replit build) and enter your App Store Connect bundle ID above, then run ASO. This section unlocks once a non-Atlas bundle ID is set.
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 rounded-md bg-indigo-500/8 border border-indigo-500/20 px-3 py-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-indigo-400 mt-0.5 shrink-0" />
                        <p className="text-[10px] text-muted-foreground leading-relaxed">
                          <span className="font-semibold text-foreground">Fully automated.</span> MercuryASO creates the In-App Purchases and Subscriptions in App Store Connect, then wires them up in RevenueCat — entitlement, offering, and packages — all in one step.
                        </p>
                      </div>
                    )}
                    <p className="text-[10px] text-muted-foreground leading-relaxed">
                      Creates App Store subscriptions and configures the full RevenueCat product catalog — entitlement, per-app offering, and packages — in one click.
                    </p>
                    {((project as any).monthlyPrice || (project as any).annualPrice) && (
                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                        <span className="font-medium text-foreground">Pricing from PRD:</span>
                        <span className="font-mono bg-muted/60 px-1.5 py-0.5 rounded text-indigo-400">
                          ${((project as any).monthlyPrice ?? 4.99).toFixed(2)}/mo
                        </span>
                        <span className="text-muted-foreground/50">·</span>
                        <span className="font-mono bg-muted/60 px-1.5 py-0.5 rounded text-indigo-400">
                          ${((project as any).annualPrice ?? 29.99).toFixed(2)}/yr
                        </span>
                      </div>
                    )}
                    {(project as any).rcOfferingKey && (
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-[10px] text-muted-foreground">RC Offering Key:</span>
                        <code
                          data-testid="text-rc-offering-key"
                          className="text-[10px] font-mono bg-muted/60 text-green-400 px-1.5 py-0.5 rounded cursor-pointer select-all"
                          onClick={() => navigator.clipboard.writeText((project as any).rcOfferingKey)}
                          title="Click to copy"
                        >
                          {(project as any).rcOfferingKey}
                        </code>
                      </div>
                    )}
                    <Button
                      size="sm"
                      data-testid="button-setup-monetization"
                      className="gap-1.5 w-full text-xs bg-indigo-600 hover:bg-indigo-700 text-white border-0"
                      onClick={() => setupMonetizationMutation.mutate()}
                      disabled={setupMonetizationMutation.isPending || !ascBundleIdInput || monetizationLocked}
                    >
                      {setupMonetizationMutation.isPending ? (
                        <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Setting up monetization…</>
                      ) : (
                        <>Setup RevenueCat Monetization →</>
                      )}
                    </Button>
                  </div>
                );
              })()}

            </CardContent>
          </Card>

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
                {installTrend.length > 0 && metrics.installs > 0 && (
                  <div className="mt-3">
                    <p className="text-[10px] text-muted-foreground mb-1">Install growth trend</p>
                    <ResponsiveContainer width="100%" height={80}>
                      <AreaChart data={installTrend} margin={{ top: 0, right: 0, left: -40, bottom: 0 }}>
                        <defs>
                          <linearGradient id="ig" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="week" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--card-border))",
                            borderRadius: "6px",
                            fontSize: "11px",
                          }}
                          formatter={(v: number) => [v.toLocaleString(), "Installs"]}
                        />
                        <Area type="monotone" dataKey="installs" stroke="hsl(var(--primary))" strokeWidth={1.5} fill="url(#ig)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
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
                    project.qualityScore >= 7.5 ? "bg-amber-500" :
                    project.qualityScore > 0 ? "bg-red-500" : "bg-muted-foreground/20"
                  }`}
                  style={{ width: `${(project.qualityScore / 10) * 100}%` }}
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <div className={`h-1.5 w-1.5 rounded-full ${project.qualityScore >= 7.5 ? "bg-green-500" : "bg-muted"}`} />
                  <span className="text-muted-foreground">Experiment threshold (7.5)</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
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

      <Card>
        <CardHeader className="pb-2 px-4 pt-4">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            Agent Activity
            {isRunning && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary ml-auto" />}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-0">
          {logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Package className="h-8 w-8 text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No agent activity yet</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {logs.map((log) => <LogEntry key={log.id} log={log} />)}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
