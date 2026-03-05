import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { AppIdea } from "@shared/schema";
import {
  Plus, Lightbulb, Zap, Clock, CheckCircle, Trash2,
  ChevronDown, ChevronUp, ArrowRight, Search
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation } from "wouter";

const ideaSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  category: z.string().min(1, "Category required"),
  priority: z.number().min(0).max(10),
});

type IdeaForm = z.infer<typeof ideaSchema>;

const statusConfig: Record<string, { color: string; icon: typeof Lightbulb; label: string }> = {
  queued: { color: "bg-blue-500/15 text-blue-600 dark:text-blue-400", icon: Clock, label: "Queued" },
  discovered: { color: "bg-purple-500/15 text-purple-600 dark:text-purple-400", icon: Search, label: "Discovered" },
  processing: { color: "bg-amber-500/15 text-amber-600 dark:text-amber-400", icon: Zap, label: "Processing" },
  promoted: { color: "bg-green-500/15 text-green-600 dark:text-green-400", icon: CheckCircle, label: "Promoted" },
  converted: { color: "bg-green-500/15 text-green-600 dark:text-green-400", icon: CheckCircle, label: "Converted" },
};

function scoreColor(score: number): string {
  if (score >= 8) return "bg-green-500/15 text-green-600 dark:text-green-400";
  if (score >= 6) return "bg-amber-500/15 text-amber-600 dark:text-amber-400";
  if (score > 0) return "bg-red-500/15 text-red-600 dark:text-red-400";
  return "bg-muted text-muted-foreground";
}

function sourceLabel(source?: string | null): { label: string; style: string } | null {
  if (!source) return null;
  if (source.includes("starterstory-youtube")) return { label: "▶ Starter Story", style: "bg-red-500/10 text-red-500 border-red-500/20" };
  if (source.includes("starterstory")) return { label: "▶ Starter Story", style: "bg-red-500/10 text-red-500 border-red-500/20" };
  if (source.includes("reddit")) return { label: "reddit", style: "bg-orange-500/10 text-orange-500 border-orange-500/20" };
  if (source.includes("producthunt")) return { label: "producthunt", style: "bg-amber-500/10 text-amber-600 border-amber-500/20" };
  if (source.includes("appstore")) return { label: "app store", style: "bg-blue-500/10 text-blue-500 border-blue-500/20" };
  return { label: source.split("/")[0] ?? source, style: "bg-muted text-muted-foreground" };
}

