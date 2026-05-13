"use client";

import { useEffect, useState, useTransition } from "react";
import { Ban } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/async-state";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import { formatCurrency, formatDate, getStatusBadgeClassName } from "@/lib/presentation";
import { scrapWorkflowSchema, sellWorkflowSchema } from "@/lib/validators/workflow";
import type { AssetRecord, DispositionRecord, VendorRecord } from "@/types";

type FormMode = "sale" | "scrap" | null;

export default function DispositionsPage() {
  const [records, setRecords] = useState<DispositionRecord[]>([]);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [vendors, setVendors] = useState<VendorRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<FormMode>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    assetId: "",
    vendorId: "",
    buyerName: "",
    effectiveDate: new Date().toISOString().slice(0, 10),
    amount: "",
    reason: "",
    notes: ""
  });
  const [isPending, startTransition] = useTransition();

  async function loadData() {
    setIsLoading(true);
    setError(null);
    try {
      const [recordData, assetData, vendorData] = await Promise.all([
        apiRequest<DispositionRecord[]>("/api/dispositions"),
        apiRequest<AssetRecord[]>("/api/assets"),
        apiRequest<VendorRecord[]>("/api/vendors")
      ]);

      setRecords(recordData);
      setAssets(assetData);
      setVendors(vendorData);
      setForm((current) => ({
        ...current,
        assetId: current.assetId || assetData[0]?.id || ""
      }));
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Failed to load disposition data"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  const saleCandidates = assets.filter((asset) =>
    ["AT_REPAIR", "READY_DISPATCH", "DECOMMISSIONED", "HOLD"].includes(asset.status)
  );
  const scrapCandidates = assets.filter((asset) => !["ACTIVE", "SOLD"].includes(asset.status));

  function resetForm(nextMode: FormMode) {
    setMode(nextMode);
    setSubmitError(null);
    setSuccessMessage(null);
    setForm({
      assetId: nextMode === "sale" ? saleCandidates[0]?.id ?? "" : scrapCandidates[0]?.id ?? "",
      vendorId: "",
      buyerName: "",
      effectiveDate: new Date().toISOString().slice(0, 10),
      amount: "",
      reason: "",
      notes: ""
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSuccessMessage(null);

    const payload =
      mode === "sale"
        ? sellWorkflowSchema.safeParse({
            vendorId: form.vendorId || undefined,
            buyerName: form.buyerName,
            effectiveDate: form.effectiveDate,
            amount: form.amount ? Number(form.amount) : undefined,
            notes: form.notes || undefined
          })
        : scrapWorkflowSchema.safeParse({
            vendorId: form.vendorId || undefined,
            effectiveDate: form.effectiveDate,
            reason: form.reason,
            notes: form.notes || undefined
          });

    if (!payload.success || !form.assetId || !mode) {
      setSubmitError(payload.success ? "Asset selection is required" : payload.error.issues[0]?.message ?? "Invalid form");
      return;
    }

    startTransition(async () => {
      try {
        await apiRequest(`/api/assets/${form.assetId}/${mode === "sale" ? "sell" : "scrap"}`, {
          method: "POST",
          body: JSON.stringify(payload.data)
        });
        setSuccessMessage(mode === "sale" ? "Sale recorded successfully." : "Scrap recorded successfully.");
        setMode(null);
        await loadData();
      } catch (submitFailure) {
        setSubmitError(getApiErrorMessage(submitFailure, "Failed to update asset disposition"));
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Dispositions</h1>
          <p className="text-slate-500 mt-1">
            Track laptops that are sold, scrapped, or decommissioned.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => resetForm("sale")}>
            Record Sale
          </Button>
          <Button variant="destructive" onClick={() => resetForm("scrap")}>
            <Ban className="mr-2 h-4 w-4" /> Scrap Asset
          </Button>
        </div>
      </div>

      {mode ? (
        <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white mb-6">
          <CardContent className="pt-6">
            <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
              <div className="space-y-2 md:col-span-2">
                <Label>Asset</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.assetId}
                  onChange={(event) => setForm((current) => ({ ...current, assetId: event.target.value }))}
                >
                  {(mode === "sale" ? saleCandidates : scrapCandidates).map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.lapNo} • {asset.status}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Vendor</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.vendorId}
                  onChange={(event) => setForm((current) => ({ ...current, vendorId: event.target.value }))}
                >
                  <option value="">Select vendor</option>
                  {vendors.map((vendor) => (
                    <option key={vendor.id} value={vendor.id}>
                      {vendor.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Date</Label>
                <Input type="date" value={form.effectiveDate} onChange={(event) => setForm((current) => ({ ...current, effectiveDate: event.target.value }))} />
              </div>
              {mode === "sale" ? (
                <>
                  <div className="space-y-2">
                    <Label>Buyer</Label>
                    <Input value={form.buyerName} onChange={(event) => setForm((current) => ({ ...current, buyerName: event.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Sale Amount</Label>
                    <Input type="number" value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} />
                  </div>
                </>
              ) : (
                <div className="space-y-2 md:col-span-2">
                  <Label>Reason</Label>
                  <Input value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} />
                </div>
              )}
              <div className="space-y-2 md:col-span-2">
                <Label>Notes</Label>
                <Textarea value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setMode(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving..." : mode === "sale" ? "Record Sale" : "Record Scrap"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {submitError ? <p className="text-sm text-red-600">{submitError}</p> : null}
      {successMessage ? <p className="text-sm text-emerald-600">{successMessage}</p> : null}

      <Card className="shadow-sm border-slate-200/60 rounded-xl overflow-hidden bg-white">
        <CardContent className="pt-6">
          {isLoading ? <LoadingState message="Loading dispositions..." /> : null}
          {!isLoading && error ? <ErrorState message={error} /> : null}
          {!isLoading && !error && records.length === 0 ? (
            <EmptyState title="No disposition records" description="Sale and scrap records will appear here." />
          ) : null}
          {!isLoading && !error && records.length > 0 ? (
            <Table>
              <TableHeader className="bg-slate-50/80">
                <TableRow className="hover:bg-transparent border-slate-100">
                  <TableHead className="text-slate-500 font-medium h-11 px-6">Type</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Asset</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Date</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Buyer / Reason</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Amount</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11 pr-6">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((record) => (
                  <TableRow key={record.id} className="transition-colors hover:bg-slate-50/80 border-slate-100">
                    <TableCell className="font-medium text-slate-800 px-6">{record.type}</TableCell>
                    <TableCell className="text-slate-700">{record.asset?.lapNo ?? "-"}</TableCell>
                    <TableCell className="text-slate-600">{formatDate(record.effectiveDate)}</TableCell>
                    <TableCell className="text-slate-600">{record.buyerName ?? record.reason ?? record.notes ?? "-"}</TableCell>
                    <TableCell className="text-slate-600">{formatCurrency(record.amount ?? null)}</TableCell>
                    <TableCell className="pr-6">
                      <Badge
                        variant="outline"
                        className={getStatusBadgeClassName(record.type === "SALE" ? "SOLD" : "DECOMMISSIONED")}
                      >
                        {record.type === "SALE" ? "SOLD" : "DECOMMISSIONED"}
                      </Badge>
                    </TableCell>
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
