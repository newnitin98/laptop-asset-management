"use client";

import { getApiErrorMessage } from "@/lib/api-client";

function getFilenameFromDisposition(value: string | null) {
  if (!value) {
    return null;
  }

  const match = /filename="([^"]+)"/i.exec(value);
  return match?.[1] ?? null;
}

export async function downloadExport(report: string) {
  const response = await fetch(`/api/export?report=${encodeURIComponent(report)}`, {
    method: "GET",
    credentials: "include"
  });

  if (!response.ok) {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    throw new Error(getApiErrorMessage(payload, "Failed to download export"));
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download =
    getFilenameFromDisposition(response.headers.get("content-disposition")) ??
    `${report}-export.csv`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
