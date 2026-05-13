"use client";

import { useEffect, useState, useTransition } from "react";
import { Wrench } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/async-state";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import { formatCurrency, formatDate, getStatusBadgeClassName } from "@/lib/presentation";
import { repairUpdateWorkflowSchema, repairWorkflowSchema } from "@/lib/validators/workflow";
import type { AssetRecord, LocationRecord, RepairJobRecord, VendorRecord } from "@/types";

export default function RepairsPage() {
  const [repairs, setRepairs] = useState<RepairJobRecord[]>([]);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [vendors, setVendors] = useState<VendorRecord[]>([]);
  const [locations, setLocations] = useState<LocationRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingRepairId, setEditingRepairId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({
    assetId: "",
    vendorId: "",
    locationId: "",
    issueDesc: "",
    sentDate: new Date().toISOString().slice(0, 10),
    notes: ""
  });
  const [updateForm, setUpdateForm] = useState({
    status: "IN_PROGRESS",
    receivedDate: "",
    partsUsed: "",
    repairCost: "",
    notes: ""
  });
  const [isPending, startTransition] = useTransition();

  async function loadData() {
    setIsLoading(true);
    setError(null);
    try {
      const [repairData, assetData, vendorData, locationData] = await Promise.all([
        apiRequest<RepairJobRecord[]>("/api/repair-jobs"),
        apiRequest<AssetRecord[]>("/api/assets"),
        apiRequest<VendorRecord[]>("/api/vendors"),
        apiRequest<LocationRecord[]>("/api/locations")
      ]);

      setRepairs(repairData);
      setAssets(assetData);
      setVendors(vendorData);
      setLocations(locationData);
      const defaultAsset = assetData.find((asset) =>
        ["ACTIVE", "REPAIR_PENDING", "HOLD"].includes(asset.status)
      );
      setCreateForm((current) => ({
        ...current,
        assetId: current.assetId || defaultAsset?.id || ""
      }));
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Failed to load repair data"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  const openRepairs = repairs.filter((repair) => repair.status === "OPEN" || repair.status === "IN_PROGRESS");
  const completedRepairs = repairs.filter((repair) => repair.status === "COMPLETED" || repair.status === "CANNOT_REPAIR");
  const repairableAssets = assets.filter((asset) => ["ACTIVE", "REPAIR_PENDING", "HOLD"].includes(asset.status));
  const editingRepair = repairs.find((repair) => repair.id === editingRepairId) ?? null;

  function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSuccessMessage(null);
    const parsed = repairWorkflowSchema.safeParse({
      ...createForm,
      vendorId: createForm.vendorId || undefined,
      locationId: createForm.locationId || undefined,
      notes: createForm.notes || undefined
    });

    if (!parsed.success) {
      setSubmitError(parsed.error.issues[0]?.message ?? "Invalid repair form");
      return;
    }

    startTransition(async () => {
      try {
        await apiRequest(`/api/assets/${createForm.assetId}/repair`, {
          method: "POST",
          body: JSON.stringify(parsed.data)
        });
        setCreateOpen(false);
        setSuccessMessage("Repair job created.");
        await loadData();
      } catch (submitFailure) {
        setSubmitError(getApiErrorMessage(submitFailure, "Failed to create repair job"));
      }
    });
  }

  function handleUpdateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingRepairId) {
      return;
    }

    setSubmitError(null);
    setSuccessMessage(null);
    const parsed = repairUpdateWorkflowSchema.safeParse({
      ...updateForm,
      repairCost: updateForm.repairCost ? Number(updateForm.repairCost) : undefined,
      partsUsed: updateForm.partsUsed || undefined,
      receivedDate: updateForm.receivedDate || undefined,
      notes: updateForm.notes || undefined
    });

    if (!parsed.success) {
      setSubmitError(parsed.error.issues[0]?.message ?? "Invalid repair update");
      return;
    }

    startTransition(async () => {
      try {
        await apiRequest(`/api/repair-jobs/${editingRepairId}`, {
          method: "PATCH",
          body: JSON.stringify(parsed.data)
        });
        setEditingRepairId(null);
        setSuccessMessage("Repair job updated.");
        await loadData();
      } catch (submitFailure) {
        setSubmitError(getApiErrorMessage(submitFailure, "Failed to update repair job"));
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Repairs</h1>
          <p className="text-slate-500 mt-1">
            Manage laptops sent to ZEN Computers or other partners.
          </p>
        </div>
        <Button onClick={() => setCreateOpen((current) => !current)}>
          <Wrench className="mr-2 h-4 w-4" /> Send to Repair
        </Button>
      </div>

      {createOpen ? (
        <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white mb-6">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-lg text-slate-800">Create Repair Job</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={handleCreateSubmit}>
              <div className="space-y-2 md:col-span-2">
                <Label>Asset</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={createForm.assetId}
                  onChange={(event) => setCreateForm((current) => ({ ...current, assetId: event.target.value }))}
                >
                  <option value="">Select asset</option>
                  {repairableAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.lapNo} • {asset.status}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Repair Partner</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={createForm.vendorId}
                  onChange={(event) => setCreateForm((current) => ({ ...current, vendorId: event.target.value }))}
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
                <Label>Location</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={createForm.locationId}
                  onChange={(event) => setCreateForm((current) => ({ ...current, locationId: event.target.value }))}
                >
                  <option value="">Select location</option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.city}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Sent Date</Label>
                <Input type="date" value={createForm.sentDate} onChange={(event) => setCreateForm((current) => ({ ...current, sentDate: event.target.value }))} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Issue Description</Label>
                <Textarea value={createForm.issueDesc} onChange={(event) => setCreateForm((current) => ({ ...current, issueDesc: event.target.value }))} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Notes</Label>
                <Textarea value={createForm.notes} onChange={(event) => setCreateForm((current) => ({ ...current, notes: event.target.value }))} />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving..." : "Create Repair Job"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {editingRepair ? (
        <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white mb-6">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-lg text-slate-800">Update Repair Job</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={handleUpdateSubmit}>
              <div className="space-y-2">
                <Label>Status</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={updateForm.status}
                  onChange={(event) => setUpdateForm((current) => ({ ...current, status: event.target.value }))}
                >
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANNOT_REPAIR">CANNOT_REPAIR</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Received Date</Label>
                <Input type="date" value={updateForm.receivedDate} onChange={(event) => setUpdateForm((current) => ({ ...current, receivedDate: event.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Parts Used</Label>
                <Input value={updateForm.partsUsed} onChange={(event) => setUpdateForm((current) => ({ ...current, partsUsed: event.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Repair Cost</Label>
                <Input type="number" value={updateForm.repairCost} onChange={(event) => setUpdateForm((current) => ({ ...current, repairCost: event.target.value }))} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Notes</Label>
                <Textarea value={updateForm.notes} onChange={(event) => setUpdateForm((current) => ({ ...current, notes: event.target.value }))} />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditingRepairId(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Updating..." : "Update Repair Job"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {submitError ? <p className="text-sm text-red-600">{submitError}</p> : null}
      {successMessage ? <p className="text-sm text-emerald-600">{successMessage}</p> : null}

      <Card className="shadow-sm border-slate-200/60 rounded-xl overflow-hidden bg-white">
        <CardHeader className="pt-4 pb-2 bg-slate-50/50 border-b border-slate-100">
          <Tabs defaultValue="open" className="w-full">
            <div className="flex items-center justify-between">
              <TabsList>
                <TabsTrigger value="open">Open Repairs</TabsTrigger>
                <TabsTrigger value="completed">Completed</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="open" className="mt-4">
              {isLoading ? <LoadingState message="Loading repair jobs..." /> : null}
              {!isLoading && error ? <ErrorState message={error} /> : null}
              {!isLoading && !error && openRepairs.length === 0 ? (
                <EmptyState title="No open repairs" description="Open repair jobs will appear here." />
              ) : null}
              {!isLoading && !error && openRepairs.length > 0 ? (
                <Table>
                  <TableHeader className="bg-slate-50/80">
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="text-slate-500 font-medium h-11 px-6">Job ID</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Asset Lap No</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Sent Date</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Issue Description</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Partner</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Status</TableHead>
                      <TableHead className="text-right text-slate-500 font-medium h-11 pr-6">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {openRepairs.map((repair) => (
                      <TableRow key={repair.id} className="transition-colors hover:bg-slate-50/80 border-slate-100">
                        <TableCell className="font-medium text-slate-800 px-6">{repair.id.slice(0, 8)}</TableCell>
                        <TableCell className="text-slate-700">{repair.asset?.lapNo ?? "-"}</TableCell>
                        <TableCell className="text-slate-600">{formatDate(repair.sentDate)}</TableCell>
                        <TableCell className="text-slate-600 max-w-xs truncate" title={repair.issueDesc}>{repair.issueDesc}</TableCell>
                        <TableCell className="text-slate-700">{repair.vendor?.name ?? "-"}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={getStatusBadgeClassName(repair.asset?.status ?? "AT_REPAIR")}>
                            {repair.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingRepairId(repair.id);
                              setUpdateForm({
                                status: repair.status,
                                receivedDate: repair.receivedDate?.slice(0, 10) ?? "",
                                partsUsed: repair.partsUsed ?? "",
                                repairCost: repair.repairCost ? String(repair.repairCost) : "",
                                notes: repair.notes ?? ""
                              });
                            }}
                          >
                            Update
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : null}
            </TabsContent>

            <TabsContent value="completed" className="mt-4">
              {!isLoading && !error && completedRepairs.length === 0 ? (
                <EmptyState title="No completed repairs" description="Completed repair jobs will appear here." />
              ) : null}
              {!isLoading && !error && completedRepairs.length > 0 ? (
                <Table>
                  <TableHeader className="bg-slate-50/80">
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="text-slate-500 font-medium h-11 px-6">Job ID</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Asset</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Status</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11">Received Date</TableHead>
                      <TableHead className="text-slate-500 font-medium h-11 pr-6">Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {completedRepairs.map((repair) => (
                      <TableRow key={repair.id} className="transition-colors hover:bg-slate-50/80 border-slate-100">
                        <TableCell className="font-medium text-slate-800 px-6">{repair.id.slice(0, 8)}</TableCell>
                        <TableCell className="text-slate-700">{repair.asset?.lapNo ?? "-"}</TableCell>
                        <TableCell className="text-slate-700">{repair.status}</TableCell>
                        <TableCell className="text-slate-600">{formatDate(repair.receivedDate)}</TableCell>
                        <TableCell className="font-medium text-slate-800 pr-6">{formatCurrency(repair.repairCost ?? null)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : null}
            </TabsContent>
          </Tabs>
        </CardHeader>
      </Card>
    </div>
  );
}
