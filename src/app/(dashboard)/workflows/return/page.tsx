import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Laptop, Repeat, ClipboardCheck } from "lucide-react";
import { Separator } from "@/components/ui/separator";

export default function ReturnPage() {
  return (
    <div className="flex flex-col gap-6 max-w-3xl mx-auto pb-8 animate-in fade-in-50 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2 text-slate-900">
          Return Asset
        </h1>
        <p className="text-slate-500 mt-1">
          Receive an active laptop back into inventory.
        </p>
      </div>

      <Card className="shadow-sm border-amber-200/60 rounded-xl bg-white overflow-hidden">
        <CardHeader className="bg-amber-50/50 border-b border-amber-100">
          <CardTitle className="text-xl flex items-center gap-2 text-amber-900">
            <Laptop className="h-5 w-5 text-amber-600" /> Assigned Asset
          </CardTitle>
          <CardDescription className="text-amber-700/70">Select an ACTIVE asset to return.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4 items-end">
            <div className="space-y-2 flex-1">
              <Label>Search by Serial or Lap No</Label>
              <Input placeholder="e.g. SN-12345 or L/1045" />
            </div>
            <Button variant="secondary">Lookup</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white overflow-hidden">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-xl flex items-center gap-2 text-slate-800">
            <ClipboardCheck className="h-5 w-5 text-slate-500" /> Return Checklist
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Return Date</Label>
              <Input type="date" defaultValue="2026-05-07" />
            </div>
            <div className="space-y-2">
              <Label>Condition</Label>
              <Select defaultValue="good">
                <SelectTrigger>
                  <SelectValue placeholder="Select condition" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="good">Good (Normal wear)</SelectItem>
                  <SelectItem value="damaged">Damaged (Needs repair)</SelectItem>
                  <SelectItem value="missing">Missing / Lost</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <Label>Returned Accessories Verification</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm border p-4 rounded-md bg-muted/10">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="rounded border-input text-primary accent-primary h-4 w-4" defaultChecked />
                <span>Laptop Bag</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="rounded border-input text-primary accent-primary h-4 w-4" defaultChecked />
                <span>Power Adapter</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="rounded border-input text-primary accent-primary h-4 w-4" />
                <span className="text-destructive">Wireless Mouse (Missing)</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Return Notes (Required for Damage)</Label>
            <Textarea placeholder="Explain any damage or missing items..." className="resize-none" rows={3} />
          </div>

          <div className="flex justify-end pt-4 border-t gap-4">
            <Button variant="outline">Cancel</Button>
            <Button className="gap-2">
              <Repeat className="h-4 w-4" /> Process Return
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
