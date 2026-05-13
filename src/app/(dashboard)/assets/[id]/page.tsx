import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { 
  Laptop, History, FileText, ArrowLeft, Edit, 
  User, MapPin, Building, Calendar, Cpu, 
  HardDrive, MemoryStick, PackageOpen, ArrowRightLeft, Wrench, CheckCircle2 
} from "lucide-react";
import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { getAssetById } from "@/lib/services/assets";
import { notFound } from "next/navigation";
import { AssetActions } from "./asset-actions";

export default async function AssetDetailPage({ params }: { params: { id: string } }) {
  const asset: any = await getAssetById(params.id);
  if (!asset) {
    notFound();
  }

  const activeAssignment: any = asset.assignments?.find((a: any) => a.isActive);

  return (
    <div className="flex flex-col gap-6 animate-in fade-in-50 duration-500 pb-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" asChild className="shrink-0">
            <Link href="/assets">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-3xl font-bold tracking-tight">{asset.lapNo}</h1>
              <StatusBadge status={asset.status as any} />
            </div>
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <span className="font-mono bg-muted/50 px-1.5 py-0.5 rounded text-xs">{asset.laptopId || "No SN"}</span>
              <span>•</span>
              <span>{asset.brand} {asset.model}</span>
            </p>
          </div>
        </div>
        <AssetActions asset={asset} />
      </div>

      <Tabs defaultValue="details" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-3 mb-6">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>
        
        <TabsContent value="details" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            
            {/* Current Assignment Card */}
            <Card className="shadow-sm border-slate-200/60 rounded-xl md:col-span-2 lg:col-span-1 bg-gradient-to-br from-white to-slate-50/50">
              <CardHeader className="pb-4 border-b border-slate-100">
                <CardTitle className="text-lg flex items-center gap-2 text-slate-800">
                  <User className="h-5 w-5 text-indigo-500" /> Current Assignment
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                {activeAssignment ? (
                  <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-sm">
                    <div>
                      <p className="text-muted-foreground flex items-center gap-1.5 mb-1"><User className="h-3.5 w-3.5"/> Employee</p>
                      <p className="font-medium text-base">{activeAssignment.employee?.name || "-"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground flex items-center gap-1.5 mb-1"><MapPin className="h-3.5 w-3.5"/> Location</p>
                      <p className="font-medium text-base">{activeAssignment.location?.city || "-"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground flex items-center gap-1.5 mb-1"><Building className="h-3.5 w-3.5"/> Client</p>
                      <p className="font-medium text-base">{activeAssignment.employee?.client?.name || "-"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground flex items-center gap-1.5 mb-1"><Calendar className="h-3.5 w-3.5"/> Issue Date</p>
                      <p className="font-medium text-base">{new Date(activeAssignment.issueDate).toLocaleDateString()}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">Asset is not currently assigned.</p>
                )}
              </CardContent>
            </Card>

            {/* Accessories Card */}
            <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white">
              <CardHeader className="pb-4 border-b border-slate-100">
                <CardTitle className="text-lg flex items-center gap-2 text-slate-800">
                  <PackageOpen className="h-5 w-5 text-slate-400" /> Assigned Accessories
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="flex flex-wrap gap-2">
                  {activeAssignment?.accessories ? (activeAssignment.accessories as string[]).map(a => (
                    <Badge key={a} variant="secondary" className="px-3 py-1 text-sm font-normal">{a}</Badge>
                  )) : <span className="text-muted-foreground">No accessories assigned</span>}
                </div>
                <Separator className="my-4" />
                <p className="text-xs text-muted-foreground">
                  Accessories are tracked per assignment and verified upon return.
                </p>
              </CardContent>
            </Card>

            {/* Hardware Specs */}
            <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white md:col-span-2">
              <CardHeader className="pb-4 border-b border-slate-100">
                <CardTitle className="text-lg flex items-center gap-2 text-slate-800">
                  <Laptop className="h-5 w-5 text-slate-400" /> Hardware Specifications
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-sm">
                  <div className="space-y-1.5">
                    <span className="text-muted-foreground block">Brand / Model</span>
                    <span className="font-medium block text-base">{asset.brand || "-"} {asset.model || "-"}</span>
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-muted-foreground flex items-center gap-1.5"><Cpu className="h-3.5 w-3.5"/> Processor</span>
                    <span className="font-medium block text-base">{asset.specifications?.cpu || "-"}</span>
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-muted-foreground flex items-center gap-1.5"><MemoryStick className="h-3.5 w-3.5"/> Memory</span>
                    <span className="font-medium block text-base">{asset.specifications?.ram || "-"}</span>
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-muted-foreground flex items-center gap-1.5"><HardDrive className="h-3.5 w-3.5"/> Storage</span>
                    <span className="font-medium block text-base">{asset.specifications?.hdd || "-"}</span>
                  </div>
                  <div className="space-y-1.5 md:col-start-1">
                    <span className="text-muted-foreground block">Purchase Year</span>
                    <span className="font-medium block">{asset.specifications?.purchaseYear || "-"}</span>
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-muted-foreground block">Warranty</span>
                    <span className="font-medium block">{asset.specifications?.warranty || "-"}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history">
          <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <CardTitle className="text-slate-800">Lifecycle History</CardTitle>
              <CardDescription>Complete audit trail of assignments, returns, and repairs.</CardDescription>
            </CardHeader>
            <CardContent className="px-6 py-8">
              
              {/* Vertical Timeline */}
              <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:ml-[8.5rem] md:before:translate-x-0 before:h-full before:w-px before:bg-slate-200">
                
                {/* Timeline Item 1 */}
                <div className="relative flex flex-col md:flex-row items-start gap-4 md:gap-8 group">
                  <div className="hidden md:block w-28 text-right text-sm text-slate-500 pt-2 font-medium">
                    Oct 15, 2023<br/><span className="text-xs font-normal text-slate-400">10:45 AM</span>
                  </div>
                  <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 border-[3px] border-white shadow-sm ring-1 ring-slate-200 transition-transform group-hover:scale-110">
                    <ArrowRightLeft className="h-4 w-4 text-indigo-600" />
                  </div>
                  <div className="flex-1 rounded-xl border border-slate-200/60 bg-white p-5 shadow-sm transition-shadow group-hover:shadow-md">
                    <div className="md:hidden text-xs text-slate-500 mb-3 font-medium">Oct 15, 2023 • 10:45 AM</div>
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-semibold text-base text-slate-800">Assigned to John Doe</h4>
                      <StatusBadge status="ACTIVE" className="scale-90 origin-top-right" />
                    </div>
                    <p className="text-sm text-slate-600">
                      Station: Pune • Client: Tessell
                    </p>
                    <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-slate-100 flex items-center gap-1">
                      <User className="h-3 w-3" /> Handled by: AMZ-soneji
                    </p>
                  </div>
                </div>

                {/* Timeline Item 2 */}
                <div className="relative flex flex-col md:flex-row items-start gap-4 md:gap-8 group">
                  <div className="hidden md:block w-28 text-right text-sm text-slate-500 pt-2 font-medium">
                    Oct 01, 2023<br/><span className="text-xs font-normal text-slate-400">02:15 PM</span>
                  </div>
                  <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 border-[3px] border-white shadow-sm ring-1 ring-slate-200 transition-transform group-hover:scale-110">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div className="flex-1 rounded-xl border border-slate-200/60 bg-white p-5 shadow-sm transition-shadow group-hover:shadow-md opacity-90">
                    <div className="md:hidden text-xs text-slate-500 mb-3 font-medium">Oct 01, 2023 • 02:15 PM</div>
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-semibold text-base text-slate-800">Repair Completed</h4>
                      <StatusBadge status="READY_DISPATCH" className="scale-90 origin-top-right" />
                    </div>
                    <p className="text-sm text-slate-600">
                      Received from ZEN Computers. Screen replaced and tested.
                    </p>
                  </div>
                </div>

                {/* Timeline Item 3 */}
                <div className="relative flex flex-col md:flex-row items-start gap-4 md:gap-8 group">
                  <div className="hidden md:block w-28 text-right text-sm text-slate-500 pt-2 font-medium">
                    Sep 10, 2023<br/><span className="text-xs font-normal text-slate-400">11:30 AM</span>
                  </div>
                  <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 border-[3px] border-white shadow-sm ring-1 ring-slate-200 transition-transform group-hover:scale-110">
                    <Wrench className="h-4 w-4 text-amber-600" />
                  </div>
                  <div className="flex-1 rounded-xl border border-slate-200/60 bg-white p-5 shadow-sm transition-shadow group-hover:shadow-md opacity-90">
                    <div className="md:hidden text-xs text-slate-500 mb-3 font-medium">Sep 10, 2023 • 11:30 AM</div>
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-semibold text-base text-slate-800">Sent to Repair</h4>
                      <StatusBadge status="AT_REPAIR" className="scale-90 origin-top-right" />
                    </div>
                    <p className="text-sm text-slate-600">
                      Dispatched to ZEN Computers. Issue: Screen flickering and dead pixels.
                    </p>
                  </div>
                </div>

                {/* Timeline Item 4 */}
                <div className="relative flex flex-col md:flex-row items-start gap-4 md:gap-8 group">
                  <div className="hidden md:block w-28 text-right text-sm text-slate-500 pt-2 font-medium">
                    Sep 08, 2023<br/><span className="text-xs font-normal text-slate-400">04:00 PM</span>
                  </div>
                  <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 border-[3px] border-white shadow-sm ring-1 ring-slate-200 transition-transform group-hover:scale-110">
                    <ArrowRightLeft className="h-4 w-4 text-slate-500" />
                  </div>
                  <div className="flex-1 rounded-xl border border-slate-200/60 bg-white p-5 shadow-sm transition-shadow group-hover:shadow-md opacity-90">
                    <div className="md:hidden text-xs text-slate-500 mb-3 font-medium">Sep 08, 2023 • 04:00 PM</div>
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-semibold text-base text-slate-800">Returned by Alice Smith</h4>
                      <StatusBadge status="REPAIR_PENDING" className="scale-90 origin-top-right" />
                    </div>
                    <p className="text-sm text-slate-600">
                      Condition: DAMAGED. All accessories returned.
                    </p>
                  </div>
                </div>
                
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white border-dashed">
            <CardContent className="py-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-50 border border-slate-100 mb-4 shadow-sm">
                <FileText className="h-8 w-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-medium mb-1 text-slate-800">No Documents</h3>
              <p className="text-slate-500 text-sm max-w-sm mx-auto mb-6">
                Invoices, handover receipts, and repair proofs will appear here. Document storage is part of Phase 2.
              </p>
              <Button variant="outline" className="bg-white" disabled>Upload Document</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
