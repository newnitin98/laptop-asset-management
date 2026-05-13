"use client";

import { Activity, ArrowRightLeft, CheckCircle2, Laptop, TrendingUp, Users, Wrench } from "lucide-react";
import { useEffect, useState } from "react";

import { EmptyState, ErrorState, LoadingState } from "@/components/shared/async-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/presentation";
import type { AuditLogRecord, DashboardSummaryRecord } from "@/types";

function getIconForAction(action: string) {
  if (action === "ASSIGN") {
    return <ArrowRightLeft className="h-4 w-4 text-primary" />;
  }

  if (action === "REPAIR" || action === "REPAIR_COMPLETE") {
    return <Wrench className="h-4 w-4 text-amber-500" />;
  }

  if (action === "IMPORT") {
    return <TrendingUp className="h-4 w-4 text-green-500" />;
  }

  return <CheckCircle2 className="h-4 w-4 text-green-500" />;
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummaryRecord | null>(null);
  const [activity, setActivity] = useState<AuditLogRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadDashboard() {
      setIsLoading(true);
      setError(null);

      try {
        const [summaryData, activityData] = await Promise.all([
          apiRequest<DashboardSummaryRecord>("/api/dashboard/summary"),
          apiRequest<AuditLogRecord[]>("/api/audit-logs?limit=6")
        ]);

        if (!isCancelled) {
          setSummary(summaryData);
          setActivity(activityData);
        }
      } catch (loadError) {
        if (!isCancelled) {
          setError(getApiErrorMessage(loadError, "Failed to load dashboard"));
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      isCancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-8 pb-8 animate-in fade-in-50 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="text-slate-500 mt-1">
          Overview of your IT asset fleet across all clients and locations.
        </p>
      </div>

      {isLoading ? <LoadingState message="Loading dashboard..." /> : null}
      {!isLoading && error ? <ErrorState message={error} /> : null}

      {!isLoading && !error && summary ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="bg-white shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 border-slate-200/60 rounded-xl overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0 bg-slate-50/50">
                <CardTitle className="text-sm font-medium text-slate-500">Total Assets</CardTitle>
                <div className="rounded-full bg-blue-50 p-2 border border-blue-100/50">
                  <Laptop className="h-4 w-4 text-blue-600" />
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="text-3xl font-bold text-slate-800">{summary.totalAssets}</div>
                <p className="mt-1 text-xs text-slate-500">Imported inventory in PostgreSQL</p>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 border-slate-200/60 rounded-xl overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0 bg-slate-50/50">
                <CardTitle className="text-sm font-medium text-slate-500">Active Assignments</CardTitle>
                <div className="rounded-full bg-emerald-50 p-2 border border-emerald-100/50">
                  <Users className="h-4 w-4 text-emerald-600" />
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="text-3xl font-bold text-slate-800">{summary.activeAssignments}</div>
                <p className="mt-1 text-xs text-slate-500">Employees currently holding devices</p>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 border-slate-200/60 rounded-xl overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0 bg-slate-50/50">
                <CardTitle className="text-sm font-medium text-slate-500">Ready for Dispatch</CardTitle>
                <div className="rounded-full bg-indigo-50 p-2 border border-indigo-100/50">
                  <ArrowRightLeft className="h-4 w-4 text-indigo-600" />
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="text-3xl font-bold text-slate-800">{summary.readyDispatch}</div>
                <p className="mt-1 text-xs text-slate-500">Available inventory</p>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 border-slate-200/60 rounded-xl overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0 bg-slate-50/50">
                <CardTitle className="text-sm font-medium text-slate-500">At Repair</CardTitle>
                <div className="rounded-full bg-amber-50 p-2 border border-amber-100/50">
                  <Wrench className="h-4 w-4 text-amber-600" />
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="text-3xl font-bold text-slate-800">{summary.atRepair}</div>
                <p className="mt-1 text-xs text-slate-500">Open repair inventory</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
            <Card className="col-span-4 shadow-sm border-slate-200/60 rounded-xl overflow-hidden bg-white">
              <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                <CardTitle className="text-lg text-slate-800">Fleet by Client</CardTitle>
                <CardDescription>Current distribution of imported assets.</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                {summary.fleetByClient.length === 0 ? (
                  <EmptyState title="No fleet data" description="Client totals will appear after assets are imported." />
                ) : (
                  <div className="space-y-3">
                    {summary.fleetByClient.slice(0, 8).map((client) => (
                      <div key={client.name} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/30 px-4 py-3 transition-colors hover:bg-slate-50">
                        <div className="flex items-center gap-3">
                          <Activity className="h-4 w-4 text-slate-400" />
                          <span className="font-medium text-slate-700">{client.name}</span>
                        </div>
                        <span className="rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
                          {client.count} assets
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="col-span-3 shadow-sm border-slate-200/60 rounded-xl overflow-hidden bg-white">
              <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                <CardTitle className="text-lg text-slate-800">Recent Activity</CardTitle>
                <CardDescription>Latest lifecycle and import events.</CardDescription>
              </CardHeader>
              <CardContent className="px-0 pt-0">
                <ScrollArea className="h-[350px] px-6 pt-6">
                  {activity.length === 0 ? (
                    <EmptyState title="No activity yet" description="Audit events will appear here after imports and workflows." />
                  ) : (
                    <div className="space-y-6 pb-4 relative before:absolute before:inset-0 before:ml-[1.125rem] before:-translate-x-px before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                      {activity.map((event) => (
                        <div key={event.id} className="relative flex items-start justify-between gap-4 group">
                          <div className="flex items-start gap-4">
                            <div className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm transition-transform group-hover:scale-110">
                              {getIconForAction(event.action)}
                            </div>
                            <div className="space-y-1.5 pt-1.5">
                              <p className="text-sm font-medium leading-none text-slate-800">{event.action}</p>
                              <p className="text-xs text-slate-500">
                                {event.entityType} • {event.notes ?? event.entityId}
                              </p>
                            </div>
                          </div>
                          <div className="whitespace-nowrap text-xs text-slate-400 pt-1.5 font-medium">
                            {formatDate(event.createdAt)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
