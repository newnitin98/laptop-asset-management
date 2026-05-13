"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import { assetCreateSchema } from "@/lib/validators/asset";
import { deriveAssetCategory } from "@/lib/presentation";
import type { AssetRecord, AssetStatus, ClientRecord } from "@/types";

interface AssetFormProps {
  mode: "create" | "edit";
  asset?: AssetRecord;
  clients: ClientRecord[];
}

interface AssetFormState {
  lapNo: string;
  laptopId: string;
  clientId: string;
  brand: string;
  model: string;
  cpu: string;
  ram: string;
  hdd: string;
  purchaseYear: string;
  warranty: string;
  status: AssetStatus;
}

function getInitialState(asset?: AssetRecord): AssetFormState {
  return {
    lapNo: asset?.lapNo ?? "",
    laptopId: asset?.laptopId ?? "",
    clientId: asset?.client?.id ?? "",
    brand: asset?.brand ?? "",
    model: asset?.model ?? "",
    cpu: asset?.cpu ?? "",
    ram: asset?.ram ?? "",
    hdd: asset?.hdd ?? "",
    purchaseYear: asset?.purchaseYear ?? "",
    warranty: asset?.warranty ?? "",
    status: asset?.status ?? "READY_DISPATCH"
  };
}

export function AssetForm({ mode, asset, clients }: AssetFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<AssetFormState>(getInitialState(asset));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateField<K extends keyof AssetFormState>(field: K, value: AssetFormState[K]) {
    setForm((current) => ({
      ...current,
      [field]: value
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function validate() {
    const parsed = assetCreateSchema.safeParse({
      lapNo: form.lapNo,
      assetCategory: deriveAssetCategory(form.lapNo),
      laptopId: form.laptopId || undefined,
      clientId: form.clientId || undefined,
      brand: form.brand || undefined,
      model: form.model || undefined,
      cpu: form.cpu || undefined,
      ram: form.ram || undefined,
      hdd: form.hdd || undefined,
      purchaseYear: form.purchaseYear || undefined,
      warranty: form.warranty || undefined,
      status: form.status,
      accessories: [],
      sourceChain: []
    });

    if (parsed.success) {
      setErrors({});
      return parsed.data;
    }

    const nextErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const path = String(issue.path[0] ?? "form");
      nextErrors[path] = issue.message;
    }
    setErrors(nextErrors);
    return null;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    const payload = validate();
    if (!payload) {
      return;
    }

    startTransition(async () => {
      try {
        if (mode === "create") {
          await apiRequest<AssetRecord>("/api/assets", {
            method: "POST",
            body: JSON.stringify(payload)
          });
        } else if (asset) {
          await apiRequest<AssetRecord>(`/api/assets/${asset.id}`, {
            method: "PUT",
            body: JSON.stringify(payload)
          });
        }

        router.push("/assets");
        router.refresh();
      } catch (error) {
        setSubmitError(getApiErrorMessage(error, "Failed to save asset"));
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{mode === "create" ? "Hardware Specifications" : "Edit Asset"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="lap_no">Lap No (Category Prefix)</Label>
              <Input
                id="lap_no"
                value={form.lapNo}
                onChange={(event) => updateField("lapNo", event.target.value)}
                placeholder="L/1234"
              />
              {errors.lapNo ? <p className="text-sm text-red-600">{errors.lapNo}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="laptop_id">Serial Number (Laptop ID)</Label>
              <Input
                id="laptop_id"
                value={form.laptopId}
                onChange={(event) => updateField("laptopId", event.target.value)}
                placeholder="SN-XXXXXX"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="brand">Brand</Label>
              <Input id="brand" value={form.brand} onChange={(event) => updateField("brand", event.target.value)} placeholder="Dell / HP / Lenovo" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="model">Model</Label>
              <Input id="model" value={form.model} onChange={(event) => updateField("model", event.target.value)} placeholder="Latitude 5420" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cpu">CPU</Label>
              <Input id="cpu" value={form.cpu} onChange={(event) => updateField("cpu", event.target.value)} placeholder="i5 11th Gen" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ram">RAM</Label>
              <Input id="ram" value={form.ram} onChange={(event) => updateField("ram", event.target.value)} placeholder="16GB" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hdd">Storage</Label>
              <Input id="hdd" value={form.hdd} onChange={(event) => updateField("hdd", event.target.value)} placeholder="512GB SSD" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchase_year">Purchase Year</Label>
              <Input
                id="purchase_year"
                value={form.purchaseYear}
                onChange={(event) => updateField("purchaseYear", event.target.value)}
                placeholder="2022-23"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="warranty">Warranty</Label>
              <Input id="warranty" value={form.warranty} onChange={(event) => updateField("warranty", event.target.value)} placeholder="1 year" />
            </div>
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={form.clientId || "__none"} onValueChange={(value) => updateField("clientId", value === "__none" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select client" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No client</SelectItem>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(value) => updateField("status", value as AssetStatus)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="READY_DISPATCH">READY_DISPATCH</SelectItem>
                  <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                  <SelectItem value="PENDING_CLEARANCE">PENDING_CLEARANCE</SelectItem>
                  <SelectItem value="IN_TRANSIT">IN_TRANSIT</SelectItem>
                  <SelectItem value="AT_REPAIR">AT_REPAIR</SelectItem>
                  <SelectItem value="REPAIR_PENDING">REPAIR_PENDING</SelectItem>
                  <SelectItem value="HOLD">HOLD</SelectItem>
                  <SelectItem value="SOLD">SOLD</SelectItem>
                  <SelectItem value="LOST">LOST</SelectItem>
                  <SelectItem value="DECOMMISSIONED">DECOMMISSIONED</SelectItem>
                  <SelectItem value="CLIENT_ASSIGNED">CLIENT_ASSIGNED</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {submitError ? <p className="text-sm text-red-600">{submitError}</p> : null}

          <div className="flex justify-end gap-4 border-t pt-4">
            <Button type="button" variant="outline" asChild>
              <Link href="/assets">Cancel</Link>
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : mode === "create" ? "Save Asset" : "Update Asset"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
