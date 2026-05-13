import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type AssetStatus = 
  | "ACTIVE"
  | "READY_DISPATCH"
  | "PENDING_CLEARANCE"
  | "IN_TRANSIT"
  | "AT_REPAIR"
  | "REPAIR_PENDING"
  | "HOLD"
  | "SOLD"
  | "LOST"
  | "DECOMMISSIONED"
  | "CLIENT_ASSIGNED";

interface StatusBadgeProps {
  status: AssetStatus | string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  let colorClass = "";
  
  switch (status) {
    case "ACTIVE":
    case "CLIENT_ASSIGNED":
      colorClass = "bg-emerald-50 text-emerald-700 border-emerald-200/60";
      break;
    case "READY_DISPATCH":
    case "PENDING_CLEARANCE":
      colorClass = "bg-indigo-50 text-indigo-700 border-indigo-200/60";
      break;
    case "IN_TRANSIT":
      colorClass = "bg-blue-50 text-blue-700 border-blue-200/60";
      break;
    case "AT_REPAIR":
    case "REPAIR_PENDING":
      colorClass = "bg-amber-50 text-amber-700 border-amber-200/60";
      break;
    case "HOLD":
      colorClass = "bg-orange-50 text-orange-700 border-orange-200/60";
      break;
    case "SOLD":
      colorClass = "bg-purple-50 text-purple-700 border-purple-200/60";
      break;
    case "LOST":
    case "DECOMMISSIONED":
      colorClass = "bg-slate-100 text-slate-600 border-slate-200/60";
      break;
    default:
      colorClass = "bg-slate-50 text-slate-600 border-slate-200/60";
  }

  // Convert underscores to spaces for display
  const displayStatus = typeof status === 'string' ? status.replace(/_/g, ' ') : status;

  return (
    <Badge variant="outline" className={cn("font-medium px-2 py-0.5 shadow-[0_1px_2px_0_rgba(0,0,0,0.02)]", colorClass, className)}>
      {displayStatus}
    </Badge>
  );
}
