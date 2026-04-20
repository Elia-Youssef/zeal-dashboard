/**
 * Home — analytics dashboard. Fires ~9 parallel API calls to /analytics/*
 * on mount (and whenever the date range changes) to populate:
 *   - 2 summary cards (Total Visits, Unique Visitors with %-change vs
 *     previous period)
 *   - 2 area charts (daily Views, daily Visitors)
 *   - 3 vertical bar charts (Top Pages, Top Referrers, Top Countries)
 *   - 2 side-by-side charts (Browsers bar + Devices donut, OS bar)
 *   - 1 paginated raw-visits table (25/page)
 *
 * All charts use recharts. Color palette is defined once in `PALETTE` and
 * reused across all charts for consistency.
 *
 * Date-range inputs default to the last 30 days. Changing them refetches
 * everything. The paginated visits table has its own page state.
 */
import { useState, useEffect, useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowUpRight,
  ArrowDownRight,
  Eye,
  Users,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Fetch from "@/utils/fetch";

interface Summary {
  TotalVisits: number;
  UniqueVisitors: number;
  TotalVisitsPrev: number;
  UniqueVisitorsPrev: number;
}

interface TimePoint {
  Date: string;
  Count: number;
}

interface LabelCount {
  Label: string;
  Count: number;
}

interface Visit {
  Id: number;
  CreatedOn: string;
  Page: string;
  Referrer: string;
  Ip: string;
  Browser: string;
  BrowserVersion: string;
  Os: string;
  OsVersion: string;
  DeviceType: string;
  Country: string;
  UserAgent: string;
}

function formatDate(d: Date) {
  return d.toISOString().split("T")[0];
}

function pctChange(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

const viewsConfig: ChartConfig = {
  Count: { label: "Page Views", color: "var(--color-chart-1)" },
};

const visitorsConfig: ChartConfig = {
  Count: { label: "Unique Visitors", color: "var(--color-chart-2)" },
};

const barConfig: ChartConfig = {
  Count: { label: "Views", color: "var(--color-chart-1)" },
};

const DEVICE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

export const Home = () => {
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return formatDate(d);
  });
  const [to, setTo] = useState(() => formatDate(new Date()));

  const [summary, setSummary] = useState<Summary | null>(null);
  const [views, setViews] = useState<TimePoint[]>([]);
  const [visitors, setVisitors] = useState<TimePoint[]>([]);
  const [topPages, setTopPages] = useState<LabelCount[]>([]);
  const [topReferrers, setTopReferrers] = useState<LabelCount[]>([]);
  const [browsers, setBrowsers] = useState<LabelCount[]>([]);
  const [osList, setOsList] = useState<LabelCount[]>([]);
  const [devices, setDevices] = useState<LabelCount[]>([]);
  const [countries, setCountries] = useState<LabelCount[]>([]);

  const [visitsList, setVisitsList] = useState<Visit[]>([]);
  const [visitsTotal, setVisitsTotal] = useState(0);
  const [visitsPage, setVisitsPage] = useState(1);
  const pageSize = 25;

  const query = useMemo(() => ({ from, to }), [from, to]);

  useEffect(() => {
    fetchAll();
  }, [from, to]);

  useEffect(() => {
    fetchVisits();
  }, [visitsPage, from, to]);

  async function fetchAll() {
    const endpoints = [
      { path: "/analytics/summary", setter: (d: any) => setSummary(d) },
      { path: "/analytics/views", setter: (d: any) => setViews(d ?? []) },
      {
        path: "/analytics/visitors",
        setter: (d: any) => setVisitors(d ?? []),
      },
      {
        path: "/analytics/top-pages",
        setter: (d: any) => setTopPages(d ?? []),
      },
      {
        path: "/analytics/top-referrers",
        setter: (d: any) => setTopReferrers(d ?? []),
      },
      {
        path: "/analytics/browsers",
        setter: (d: any) => setBrowsers(d ?? []),
      },
      { path: "/analytics/os", setter: (d: any) => setOsList(d ?? []) },
      {
        path: "/analytics/devices",
        setter: (d: any) => setDevices(d ?? []),
      },
      {
        path: "/analytics/countries",
        setter: (d: any) => setCountries(d ?? []),
      },
    ];

    await Promise.all(
      endpoints.map(async ({ path, setter }) => {
        const { ok, res } = await Fetch("GET", path, {}, query);
        if (ok && res.Success) setter(res.Data);
      })
    );
  }

  async function fetchVisits() {
    const { ok, res } = await Fetch("GET", "/analytics/visits", {}, {
      ...query,
      page: String(visitsPage),
      pageSize: String(pageSize),
    });
    if (ok && res.Success) {
      setVisitsList(res.Data.Visits ?? []);
      setVisitsTotal(res.Data.Total ?? 0);
    }
  }

  const visitsPct = summary ? pctChange(summary.TotalVisits, summary.TotalVisitsPrev) : 0;
  const visitorsPct = summary ? pctChange(summary.UniqueVisitors, summary.UniqueVisitorsPrev) : 0;
  const totalPages = Math.ceil(visitsTotal / pageSize);

  const devicesConfig: ChartConfig = useMemo(() => {
    const cfg: ChartConfig = {};
    devices.forEach((d, i) => {
      cfg[d.Label] = {
        label: d.Label,
        color: DEVICE_COLORS[i % DEVICE_COLORS.length],
      };
    });
    return cfg;
  }, [devices]);

  const devicesPieData = useMemo(
    () => devices.map((d, i) => ({ ...d, fill: DEVICE_COLORS[i % DEVICE_COLORS.length] })),
    [devices]
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header + date filters */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Website traffic and visitor insights.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-36"
          />
          <span className="text-muted-foreground text-sm">to</span>
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-36"
          />
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <SummaryCard
          title="Total Visits"
          value={summary?.TotalVisits ?? 0}
          pct={visitsPct}
          icon={<Eye className="h-4 w-4 text-muted-foreground" />}
        />
        <SummaryCard
          title="Unique Visitors"
          value={summary?.UniqueVisitors ?? 0}
          pct={visitorsPct}
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
        />
      </div>

      {/* Line charts: views + visitors */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Page Views</CardTitle>
            <CardDescription>Daily page views over time</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={viewsConfig} className="h-64 w-full">
              <AreaChart data={views} accessibilityLayer>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="Date"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => v.slice(5)}
                  tickMargin={8}
                />
                <YAxis tickLine={false} axisLine={false} width={40} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area
                  type="monotone"
                  dataKey="Count"
                  stroke="var(--color-Count)"
                  fill="var(--color-Count)"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Unique Visitors</CardTitle>
            <CardDescription>Daily unique visitors over time</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={visitorsConfig} className="h-64 w-full">
              <AreaChart data={visitors} accessibilityLayer>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="Date"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => v.slice(5)}
                  tickMargin={8}
                />
                <YAxis tickLine={false} axisLine={false} width={40} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area
                  type="monotone"
                  dataKey="Count"
                  stroke="var(--color-Count)"
                  fill="var(--color-Count)"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top pages + referrers */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Pages</CardTitle>
            <CardDescription>Most visited pages</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={barConfig} className="h-64 w-full">
              <BarChart
                data={topPages}
                layout="vertical"
                accessibilityLayer
              >
                <CartesianGrid horizontal={false} />
                <YAxis
                  dataKey="Label"
                  type="category"
                  tickLine={false}
                  axisLine={false}
                  width={120}
                  tickFormatter={(v) =>
                    v.length > 18 ? v.slice(0, 18) + "..." : v
                  }
                />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="Count"
                  fill="var(--color-Count)"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Referrers</CardTitle>
            <CardDescription>Where visitors come from</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={barConfig} className="h-64 w-full">
              <BarChart
                data={topReferrers}
                layout="vertical"
                accessibilityLayer
              >
                <CartesianGrid horizontal={false} />
                <YAxis
                  dataKey="Label"
                  type="category"
                  tickLine={false}
                  axisLine={false}
                  width={140}
                  tickFormatter={(v) => {
                    try {
                      return new URL(v).hostname;
                    } catch {
                      return v.length > 20 ? v.slice(0, 20) + "..." : v;
                    }
                  }}
                />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="Count"
                  fill="var(--color-Count)"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Devices pie + Browsers bar */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Devices</CardTitle>
            <CardDescription>Visitor device types</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={devicesConfig} className="h-64 w-full">
              <PieChart accessibilityLayer>
                <ChartTooltip content={<ChartTooltipContent nameKey="Label" />} />
                <Pie
                  data={devicesPieData}
                  dataKey="Count"
                  nameKey="Label"
                  innerRadius={50}
                  strokeWidth={2}
                />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Browsers</CardTitle>
            <CardDescription>Browser usage distribution</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={barConfig} className="h-64 w-full">
              <BarChart data={browsers} accessibilityLayer>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="Label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis tickLine={false} axisLine={false} width={40} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="Count"
                  fill="var(--color-Count)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* OS + Countries */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Operating Systems</CardTitle>
            <CardDescription>Visitor OS distribution</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={barConfig} className="h-64 w-full">
              <BarChart data={osList} accessibilityLayer>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="Label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis tickLine={false} axisLine={false} width={40} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="Count"
                  fill="var(--color-Count)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Countries</CardTitle>
            <CardDescription>Visitor locations</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={barConfig} className="h-64 w-full">
              <BarChart data={countries} accessibilityLayer>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="Label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis tickLine={false} axisLine={false} width={40} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="Count"
                  fill="var(--color-Count)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recent visits table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Visits</CardTitle>
          <CardDescription>
            Raw visit logs — page {visitsPage} of {totalPages || 1} ({visitsTotal} total)
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Page</TableHead>
                  <TableHead>Referrer</TableHead>
                  <TableHead>Browser</TableHead>
                  <TableHead>OS</TableHead>
                  <TableHead>Device</TableHead>
                  <TableHead>Country</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visitsList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No visits found.
                    </TableCell>
                  </TableRow>
                ) : (
                  visitsList.map((v) => (
                    <TableRow key={v.Id}>
                      <TableCell className="whitespace-nowrap">{v.CreatedOn}</TableCell>
                      <TableCell className="max-w-48 truncate">{v.Page}</TableCell>
                      <TableCell className="max-w-40 truncate">
                        {v.Referrer ? (() => {
                          try { return new URL(v.Referrer).hostname; }
                          catch { return v.Referrer; }
                        })() : "—"}
                      </TableCell>
                      <TableCell>{v.Browser}</TableCell>
                      <TableCell>{v.Os}</TableCell>
                      <TableCell>{v.DeviceType}</TableCell>
                      <TableCell>{v.Country || "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 p-4 border-t">
            <Button
              variant="outline"
              size="sm"
              disabled={visitsPage <= 1}
              onClick={() => setVisitsPage((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground">
              {visitsPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={visitsPage >= totalPages}
              onClick={() => setVisitsPage((p) => p + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
};

function SummaryCard({
  title,
  value,
  pct,
  icon,
}: {
  title: string;
  value: number;
  pct: number;
  icon: React.ReactNode;
}) {
  const positive = pct >= 0;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value.toLocaleString()}</div>
        <div className="flex items-center gap-1 mt-1 text-xs">
          {positive ? (
            <ArrowUpRight className="h-3 w-3 text-green-600" />
          ) : (
            <ArrowDownRight className="h-3 w-3 text-red-600" />
          )}
          <span className={positive ? "text-green-600" : "text-red-600"}>
            {positive ? "+" : ""}
            {pct}%
          </span>
          <span className="text-muted-foreground">vs previous period</span>
        </div>
      </CardContent>
    </Card>
  );
}
