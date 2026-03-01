import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Project, ProjectMetrics } from "@shared/schema";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend
} from "recharts";
import { BarChart3, TrendingUp, DollarSign, Users } from "lucide-react";

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

const tooltipStyle = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--card-border))",
  borderRadius: "6px",
  fontSize: "12px",
};

export default function Analytics() {
  const { data: projects = [], isLoading: pLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: allMetrics = [], isLoading: mLoading } = useQuery<ProjectMetrics[]>({
    queryKey: ["/api/metrics"],
  });

  const isLoading = pLoading || mLoading;

  const projectsWithMetrics = projects.map((p) => {
    const m = allMetrics.find((m) => m.projectId === p.id);
    return { ...p, metrics: m };
  });

  const revenueByProject = projectsWithMetrics
    .filter((p) => p.metrics)
    .map((p) => ({ name: p.name.length > 12 ? p.name.slice(0, 12) + "…" : p.name, revenue: p.metrics!.revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const installsByProject = projectsWithMetrics
    .filter((p) => p.metrics)
    .map((p) => ({ name: p.name.length > 12 ? p.name.slice(0, 12) + "…" : p.name, installs: p.metrics!.installs }))
    .sort((a, b) => b.installs - a.installs)
    .slice(0, 8);

  const trackDistribution = [
    { name: "Experiment", value: projects.filter((p) => p.track === "experiment").length },
    { name: "Portfolio", value: projects.filter((p) => p.track === "portfolio").length },
  ].filter((d) => d.value > 0);

  const statusDistribution = [
    { name: "Active", value: projects.filter((p) => p.status === "active").length },
    { name: "Killed", value: projects.filter((p) => p.status === "killed").length },
    { name: "Promoted", value: projects.filter((p) => p.status === "promoted").length },
  ].filter((d) => d.value > 0);

  const conversionData = projectsWithMetrics
    .filter((p) => p.metrics && p.metrics.trialConversion > 0)
    .map((p) => ({
      name: p.name.length > 10 ? p.name.slice(0, 10) + "…" : p.name,
      conversion: p.metrics!.trialConversion,
      retention: p.metrics!.retentionDay1,
    }));

  const totalRevenue = allMetrics.reduce((s, m) => s + m.revenue, 0);
  const totalInstalls = allMetrics.reduce((s, m) => s + m.installs, 0);
  const avgConversion = allMetrics.length
    ? (allMetrics.reduce((s, m) => s + m.trialConversion, 0) / allMetrics.length).toFixed(1)
    : "0.0";
  const avgRetention = allMetrics.length
    ? (allMetrics.reduce((s, m) => s + m.retentionDay1, 0) / allMetrics.length).toFixed(0)
    : "0";

  return (
    <div className="p-4 sm:p-6 max-w-screen-xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-foreground">Analytics</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Portfolio performance across all projects</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)
        ) : (
          <>
            {[
              { label: "Total Revenue", value: `$${totalRevenue.toLocaleString()}`, icon: DollarSign, color: "text-green-600 dark:text-green-400" },
              { label: "Total Installs", value: totalInstalls.toLocaleString(), icon: Users, color: "text-blue-600 dark:text-blue-400" },
              { label: "Avg Conversion", value: `${avgConversion}%`, icon: TrendingUp, color: "text-purple-600 dark:text-purple-400" },
              { label: "Avg D1 Retention", value: `${avgRetention}%`, icon: BarChart3, color: "text-amber-600 dark:text-amber-400" },
            ].map((s) => (
              <Card key={s.label}>
                <CardContent className="p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <p className="text-[10px] sm:text-xs text-muted-foreground uppercase tracking-wide">{s.label}</p>
                      <p className={`text-lg sm:text-xl font-bold tabular-nums mt-0.5 ${s.color}`}>{s.value}</p>
                    </div>
                    <s.icon className={`h-4 w-4 flex-shrink-0 ${s.color}`} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold">Revenue by Project</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4 pt-0">
            {isLoading ? <Skeleton className="h-48" /> : revenueByProject.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-muted-foreground">No revenue data</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={revenueByProject} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`$${v}`, "Revenue"]} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="px-4 pt-4 pb-2">
            <CardTitle className="text-sm font-semibold">Installs by Project</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4 pt-0">
            {isLoading ? <Skeleton className="h-48" /> : installsByProject.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-muted-foreground">No install data</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={installsByProject} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [v.toLocaleString(), "Installs"]} />
                  <Bar dataKey="installs" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {conversionData.length > 0 && (
          <Card>
            <CardHeader className="px-4 pt-4 pb-2">
              <CardTitle className="text-sm font-semibold">Conversion & Retention</CardTitle>
            </CardHeader>
            <CardContent className="px-2 pb-4 pt-0">
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={conversionData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Line type="monotone" dataKey="conversion" name="Conversion %" stroke="hsl(var(--chart-3))" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="retention" name="D1 Retention %" stroke="hsl(var(--chart-4))" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {(trackDistribution.length > 0 || statusDistribution.length > 0) && (
          <Card>
            <CardHeader className="px-4 pt-4 pb-2">
              <CardTitle className="text-sm font-semibold">Project Distribution</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0">
              <div className="grid grid-cols-2 gap-4">
                {trackDistribution.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-2 text-center">By Track</p>
                    <ResponsiveContainer width="100%" height={120}>
                      <PieChart>
                        <Pie data={trackDistribution} dataKey="value" cx="50%" cy="50%" outerRadius={45} paddingAngle={2}>
                          {trackDistribution.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Legend wrapperStyle={{ fontSize: "10px" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
                {statusDistribution.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-2 text-center">By Status</p>
                    <ResponsiveContainer width="100%" height={120}>
                      <PieChart>
                        <Pie data={statusDistribution} dataKey="value" cx="50%" cy="50%" outerRadius={45} paddingAngle={2}>
                          {statusDistribution.map((_, i) => <Cell key={i} fill={COLORS[(i + 2) % COLORS.length]} />)}
                        </Pie>
                        <Legend wrapperStyle={{ fontSize: "10px" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