function IdeaCard({ idea, onPromote, isPromoting }: {
  idea: AppIdea;
  onPromote: () => void;
  isPromoting: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();
  const { data: queryData } = useQuery<AppIdea[]>({ queryKey: ["/api/ideas"] });
  const _ = queryData;

  const deleteIdea = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/ideas/${idea.id}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ideas"] });
      toast({ title: "Idea removed" });
    },
  });

  const cfg = statusConfig[idea.status] ?? statusConfig.queued;
  const StatusIcon = cfg.icon;
  const src = sourceLabel(idea.source);
  const isPromotable = idea.status !== "promoted" && idea.status !== "converted";

  return (
    <Card className="hover-elevate" data-testid={`card-idea-${idea.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <Badge variant="outline" className={`border-0 text-xs ${cfg.color}`}>
                <StatusIcon className="mr-0.5 h-2.5 w-2.5" />
                {cfg.label}
              </Badge>
              <Badge variant="outline" className="border-0 bg-muted text-muted-foreground text-xs">
                {idea.category}
              </Badge>
              {idea.score > 0 && (
                <Badge variant="outline" className={`border-0 text-xs ${scoreColor(idea.score)}`}>
                  {idea.score.toFixed(1)} / 10
                </Badge>
              )}
              {src && (
                <Badge variant="outline" className={`border text-xs ${src.style}`}>
                  {src.label}
                </Badge>
              )}
            </div>
            <h3 className="text-sm font-semibold text-foreground">{idea.title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed line-clamp-2">{idea.description}</p>

            {idea.rawContext && (
              <>
                <button
                  onClick={() => setExpanded(!expanded)}
                  className="flex items-center gap-1 mt-1.5 text-[10px] text-primary hover:underline"
                  data-testid={`button-expand-context-${idea.id}`}
                >
                  {expanded ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
                  {expanded ? "Hide source" : "View source context"}
                </button>
                {expanded && (
                  <div className="mt-2 p-2 rounded text-[10px] leading-relaxed bg-muted/50 max-h-32 overflow-y-auto">
                    {idea.rawContext}
                  </div>
                )}
              </>
            )}

            {idea.createdAt && (
              <p className="text-[10px] text-muted-foreground mt-1.5">
                {idea.status === "discovered" ? "Discovered" : "Added"} {formatDistanceToNow(new Date(idea.createdAt), { addSuffix: true })}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5 flex-shrink-0">
            {isPromotable && (
              <Button
                size="sm"
                className="h-7 text-xs gap-1 px-2"
                onClick={onPromote}
                disabled={isPromoting}
                data-testid={`button-promote-idea-${idea.id}`}
              >
                {isPromoting ? <Zap className="h-3 w-3 animate-pulse" /> : <ArrowRight className="h-3 w-3" />}
                {isPromoting ? "..." : "Promote"}
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-muted-foreground"
              onClick={() => deleteIdea.mutate()}
              disabled={deleteIdea.isPending}
              data-testid={`button-delete-idea-${idea.id}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Ideas() {
  const [open, setOpen] = useState(false);
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const { data: ideas = [], isLoading } = useQuery<AppIdea[]>({
    queryKey: ["/api/ideas"],
    refetchInterval: 30000,
  });

  const createIdea = useMutation({
    mutationFn: (data: IdeaForm) => apiRequest("POST", "/api/ideas", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ideas"] });
      setOpen(false);
      form.reset();
      toast({ title: "Idea added", description: "Added to the queue for processing." });
    },
  });

  const promoteIdea = useMutation({
    mutationFn: (id: string) => apiRequest("POST", `/api/ideas/${id}/promote`, {}).then((r) => r.json()),
    onSuccess: (data: { project: { slug: string }; idea: AppIdea }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/ideas"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setPromotingId(null);
      toast({
        title: "Promoted to project",
        description: `"${data.idea.title}" is now running in auto-pilot.`,
      });
      navigate(`/projects/${data.project.slug}`);
    },
    onError: () => {
      setPromotingId(null);
      toast({ title: "Promotion failed", variant: "destructive" });
    },
  });

  const form = useForm<IdeaForm>({
    resolver: zodResolver(ideaSchema),
    defaultValues: { title: "", description: "", category: "productivity", priority: 5 },
  });

  const discovered = ideas.filter((i) => i.status === "discovered");
  const queued = ideas.filter((i) => i.status === "queued");
  const promoted = ideas.filter((i) => i.status === "promoted" || i.status === "converted");
  const active = ideas.filter((i) => i.status !== "promoted" && i.status !== "converted");

  return (
    <div className="p-4 sm:p-6 max-w-screen-xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Idea Queue</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {discovered.length > 0
              ? `${discovered.length} discovered by KimiScout · ${queued.length} manually queued`
              : `${queued.length} ideas waiting`}
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} data-testid="button-add-idea" className="gap-1.5">
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Add Idea</span>
          <span className="sm:hidden">Add</span>
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Discovered", count: discovered.length, color: "text-purple-600 dark:text-purple-400" },
          { label: "Queued", count: queued.length, color: "text-blue-600 dark:text-blue-400" },
          { label: "Promoted", count: promoted.length, color: "text-green-600 dark:text-green-400" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-3 sm:p-4 text-center">
              <p className={`text-xl sm:text-2xl font-bold tabular-nums ${s.color}`}>{s.count}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
      ) : active.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Lightbulb className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm font-medium text-muted-foreground">No ideas yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              KimiScout will search Reddit, App Store & Product Hunt automatically.
              Or add an idea manually.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {active.map((idea) => (
            <IdeaCard
              key={idea.id}
              idea={idea}
              onPromote={() => {
                setPromotingId(idea.id);
                promoteIdea.mutate(idea.id);
              }}
              isPromoting={promotingId === idea.id && promoteIdea.isPending}
            />
          ))}
          {promoted.length > 0 && (
            <div className="pt-2">
              <p className="text-xs text-muted-foreground font-medium px-1 mb-2">Already promoted</p>
              {promoted.map((idea) => (
                <IdeaCard
                  key={idea.id}
                  idea={idea}
                  onPromote={() => {}}
                  isPromoting={false}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add App Idea</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => createIdea.mutate(d))} className="space-y-4">
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Sleep tracker with AI insights" {...field} data-testid="input-idea-title" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Describe the app idea, target audience, core value..."
                      className="resize-none"
                      rows={3}
                      {...field}
                      data-testid="input-idea-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-3">
                <FormField control={form.control} name="category" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-idea-category">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="productivity">Productivity</SelectItem>
                        <SelectItem value="health">Health</SelectItem>
                        <SelectItem value="finance">Finance</SelectItem>
                        <SelectItem value="education">Education</SelectItem>
                        <SelectItem value="entertainment">Entertainment</SelectItem>
                        <SelectItem value="social">Social</SelectItem>
                        <SelectItem value="utilities">Utilities</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="priority" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority (0-10)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        max={10}
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                        data-testid="input-idea-priority"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createIdea.isPending} data-testid="button-submit-idea">
                  {createIdea.isPending ? "Adding..." : "Add to Queue"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
