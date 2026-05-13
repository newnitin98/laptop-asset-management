import type { AssetStatus } from "@/types";

export function formatDate(value?: string | null) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
}

export function formatCurrency(value?: number | string | null) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  const numericValue = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(numericValue)) {
    return String(value);
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(numericValue);
}

export function deriveAssetCategory(lapNo: string) {
  if (lapNo.startsWith("L/")) return "STANDARD";
  if (lapNo.startsWith("O/")) return "OLD";
  if (lapNo.startsWith("I/")) return "INVENTORY";
  if (lapNo.startsWith("AD/")) return "ALTER_DOMAS";
  if (lapNo.startsWith("R/")) return "REFURB";
  return "STANDARD";
}

export function getStatusBadgeClassName(status: AssetStatus | string) {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-500/10 text-emerald-700 border-emerald-500/20";
    case "READY_DISPATCH":
      return "bg-blue-500/10 text-blue-700 border-blue-500/20";
    case "PENDING_CLEARANCE":
      return "bg-amber-500/10 text-amber-700 border-amber-500/20";
    case "AT_REPAIR":
    case "REPAIR_PENDING":
      return "bg-orange-500/10 text-orange-700 border-orange-500/20";
    case "SOLD":
      return "bg-violet-500/10 text-violet-700 border-violet-500/20";
    case "DECOMMISSIONED":
      return "bg-rose-500/10 text-rose-700 border-rose-500/20";
    default:
      return "bg-muted text-foreground border-border";
  }
}
