"use client";

import { Search, Plus } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/async-state";
import { apiRequest, getApiErrorMessage } from "@/lib/api-client";
import type { EmployeeRecord } from "@/types";
import { AddEmployeeDialog } from "./add-employee-dialog";

export default function EmployeeDirectoryPage() {
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    let isCancelled = false;

    async function loadEmployees() {
      setIsLoading(true);
      setError(null);

      try {
        const query = deferredSearch ? `?search=${encodeURIComponent(deferredSearch)}` : "";
        const data = await apiRequest<EmployeeRecord[]>(`/api/employees${query}`);
        if (!isCancelled) {
          setEmployees(data);
        }
      } catch (loadError) {
        if (!isCancelled) {
          setError(getApiErrorMessage(loadError, "Failed to load employees"));
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadEmployees();

    return () => {
      isCancelled = true;
    };
  }, [deferredSearch]);

  const refreshEmployees = () => {
    setSearch(s => s + " "); // hack to trigger refetch
    setTimeout(() => setSearch(s => s.trim()), 10);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Employees</h1>
          <p className="text-slate-500 mt-1">
            Directory of all employees holding IT assets.
          </p>
        </div>
        <AddEmployeeDialog onSuccess={refreshEmployees} />
      </div>

      <Card className="shadow-sm border-slate-200/60 rounded-xl overflow-hidden bg-white">
        <CardHeader className="py-4 bg-slate-50/50 border-b border-slate-100">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              placeholder="Search by name, ID, or department..."
              className="pl-9 bg-white border-slate-200 focus-visible:ring-primary/20 shadow-sm transition-all"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? <LoadingState message="Loading employees..." /> : null}
          {!isLoading && error ? <ErrorState message={error} /> : null}
          {!isLoading && !error && employees.length === 0 ? (
            <EmptyState
              title="No employees found"
              description={deferredSearch ? "Try adjusting your search." : "Employee records will appear here after assignments or imports."}
            />
          ) : null}
          {!isLoading && !error && employees.length > 0 ? (
            <Table>
              <TableHeader className="bg-slate-50/80">
                <TableRow className="hover:bg-transparent border-slate-100">
                  <TableHead className="text-slate-500 font-medium h-11 px-6">Employee ID</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Name</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Department</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Location</TableHead>
                  <TableHead className="text-slate-500 font-medium h-11">Client</TableHead>
                  <TableHead className="text-right text-slate-500 font-medium h-11 pr-6">Active Assets</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((employee) => (
                  <TableRow key={employee.id} className="transition-colors hover:bg-slate-50/80 border-slate-100">
                    <TableCell className="font-medium text-slate-800 px-6">{employee.employeeId ?? "-"}</TableCell>
                    <TableCell className="font-medium text-slate-800">{employee.name}</TableCell>
                    <TableCell className="text-slate-600">{employee.department?.code ?? "-"}</TableCell>
                    <TableCell className="text-slate-600">{employee.location?.city ?? "-"}</TableCell>
                    <TableCell className="text-slate-600">{employee.client?.name ?? "-"}</TableCell>
                    <TableCell className="text-right font-medium text-slate-800 pr-6">
                      {employee._count?.assignments ? (
                        <span className="inline-flex items-center justify-center bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-full h-6 px-2.5 text-xs font-semibold shadow-sm">
                          {employee._count.assignments}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </TableCell>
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
