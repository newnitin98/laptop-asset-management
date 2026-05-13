"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { 
  ArrowRightLeft, 
  CornerDownLeft, 
  RefreshCcw, 
  Wrench, 
  Ban, 
  AlertCircle, 
  DollarSign, 
  Trash2,
  ChevronDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface AssetActionsProps {
  asset: any;
}

export function AssetActions({ asset }: AssetActionsProps) {
  const router = useRouter();
  const { toast } = useToast();
  const status = asset.status;

  const [holdOpen, setHoldOpen] = useState(false);
  const [lostOpen, setLostOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Hold Form
  const [holdReason, setHoldReason] = useState("");

  // Lost Form
  const [lossDate, setLossDate] = useState("");
  const [remarks, setRemarks] = useState("");
  const [reportedBy, setReportedBy] = useState("");

  const canAssign = status === "READY_DISPATCH" || status === "PENDING_CLEARANCE";
  const canReturn = status === "ACTIVE" || status === "CLIENT_ASSIGNED";
  const canHandover = status === "ACTIVE";
  const canHold = status !== "HOLD" && status !== "LOST" && status !== "SOLD" && status !== "DECOMMISSIONED";
  const canLost = status !== "LOST" && status !== "SOLD" && status !== "DECOMMISSIONED";

  async function doAction(action: "hold" | "lost", payload: any) {
    setSubmitting(true);
    try {
      await apiRequest(`/api/assets/${asset.id}/${action}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast({ title: "Success", description: `Asset updated successfully.` });
      setHoldOpen(false);
      setLostOpen(false);
      router.refresh();
    } catch (err) {
      toast({
        title: "Action failed",
        description: getApiErrorMessage(err, "Action failed"),
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  }

  function renderActionButton(label: string, icon: any, enabled: boolean, reason: string, href: string) {
    const Icon = icon;
    const btn = (
      <Button variant="outline" className="w-full justify-start" disabled={!enabled} asChild={enabled}>
        {enabled ? (
          <Link href={href}>
            <Icon className="mr-2 h-4 w-4" /> {label}
          </Link>
        ) : (
          <div className="w-full flex items-center">
            <Icon className="mr-2 h-4 w-4" /> {label}
          </div>
        )}
      </Button>
    );

    if (enabled) return btn;

    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="w-full">{btn}</div>
          </TooltipTrigger>
          <TooltipContent>
            <p>{reason}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  function renderMenuAction(label: string, icon: any, enabled: boolean, reason: string, onClick: () => void) {
    const Icon = icon;
    if (enabled) {
      return (
        <DropdownMenuItem onClick={onClick} className="cursor-pointer">
          <Icon className="mr-2 h-4 w-4" /> {label}
        </DropdownMenuItem>
      );
    }

    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DropdownMenuItem disabled>
                <Icon className="mr-2 h-4 w-4" /> {label}
              </DropdownMenuItem>
            </div>
          </TooltipTrigger>
          <TooltipContent side="left">
            <p>{reason}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <div className="hidden sm:flex items-center gap-2">
          {renderActionButton("Assign", ArrowRightLeft, canAssign, "Must be READY_DISPATCH or PENDING_CLEARANCE", `/workflows/assign?assetId=${asset.id}`)}
          {renderActionButton("Return", CornerDownLeft, canReturn, "Must be ACTIVE or CLIENT_ASSIGNED", `/workflows/return?assetId=${asset.id}`)}
          {renderActionButton("Handover", RefreshCcw, canHandover, "Must be ACTIVE", `/workflows/handover?assetId=${asset.id}`)}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="default">
              More Actions <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="sm:hidden">
              <DropdownMenuLabel>Primary Actions</DropdownMenuLabel>
              {renderMenuAction("Assign", ArrowRightLeft, canAssign, "Must be READY_DISPATCH or PENDING_CLEARANCE", () => router.push(`/workflows/assign?assetId=${asset.id}`))}
              {renderMenuAction("Return", CornerDownLeft, canReturn, "Must be ACTIVE or CLIENT_ASSIGNED", () => router.push(`/workflows/return?assetId=${asset.id}`))}
              {renderMenuAction("Handover", RefreshCcw, canHandover, "Must be ACTIVE", () => router.push(`/workflows/handover?assetId=${asset.id}`))}
              <DropdownMenuSeparator />
            </div>

            <DropdownMenuLabel>Status Changes</DropdownMenuLabel>
            {renderMenuAction("Hold Asset", Ban, canHold, "Cannot hold an asset that is already lost/sold", () => setHoldOpen(true))}
            {renderMenuAction("Mark Lost", AlertCircle, canLost, "Cannot mark as lost if already sold/decommissioned", () => setLostOpen(true))}
            {/* The routes for repair/sell/scrap workflows exist in API but don't have dedicated UI pages specified in scope. 
                They would need forms similar to Assign/Return. We will leave them as links that could point to future pages. */}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={holdOpen} onOpenChange={setHoldOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hold Asset</DialogTitle>
            <DialogDescription>
              Place this asset on hold. This will prevent it from being assigned until the hold is released.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="holdReason">Reason for Hold</Label>
              <Textarea 
                id="holdReason" 
                value={holdReason} 
                onChange={(e) => setHoldReason(e.target.value)} 
                placeholder="E.g., Waiting for legal clearance" 
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHoldOpen(false)} disabled={submitting}>Cancel</Button>
            <Button onClick={() => doAction("hold", { reason: holdReason })} disabled={submitting || !holdReason.trim()}>
              Confirm Hold
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={lostOpen} onOpenChange={setLostOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Asset as Lost</DialogTitle>
            <DialogDescription>
              Record this asset as permanently lost. This action is difficult to reverse.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="lossDate">Date Lost</Label>
              <Input 
                id="lossDate" 
                type="date" 
                value={lossDate} 
                onChange={(e) => setLossDate(e.target.value)} 
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="reportedBy">Reported By</Label>
              <Input 
                id="reportedBy" 
                value={reportedBy} 
                onChange={(e) => setReportedBy(e.target.value)} 
                placeholder="Name of person reporting" 
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="remarks">Details / Incident Report</Label>
              <Textarea 
                id="remarks" 
                value={remarks} 
                onChange={(e) => setRemarks(e.target.value)} 
                placeholder="Provide details about how the asset was lost..." 
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLostOpen(false)} disabled={submitting}>Cancel</Button>
            <Button variant="destructive" onClick={() => doAction("lost", { lossDate, remarks, reportedBy })} disabled={submitting || !lossDate || !remarks || !reportedBy}>
              Confirm Lost
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
