"use client";

import Link from "next/link";
import { Download, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";

import { EmptyState, ErrorState, LoadingState } from "@/components/shared/async-state";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import type { AssetRecord } from "@/types";

export default function AssetInventoryPage() {
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    let isCancelled = false;

    async function loadAssets() {
      setIsLoading(true);
      setError(null);

      try {
        const query = deferredSearch ? `?search=${encodeURIComponent(deferredSearch)}` : "";
        const data = await apiRequest<AssetRecord[]>(`/api/assets${query}`);
        if (!isCancelled) {
          setAssets(data);
        }
      } catch (loadError) {
        if (!isCancelled) {
          setError(getApiErrorMessage(loadError, "Failed to load assets"));
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadAssets();

    return () => {
      isCancelled = true;
    };
  }, [deferredSearch]);

  return (
    <div className="flex flex-col gap-6 animate-in fade-in-50 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Asset Inventory</h1>
          <p className="mt-1 text-slate-500">
            Manage your entire fleet of laptops and accessories.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="hidden sm:flex" disabled>
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
          <Button asChild>
            <Link href="/assets/new">
              <Plus className="mr-2 h-4 w-4" /> Add Asset
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <Card className="shadow-sm border-slate-200/60 rounded-xl overflow-hidden bg-white">
          <CardContent className="p-4 bg-slate-50/50 border-b border-slate-100">
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="relative w-full sm:max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  type="search"
                  placeholder="Search by serial, user, or lap no..."
                  className="bg-white border-slate-200 pl-9 focus-visible:ring-primary/20 shadow-sm transition-all"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <Button variant="outline" size="icon" title="Advanced Filters" className="bg-white" disabled>
                  <SlidersHorizontal className="h-4 w-4 text-slate-500" />
                </Button>
              </div>
            </div>
          </CardContent>

          <div className="overflow-x-auto">
            {isLoading ? <LoadingState message="Loading assets..." /> : null}
            {!isLoading && error ? <ErrorState message={error} /> : null}
            {!isLoading && !error && assets.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No assets found"
                  description={deferredSearch ? "Try a different search term." : "Imported assets will appear here."}
                />
              </div>
            ) : null}
            {!isLoading && !error && assets.length > 0 ? (
              <>
                <Table>
                  <TableHeader className="bg-slate-50/80">
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="w-[100px] text-slate-500 font-medium h-11">Lap No</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Serial No</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Model / CPU</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Status</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Assigned To</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Client</TableHead>
                      <TableHead className="text-right text-slate-500 font-medium h-11">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assets.map((asset) => (
                      <TableRow key={asset.id} className="transition-colors hover:bg-slate-50/80 border-slate-100 group">
                        <TableCell className="font-medium text-slate-800">{asset.lapNo}</TableCell>
                        <TableCell className="font-mono text-xs text-slate-500">
                          {asset.laptopId ?? "-"}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-slate-700">
                              {[asset.brand, asset.model].filter(Boolean).join(" ") || "-"}
                            </span>
                            <span className="text-xs text-slate-500">
                              {[asset.cpu, asset.ram].filter(Boolean).join(" • ") || "-"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={asset.status} />
                        </TableCell>
                        <TableCell className="text-slate-700">
                          {asset.assignments?.[0]?.employee?.name ?? asset.assignments?.[0]?.employee?.employeeId ?? "-"}
                        </TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {asset.client?.name ?? "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" asChild className="opacity-0 group-hover:opacity-100 transition-opacity hover:bg-slate-100 hover:text-slate-900">
                            <Link href={`/assets/${asset.id}`}>View</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 p-4 text-sm text-slate-500">
                  <div>Showing {assets.length} imported assets</div>
                </div>
              </>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
