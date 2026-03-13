import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Key, Plus, Trash2, Copy, Eye, EyeOff, ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  active: boolean;
  lastUsedAt: string | null;
  createdAt: string;
  plainKey?: string;
}

function formatDate(iso: string | null) {
  if (!iso) return "Never";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function Settings() {
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [newKeyData, setNewKeyData] = useState<{ id: string; plainKey: string } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: keys = [], isLoading } = useQuery<ApiKey[]>({
    queryKey: ["/api/keys"],
  });

  const createMutation = useMutation({
    mutationFn: (name: string) => apiRequest("POST", "/api/keys", { name }),
    onSuccess: async (res) => {
      const data = await res.json();
      setNewKeyData({ id: data.id, plainKey: data.plainKey });
      setNewName("");
      setCreateOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/keys"] });
    },
    onError: () => toast({ title: "Failed to create API key", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/keys/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/keys"] });
      toast({ title: "API key revoked" });
      setDeleteId(null);
    },
    onError: () => toast({ title: "Failed to revoke key", variant: "destructive" }),
  });

  function copyToClipboard(text: string, label = "Copied") {
    navigator.clipboard.writeText(text);
    toast({ title: label });
  }

  const baseUrl = window.location.origin;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage API keys and external integrations</p>
      </div>

      {/* API Keys */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Key className="h-5 w-5" />
              API Keys
            </CardTitle>
            <CardDescription className="mt-1">
              Use these keys to access the Atlas API from external Replit apps or automation scripts.
              Include the key as an <code className="bg-muted px-1 rounded text-xs">x-api-key</code> header on requests to <code className="bg-muted px-1 rounded text-xs">/api/v1/</code>.
            </CardDescription>
          </div>
          <Button
            data-testid="button-create-api-key"
            onClick={() => setCreateOpen(true)}
            size="sm"
            className="shrink-0"
          >
            <Plus className="h-4 w-4 mr-1" />
            New Key
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-muted-foreground text-sm py-4">Loading keys…</div>
          ) : keys.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Key className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No API keys yet</p>
              <p className="text-sm mt-1">Create one to connect external apps to Atlas</p>
            </div>
          ) : (
            <div className="divide-y">
              {keys.map((key) => (
                <div key={key.id} data-testid={`row-apikey-${key.id}`} className="flex items-center justify-between py-4 gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span data-testid={`text-keyname-${key.id}`} className="font-medium">{key.name}</span>
                      <Badge variant={key.active ? "default" : "secondary"} className="text-xs">
                        {key.active ? "Active" : "Revoked"}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-0.5 flex items-center gap-3">
                      <span data-testid={`text-keyprefix-${key.id}`} className="font-mono">{key.keyPrefix}…</span>
                      <span>Created {formatDate(key.createdAt)}</span>
                      <span>Last used: {formatDate(key.lastUsedAt)}</span>
                    </div>
                  </div>
                  <Button
                    data-testid={`button-revoke-${key.id}`}
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive shrink-0"
                    onClick={() => setDeleteId(key.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* API Reference */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ExternalLink className="h-5 w-5" />
            External API Reference
          </CardTitle>
          <CardDescription>
            Use these endpoints from any other Replit app to read or control Atlas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[
            { method: "GET", path: "/api/v1/projects", desc: "List all projects and their current phase/status" },
            { method: "GET", path: "/api/v1/projects/:id", desc: "Get full details for a single project" },
            { method: "POST", path: "/api/v1/projects", desc: "Create and queue a new app project (body: name, description, category)" },
            { method: "GET", path: "/api/v1/metrics", desc: "Get revenue and install metrics for all apps" },
          ].map((ep) => (
            <div key={ep.path} className="flex items-start gap-3">
              <Badge
                variant="outline"
                className={`shrink-0 font-mono text-xs w-14 justify-center ${ep.method === "GET" ? "border-blue-500 text-blue-500" : "border-green-500 text-green-500"}`}
              >
                {ep.method}
              </Badge>
              <div className="min-w-0">
                <code
                  data-testid={`text-endpoint-${ep.path.replace(/\//g, "-")}`}
                  className="text-sm font-mono bg-muted px-1.5 py-0.5 rounded cursor-pointer hover:bg-muted/80"
                  onClick={() => copyToClipboard(`${baseUrl}${ep.path}`, "Endpoint copied")}
                >
                  {baseUrl}{ep.path}
                </code>
                <p className="text-sm text-muted-foreground mt-0.5">{ep.desc}</p>
              </div>
            </div>
          ))}

          <div className="mt-4 rounded-lg bg-muted p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Example — Node.js / fetch</p>
            <pre className="text-xs overflow-x-auto text-foreground whitespace-pre-wrap">{`const res = await fetch("${baseUrl}/api/v1/projects", {
  headers: { "x-api-key": "atlas_your_key_here" }
});
const projects = await res.json();`}</pre>
          </div>

          <div className="rounded-lg bg-muted p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Example — curl</p>
            <pre className="text-xs overflow-x-auto text-foreground whitespace-pre-wrap">{`curl ${baseUrl}/api/v1/projects \\
  -H "x-api-key: atlas_your_key_here"`}</pre>
          </div>
        </CardContent>
      </Card>

      {/* Create Key Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create API Key</DialogTitle>
            <DialogDescription>Give this key a name so you remember what app or script uses it.</DialogDescription>
          </DialogHeader>
          <Input
            data-testid="input-keyname"
            placeholder="e.g. My Replit Dashboard, Automation Script"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && newName.trim() && createMutation.mutate(newName.trim())}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button
              data-testid="button-confirm-create-key"
              onClick={() => createMutation.mutate(newName.trim())}
              disabled={!newName.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? "Creating…" : "Create Key"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Key Reveal Dialog */}
      {newKeyData && (
        <Dialog open onOpenChange={() => setNewKeyData(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>API Key Created</DialogTitle>
              <DialogDescription>
                Copy this key now — it will <strong>not</strong> be shown again.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg bg-muted p-3 flex items-center gap-2">
              <code
                data-testid="text-new-api-key"
                className="flex-1 text-sm font-mono break-all"
              >
                {revealedKey === newKeyData.id ? newKeyData.plainKey : newKeyData.plainKey.slice(0, 16) + "••••••••••••••••••••••••••••••••"}
              </code>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setRevealedKey(revealedKey === newKeyData.id ? null : newKeyData.id)}
              >
                {revealedKey === newKeyData.id ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              <Button
                data-testid="button-copy-api-key"
                variant="ghost"
                size="icon"
                onClick={() => copyToClipboard(newKeyData.plainKey, "Key copied to clipboard")}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <DialogFooter>
              <Button onClick={() => setNewKeyData(null)}>Done</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Revoke Confirm Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke API Key</AlertDialogTitle>
            <AlertDialogDescription>
              Any app using this key will lose access immediately. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-confirm-revoke"
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
            >
              Revoke Key
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
