"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  LayoutDashboard,
  Laptop,
  Users,
  ArrowRightLeft,
  Wrench,
  Ban,
  Receipt,
  FileSpreadsheet,
  FileText,
  History,
  Settings,
  Repeat
} from "lucide-react";

export const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Assets", href: "/assets", icon: Laptop },
  { name: "Employees", href: "/employees", icon: Users },
  { name: "Assign Asset", href: "/workflows/assign", icon: ArrowRightLeft },
  { name: "Return Asset", href: "/workflows/return", icon: Repeat },
  { name: "Handover", href: "/workflows/handover", icon: ArrowRightLeft },
  { name: "Repairs", href: "/repairs", icon: Wrench },
  { name: "Dispositions", href: "/dispositions", icon: Ban },
  { name: "Invoices", href: "/invoices", icon: Receipt },
  { name: "Import Data", href: "/import", icon: FileSpreadsheet },
  { name: "Reports", href: "/reports", icon: FileText },
  { name: "Audit Log", href: "/audit", icon: History },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <div className="hidden border-r bg-slate-50/50 md:block w-[260px] flex-shrink-0 relative">
      <div className="flex h-full max-h-screen flex-col">
        <div className="flex h-14 items-center border-b px-4 lg:h-[60px] lg:px-6 bg-white/50">
          <Link href="/" className="flex items-center gap-3 font-bold text-slate-800">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shadow-sm">
              <Laptop className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-xl tracking-tight">ITAM Studio</span>
          </Link>
        </div>
        <ScrollArea className="flex-1 w-full py-4">
          <nav className="grid items-start px-3 gap-1">
            {navigation.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-all",
                    isActive 
                      ? "bg-white shadow-sm border border-slate-200/60 text-primary font-medium" 
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                  )}
                >
                  <item.icon className={cn("h-4 w-4", isActive ? "text-primary" : "text-slate-400")} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </ScrollArea>
      </div>
    </div>
  );
}
