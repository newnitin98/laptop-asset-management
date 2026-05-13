"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, FileSpreadsheet, UploadCloud } from "lucide-react";

import { EmptyState, ErrorState, LoadingState } from "@/components/shared/async-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/presentation";
import type { ImportParseSummary, ImportRunRecord } from "@/types";

interface ImportCommitSummary {
  importRunId: string;
  rowsParsed: number;
  rowsInserted: number;
  rowsUpdated: number;
  rowsSkipped: number;
  warnings: unknown[];
  errors: unknown[];
}

export default function ImportPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportParseSummary | null>(null);
  const [recentRuns, setRecentRuns] = useState<ImportRunRecord[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitSuccess, setCommitSuccess] = useState<string | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);

  async function loadRecentImports() {
    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      const runs = await apiRequest<ImportRunRecord[]>("/api/import");
      setRecentRuns(runs);
    } catch (loadError) {
      setHistoryError(getApiErrorMessage(loadError, "Failed to load recent imports"));
    } finally {
      setIsHistoryLoading(false);
    }
  }

  useEffect(() => {
    void loadRecentImports();
  }, []);

  async function handlePreview(file: File) {
    const formData = new FormData();
    formData.append("file", file);

    setIsPreviewing(true);
    setPreviewError(null);
    setCommitError(null);
    setCommitSuccess(null);

    try {
      const summary = await apiRequest<ImportParseSummary>("/api/import/preview", {
        method: "POST",
        body: formData
      });
      setSelectedFile(file);
      setPreview(summary);
    } catch (error) {
      setPreviewError(getApiErrorMessage(error, "Failed to preview import file"));
      setPreview(null);
      setSelectedFile(null);
    } finally {
      setIsPreviewing(false);
    }
  }

  async function handleCommit() {
    if (!selectedFile) {
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);

    setIsCommitting(true);
    setCommitError(null);
    setCommitSuccess(null);

    try {
      const summary = await apiRequest<ImportCommitSummary>("/api/import/commit", {
        method: "POST",
        body: formData
      });
      setCommitSuccess(
        `Import committed. Inserted ${summary.rowsInserted}, updated ${summary.rowsUpdated}, skipped ${summary.rowsSkipped}.`
      );
      await loadRecentImports();
    } catch (error) {
      setCommitError(getApiErrorMessage(error, "Failed to commit import file"));
    } finally {
      setIsCommitting(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Data Import</h1>
        <p className="text-slate-500 mt-1">
          Import or sync your asset and employee data from the master Excel sheet.
        </p>
      </div>

      <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white overflow-hidden">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-xl text-slate-800">Upload Excel File</CardTitle>
          <CardDescription className="text-slate-500">
            Must contain the expected sheet names (MASTER, ZEN, OLD LAPTOP, SALE, OS, and client sheets).
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="mb-4 flex justify-end">
            <Button asChild variant="outline" type="button">
              <a href="/api/import/template">Download Import Template</a>
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void handlePreview(file);
              }
            }}
          />
          <button
            type="button"
            className="flex w-full cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/30 p-12 text-center transition-all hover:bg-indigo-50 hover:border-indigo-300 group"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="rounded-full bg-white shadow-sm ring-1 ring-indigo-100 p-4 transition-transform group-hover:scale-110">
              <UploadCloud className="h-8 w-8 text-indigo-500" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-indigo-900">Click to upload and preview</p>
              <p className="text-xs text-indigo-600/70">.xlsx or .xls files up to 25MB</p>
            </div>
            <Button variant="secondary" className="mt-2" type="button">
              Select File
            </Button>
          </button>

          <div className="mt-6 flex items-start gap-3 rounded-md bg-blue-50/50 p-4 text-sm text-blue-800">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <div className="space-y-1">
              <p className="font-medium">Before importing:</p>
              <ul className="list-disc space-y-1 pl-4 text-blue-700">
                <li>Preview the workbook before commit.</li>
                <li>Serial numbers are used first for dedup; lap no is the fallback.</li>
                <li>Rows flagged for manual review will still be shown before commit.</li>
              </ul>
            </div>
          </div>

          {isPreviewing ? <LoadingState message="Previewing workbook..." /> : null}
          {previewError ? <ErrorState message={previewError} /> : null}
          {preview ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-md border border-slate-200 p-4 bg-slate-50/50">
                <p className="font-medium text-slate-800">{preview.filename}</p>
                <p className="text-sm text-slate-500">
                  Found {preview.validation.totalRowsFound} rows • Valid {preview.validation.validRows} • Skipped {preview.rowsSkipped}
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-md border border-slate-200 p-4 bg-slate-50/50">
                  <p className="font-medium text-slate-800">Duplicates</p>
                  <p className="text-sm text-slate-500">
                    Serials {preview.validation.duplicateSerialNumbers} • Laptop Nos {preview.validation.duplicateLapNumbers}
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 p-4 bg-slate-50/50">
                  <p className="font-medium text-slate-800">Missing Fields</p>
                  <p className="text-sm text-slate-500">
                    Employee ID {preview.validation.missingEmployeeId} • Serial {preview.validation.missingSerialNumber}
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 p-4 bg-slate-50/50">
                  <p className="font-medium text-slate-800">Manual Review</p>
                  <p className="text-sm text-slate-500">
                    {preview.validation.rowsRequiringManualReview} rows • Unknown statuses {preview.validation.unknownStatus}
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-slate-200 p-4 bg-slate-50/50">
                <p className="font-medium text-slate-800">Sheet Routing</p>
                <div className="mt-3 space-y-2 text-sm">
                  {preview.sheetSummaries.map((sheet) => (
                    <div
                      key={sheet.sheetName}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/60 pb-2 last:border-b-0 last:pb-0"
                    >
                      <div>
                        <p className="font-medium text-slate-800">{sheet.sheetName}</p>
                        <p className="text-slate-500">
                          {sheet.sheetKind} • detected {sheet.rowsDetected} • parsed {sheet.rowsParsed}
                        </p>
                      </div>
                      <p className="text-slate-500">
                        skipped {sheet.rowsSkipped} • review {sheet.manualReviewRows}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <Table>
                  <TableHeader className="bg-slate-50 border-b border-slate-200">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-slate-600 font-medium">Sheet</TableHead>
                      <TableHead className="text-slate-600 font-medium">Lap No</TableHead>
                      <TableHead className="text-slate-600 font-medium">Serial</TableHead>
                      <TableHead className="text-slate-600 font-medium">Status</TableHead>
                      <TableHead className="text-slate-600 font-medium">Employee</TableHead>
                      <TableHead className="text-slate-600 font-medium">Review</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.rows.slice(0, 8).map((row) => (
                      <TableRow key={`${row.sourceSheet}-${row.rowNumber}`} className="hover:bg-slate-50/50 border-slate-100">
                        <TableCell className="text-slate-700">{row.sourceSheet}</TableCell>
                        <TableCell className="font-medium text-slate-800">{row.lapNo ?? "-"}</TableCell>
                        <TableCell className="text-slate-500 font-mono text-xs">{row.laptopId ?? "-"}</TableCell>
                        <TableCell className="text-slate-700">{row.status}</TableCell>
                        <TableCell className="text-slate-700">{row.employeeName ?? row.employeeId ?? "-"}</TableCell>
                        <TableCell className="text-slate-500">
                          {row.requiresManualReview ? row.manualReviewReasons.join(", ") : "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-md border border-amber-200 bg-amber-50/50 p-4">
                  <p className="font-medium text-amber-900">Warnings</p>
                  <p className="text-sm text-amber-700">{preview.warnings.length} warning(s)</p>
                </div>
                <div className="rounded-md border border-red-200 bg-red-50/50 p-4">
                  <p className="font-medium text-red-900">Errors</p>
                  <p className="text-sm text-red-700">{preview.errors.length} error(s)</p>
                </div>
              </div>

              {preview.validation.unmappedColumns.length > 0 ? (
                <div className="rounded-md border border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900">
                  <p className="font-medium">Unmapped columns</p>
                  <p>{preview.validation.unmappedColumns.join(", ")}</p>
                </div>
              ) : null}

              {commitError ? <p className="text-sm text-red-600">{commitError}</p> : null}
              {commitSuccess ? <p className="text-sm text-emerald-600">{commitSuccess}</p> : null}

              <div className="flex justify-end">
                <Button onClick={() => void handleCommit()} disabled={isCommitting}>
                  {isCommitting ? "Committing..." : "Commit Import"}
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="mt-4 space-y-4">
        <h3 className="text-xl font-bold tracking-tight text-slate-900">Recent Imports</h3>
        <Card className="shadow-sm border-slate-200/60 rounded-xl bg-white">
          <CardContent className="pt-6">
            {isHistoryLoading ? <LoadingState message="Loading recent imports..." /> : null}
            {!isHistoryLoading && historyError ? <ErrorState message={historyError} /> : null}
            {!isHistoryLoading && !historyError && recentRuns.length === 0 ? (
              <EmptyState title="No import history" description="Completed previews and commits will appear here." />
            ) : null}
            {!isHistoryLoading && !historyError && recentRuns.length > 0 ? (
              <div className="space-y-3">
                {recentRuns.map((run) => (
                    <div key={run.id} className="flex items-center justify-between border-b border-slate-100 pb-4 pt-4 first:pt-0 last:border-b-0 last:pb-0 group">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 transition-transform group-hover:scale-110">
                          <FileSpreadsheet className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{run.filename ?? "Unnamed import"}</p>
                          <p className="text-xs text-slate-500">
                            {formatDate(run.createdAt)} • {run.rowsParsed} rows parsed
                          </p>
                        </div>
                      </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-green-600">{run.status}</p>
                      <p className="text-xs text-muted-foreground">
                        +{run.rowsInserted} / ~{run.rowsUpdated}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
