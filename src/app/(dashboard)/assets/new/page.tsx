"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { AssetForm } from "@/components/forms/asset-form";
import { ErrorState, LoadingState } from "@/components/shared/async-state";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import type { ClientRecord } from "@/types";

export default function AssetFormPage() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadClients() {
      try {
        const data = await apiRequest<ClientRecord[]>("/api/clients");
        if (!isCancelled) {
          setClients(data);
        }
      } catch (loadError) {
        if (!isCancelled) {
          setError(getApiErrorMessage(loadError, "Failed to load clients"));
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadClients();

    return () => {
      isCancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href="/assets">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Add New Asset</h1>
          <p className="text-muted-foreground">
            Enter hardware details to register a new laptop.
          </p>
        </div>
      </div>

      {isLoading ? <LoadingState message="Loading asset form..." /> : null}
      {!isLoading && error ? <ErrorState message={error} /> : null}
      {!isLoading && !error ? <AssetForm mode="create" clients={clients} /> : null}
    </div>
  );
}
