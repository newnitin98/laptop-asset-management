"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ArrowRight, Laptop, CheckCircle2, ShieldCheck, Loader2 } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { Suspense } from "react";

function HandoverForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();

  const [assetId, setAssetId] = useState(searchParams.get("assetId") || "");
  const [asset, setAsset] = useState<any>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [loadingAsset, setLoadingAsset] = useState(false);

  // Return Form State
  const [returnDate, setReturnDate] = useState(new Date().toISOString().split("T")[0]);
  const [condition, setCondition] = useState("GOOD");
  const [returnNotes, setReturnNotes] = useState("");
  // Assign Form State
  const [employeeId, setEmployeeId] = useState("");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split("T")[0]);
  const [station, setStation] = useState("");
  const [fromSource, setFromSource] = useState("Handover Workflow");
  const [assignNotes, setAssignNotes] = useState("");

  useEffect(() => {
    if (assetId) {
      loadAsset(assetId);
    }
    loadEmployees();
  }, [assetId]);

  async function loadAsset(id: string) {
    setLoadingAsset(true);
    try {
      const data = await apiRequest(`/api/assets/${id}`);
      setAsset(data);
    } catch (err) {
      toast({ title: "Asset not found", description: getApiErrorMessage(err, "Asset not found"), variant: "destructive" });
      setAsset(null);
    } finally {
      setLoadingAsset(false);
    }
  }

  async function loadEmployees() {
    try {
      const data = await apiRequest<any[]>("/api/employees");
      setEmployees(data);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!asset || !assetId) return;

    setSubmitting(true);
    try {
      const payload = {
        returnDate,
        condition,
        notes: returnNotes,
        missingAccessories: [],
        employeeId,
        issueDate,
        station,
        fromSource,
        accessories: [],
      };

      await apiRequest(`/api/assets/${assetId}/handover`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      toast({
        title: "Handover Complete",
        description: `Asset successfully handed over.`,
      });
      router.push(`/assets/${assetId}`);
    } catch (err) {
      toast({
        title: "Handover Failed",
        description: getApiErrorMessage(err, "Handover failed"),
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 max-w-5xl mx-auto pb-8 animate-in fade-in-50 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2 text-slate-900">
          Handover Asset
        </h1>
        <p className="text-slate-500 mt-1">
          Simultaneously return a laptop from an employee and assign it to a new one.
        </p>
      </div>

      <Card className="border-indigo-200/60 shadow-sm rounded-xl bg-white">
        <CardHeader className="pb-4 bg-indigo-50/30 border-b border-indigo-100">
          <CardTitle className="text-lg flex items-center gap-2 text-indigo-900">
            <Laptop className="h-5 w-5 text-indigo-500" /> Select Asset for Handover
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!asset ? (
            <div className="flex gap-4 items-end">
              <div className="space-y-2 flex-1">
                <Label>Asset ID</Label>
                <Input 
                  placeholder="Paste UUID here..." 
                  value={assetId} 
                  onChange={(e) => setAssetId(e.target.value)} 
                />
              </div>
              <Button type="button" onClick={() => loadAsset(assetId)} disabled={!assetId || loadingAsset}>
                {loadingAsset ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lookup"}
              </Button>
            </div>
          ) : (
            <div className="p-4 rounded-md bg-muted/30 border border-muted flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-medium text-lg">{asset.brand} {asset.model} ({asset.lapNo})</p>
                <p className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
                  Status: <span className="font-medium text-foreground">{asset.status}</span>
                </p>
              </div>
              <div className="flex items-center gap-4">
                <Button variant="outline" size="sm" onClick={() => { setAsset(null); setAssetId(""); }} type="button">
                  Change Asset
                </Button>
                <div className="bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 shrink-0">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Selected
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {asset && (
        <div className="grid md:grid-cols-2 gap-6 relative">
          <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 h-10 w-10 bg-background border rounded-full items-center justify-center shadow-sm">
            <ArrowRight className="h-5 w-5 text-muted-foreground" />
          </div>

          <Card className="shadow-sm border-amber-200/60 rounded-xl bg-white overflow-hidden">
            <CardHeader className="bg-amber-50/50 border-b border-amber-100">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl text-amber-900">1. Return Details</CardTitle>
                <span className="bg-amber-100 text-amber-800 text-xs font-semibold px-2 py-1 rounded">FROM</span>
              </div>
              <CardDescription className="text-amber-700/70">Verify the condition of the returning asset.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Return Date</Label>
                <Input type="date" value={returnDate} onChange={e => setReturnDate(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>Condition</Label>
                <Select value={condition} onValueChange={setCondition}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select condition" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GOOD">Good (Normal wear)</SelectItem>
                    <SelectItem value="DAMAGED">Damaged (Needs repair)</SelectItem>
                    <SelectItem value="INCOMPLETE">Missing / Incomplete</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2 pt-2">
                <Label>Return Notes</Label>
                <Textarea value={returnNotes} onChange={e => setReturnNotes(e.target.value)} placeholder="Any visible damage? Reasons for return?" className="resize-none" rows={3} />
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-indigo-200/60 rounded-xl bg-white overflow-hidden">
            <CardHeader className="bg-indigo-50/50 border-b border-indigo-100">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl text-indigo-900">2. Assignment Details</CardTitle>
                <span className="bg-indigo-100 text-indigo-800 text-xs font-semibold px-2 py-1 rounded">TO</span>
              </div>
              <CardDescription className="text-indigo-700/70">Assign the asset to the new employee.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>New Employee (Assignee)</Label>
                <Select value={employeeId} onValueChange={setEmployeeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an employee..." />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map(emp => (
                      <SelectItem key={emp.id} value={emp.id}>{emp.name} {emp.client ? `(${emp.client.name})` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Issue Date</Label>
                <Input type="date" value={issueDate} onChange={e => setIssueDate(e.target.value)} required />
              </div>
              
              <div className="space-y-2">
                <Label>Station (Location)</Label>
                <Input value={station} onChange={e => setStation(e.target.value)} placeholder="e.g. Pune" required />
              </div>

              <div className="space-y-2 pt-2">
                <Label>Assignment Notes (Optional)</Label>
                <Textarea value={assignNotes} onChange={e => setAssignNotes(e.target.value)} placeholder="Any specific configuration notes?" className="resize-none" rows={3} />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {asset && (
        <div className="flex justify-end pt-4 border-t mt-4 gap-4">
          <Button variant="outline" type="button" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" disabled={submitting || !employeeId || !station}>
            {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ShieldCheck className="h-4 w-4 mr-2" />}
            Complete Handover
          </Button>
        </div>
      )}
    </form>
  );
}

export default function HandoverPage() {
  return (
    <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin h-8 w-8 text-primary" /></div>}>
      <HandoverForm />
    </Suspense>
  );
}
