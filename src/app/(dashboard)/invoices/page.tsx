"use client";

import { Receipt, Search, Loader2 } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/async-state";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import { downloadExport } from "@/lib/export-client";
import { formatCurrency, formatDate } from "@/lib/presentation";
import type { InvoiceRecord } from "@/types";
import { useToast } from "@/hooks/use-toast";

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const { toast } = useToast();
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    let isCancelled = false;

    async function loadInvoices() {
      setIsLoading(true);
      setError(null);
      try {
        const query = deferredSearch ? `?search=${encodeURIComponent(deferredSearch)}` : "";
        const data = await apiRequest<InvoiceRecord[]>(`/api/invoices${query}`);
        if (!isCancelled) {
          setInvoices(data);
        }
      } catch (loadError) {
        if (!isCancelled) {
          setError(getApiErrorMessage(loadError, "Failed to load invoice data"));
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadInvoices();

    return () => {
      isCancelled = true;
    };
  }, [deferredSearch]);

  async function handleExport() {
    setIsExporting(true);
    toast({ title: "Export Started", description: "Generating invoices report..." });
    try {
      await downloadExport("invoices");
      toast({ title: "Export Complete", description: "Your file has been downloaded." });
    } catch (exportError: any) {
      const is403 = exportError?.message?.includes("403") || exportError?.message?.toLowerCase().includes("access denied");
      const msg = is403 
        ? "Access Denied: You do not have permission to export invoices." 
        : getApiErrorMessage(exportError, "Failed to download invoice export");
      
      toast({ title: "Export Failed", description: msg, variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Financials & Invoices</h1>
          <p className="text-slate-500 mt-1">
            Track asset costs, GST, and payment statuses.
          </p>
        </div>
        <Button onClick={() => void handleExport()} disabled={isExporting}>
          {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Receipt className="mr-2 h-4 w-4" />}
          {isExporting ? "Exporting..." : "Export Report"}
        </Button>
      </div>

      <Card className="shadow-sm border-slate-200/60 rounded-xl overflow-hidden bg-white">
        <CardHeader className="py-4 bg-slate-50/50 border-b border-slate-100">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              placeholder="Search by invoice ref or asset..."
              className="pl-9 bg-white border-slate-200 focus-visible:ring-primary/20 shadow-sm transition-all"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? <LoadingState message="Loading invoice data..." /> : null}
          {!isLoading && error ? <ErrorState message={error} /> : null}
          {!isLoading && !error && invoices.length === 0 ? (
            <EmptyState title="No invoice data" description="Invoice records will appear here once imported or added." />
          ) : null}
          {!isLoading && !error && invoices.length > 0 ? (
            <Table>
              <TableHeader className="bg-slate-50/80">
                <TableRow className="hover:bg-transparent border-slate-100">
                  <TableHead className="text-slate-500 font-medium h-11 px-6">Asset</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Invoice Ref</TableHead>
                  <TableHead className="text-right text-slate-500 font-medium h-11">Basic Amt</TableHead>
                  <TableHead className="text-right text-slate-500 font-medium h-11">GST</TableHead>
                  <TableHead className="text-right text-slate-500 font-medium h-11">Total Bill</TableHead>
                  <TableHead className="text-right text-slate-500 font-medium h-11">Paid Amt</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11 pr-6">Payment Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.id} className="transition-colors hover:bg-slate-50/80 border-slate-100">
                    <TableCell className="font-medium text-slate-800 px-6">{invoice.asset?.lapNo ?? "-"}</TableCell>
                    <TableCell className="text-slate-700">{invoice.invoiceRef ?? "-"}</TableCell>
                    <TableCell className="text-right text-slate-600">{formatCurrency(invoice.basicAmount ?? null)}</TableCell>
                    <TableCell className="text-right text-slate-600">{formatCurrency(invoice.gstAmount ?? null)}</TableCell>
                    <TableCell className="text-right font-medium text-slate-800">{formatCurrency(invoice.billAmount ?? invoice.totalAmount ?? null)}</TableCell>
                    <TableCell className="text-right text-slate-600">{formatCurrency(invoice.paidAmount ?? null)}</TableCell>
                    <TableCell className="text-slate-600 pr-6">{formatDate(invoice.paymentDate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
