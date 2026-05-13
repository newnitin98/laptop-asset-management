"use client";

import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";

import { EmptyState, ErrorState, LoadingState } from "@/components/shared/async-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/presentation";
import type { AuditLogRecord } from "@/types";

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    let isCancelled = false;

    async function loadLogs() {
      setIsLoading(true);
      setError(null);

      try {
        const query = new URLSearchParams();
        query.set("limit", "100");
        if (deferredSearch) {
          query.set("search", deferredSearch);
        }

        const data = await apiRequest<AuditLogRecord[]>(`/api/audit-logs?${query.toString()}`);
        if (!isCancelled) {
          setLogs(data);
        }
      } catch (loadError) {
        if (!isCancelled) {
          setError(getApiErrorMessage(loadError, "Failed to load audit logs"));
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadLogs();

    return () => {
      isCancelled = true;
    };
  }, [deferredSearch]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Audit Log</h1>
          <p className="text-slate-500 mt-1">
            Immutable record of all system events and asset lifecycle changes.
          </p>
        </div>
      </div>

      <Card className="shadow-sm border-slate-200/60 rounded-xl overflow-hidden bg-white">
        <CardHeader className="py-4 bg-slate-50/50 border-b border-slate-100">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              placeholder="Search events, entities, or notes..."
              className="pl-9 bg-white border-slate-200 focus-visible:ring-primary/20 shadow-sm transition-all"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? <LoadingState message="Loading audit events..." /> : null}
          {!isLoading && error ? <ErrorState message={error} /> : null}
          {!isLoading && !error && logs.length === 0 ? (
            <EmptyState title="No audit events" description="Imports and workflow changes will appear here." />
          ) : null}
          {!isLoading && !error && logs.length > 0 ? (
            <Table>
              <TableHeader className="bg-slate-50/80">
                <TableRow className="hover:bg-transparent border-slate-100">
                  <TableHead className="text-slate-500 font-medium h-11 px-6">Timestamp</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Action</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Entity</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Actor</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11 pr-6">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id} className="transition-colors hover:bg-slate-50/80 border-slate-100">
                    <TableCell className="text-sm text-slate-500 px-6">
                      {formatDate(log.createdAt)}
                    </TableCell>
                    <TableCell className="font-medium text-slate-800">{log.action}</TableCell>
                    <TableCell className="text-slate-700">
                      {log.entityType} ({log.entityId.slice(0, 8)})
                    </TableCell>
                    <TableCell className="text-slate-700">{log.changedBy ?? "System"}</TableCell>
                    <TableCell className="text-sm text-slate-600 pr-6">{log.notes ?? "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
