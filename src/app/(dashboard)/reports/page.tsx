"use client";

import { Download, Building, Wrench, AlertTriangle, Database, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { downloadExport } from "@/lib/export-client";
import { useToast } from "@/hooks/use-toast";

export default function ReportsPage() {
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const { toast } = useToast();

  async function handleDownload(report: string) {
    setError(null);
    setDownloading(report);
    toast({ title: "Export Started", description: "Generating your report..." });

    try {
      await downloadExport(report);
      toast({ title: "Export Complete", description: "Your file has been downloaded." });
    } catch (downloadError) {
      const msg = downloadError instanceof Error ? downloadError.message : "Failed to download export";
      setError(msg);
      toast({ title: "Export Failed", description: msg, variant: "destructive" });
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="flex flex-col gap-6 animate-in fade-in-50 duration-500 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports & Exports</h1>
          <p className="text-muted-foreground mt-1">
            Generate analytical reports and download raw data exports.
          </p>
        </div>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-sm border-blue-200/50 dark:border-blue-900/30">
          <CardHeader className="pb-4">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                <Building className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <CardTitle className="text-lg">Client Fleet Summary</CardTitle>
                <CardDescription className="mt-1">
                  Export a breakdown of all assets currently assigned to specific clients.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => void handleDownload("assets")} disabled={!!downloading} className="w-full justify-between group hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-700 dark:hover:text-blue-300 hover:border-blue-200 dark:hover:border-blue-800">
              {downloading === "assets" ? "Generating..." : "Generate Report"}
              {downloading === "assets" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 text-muted-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />}
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-amber-200/50 dark:border-amber-900/30">
          <CardHeader className="pb-4">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
                <Wrench className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <CardTitle className="text-lg">Repair Costs Analysis</CardTitle>
                <CardDescription className="mt-1">
                  Historical data on repair jobs, costs, and common issues with ZEN.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => void handleDownload("repairs")} disabled={!!downloading} className="w-full justify-between group hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:text-amber-700 dark:hover:text-amber-300 hover:border-amber-200 dark:hover:border-amber-800">
              {downloading === "repairs" ? "Generating..." : "Generate Report"}
              {downloading === "repairs" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 text-muted-foreground group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors" />}
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-red-200/50 dark:border-red-900/30">
          <CardHeader className="pb-4">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <CardTitle className="text-lg">End of Life / Warranty Alerts</CardTitle>
                <CardDescription className="mt-1">
                  List of assets with expiring warranties or recommended for decommissioning.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => void handleDownload("dispositions")} disabled={!!downloading} className="w-full justify-between group hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-700 dark:hover:text-red-300 hover:border-red-200 dark:hover:border-red-800">
              {downloading === "dispositions" ? "Generating..." : "Generate Report"}
              {downloading === "dispositions" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 text-muted-foreground group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors" />}
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-primary/20 bg-gradient-to-br from-background to-primary/5">
          <CardHeader className="pb-4">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-primary/10 rounded-lg">
                <Database className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Full Inventory Export</CardTitle>
                <CardDescription className="mt-1">
                  Download the complete database in Excel format (matching the original structure).
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Button onClick={() => void handleDownload("assets")} disabled={!!downloading} className="w-full justify-between">
              {downloading === "assets" ? "Exporting Data..." : "Export All Data"} 
              {downloading === "assets" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
