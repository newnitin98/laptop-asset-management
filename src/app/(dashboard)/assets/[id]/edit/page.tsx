"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { AssetForm } from "@/components/forms/asset-form";
import { ErrorState, LoadingState } from "@/components/shared/async-state";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import type { AssetRecord, ClientRecord } from "@/types";

export default function EditAssetPage({ params }: { params: { id: string } }) {
  const [asset, setAsset] = useState<AssetRecord | null>(null);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadData() {
      try {
        const [assetData, clientData] = await Promise.all([
          apiRequest<AssetRecord>(`/api/assets/${params.id}`),
          apiRequest<ClientRecord[]>("/api/clients")
        ]);

        if (!isCancelled) {
          setAsset(assetData);
          setClients(clientData);
        }
      } catch (loadError) {
        if (!isCancelled) {
          setError(getApiErrorMessage(loadError, "Failed to load asset editor"));
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      isCancelled = true;
    };
  }, [params.id]);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href={`/assets/${params.id}`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Edit Asset</h1>
          <p className="text-muted-foreground">
            Update hardware and ownership details without changing the page layout.
          </p>
        </div>
      </div>

      {isLoading ? <LoadingState message="Loading asset editor..." /> : null}
      {!isLoading && error ? <ErrorState message={error} /> : null}
      {!isLoading && !error && asset ? <AssetForm mode="edit" asset={asset} clients={clients} /> : null}
    </div>
  );
}
