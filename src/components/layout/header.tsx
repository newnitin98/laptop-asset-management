"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Laptop, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { navigation } from "./sidebar";

function normalizeClientPath(value: string | null | undefined, fallback: string) {
  if (!value) {
    return fallback;
  }

  try {
    const parsed = new URL(value, window.location.origin);
    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    return path || fallback;
  } catch {
    return value.startsWith("/") ? value : fallback;
  }
}

export function Header() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    const result = await signOut({
      redirect: false,
      callbackUrl: "/login"
    });

    router.push(normalizeClientPath(result?.url, "/login"));
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-white/95 backdrop-blur px-4 lg:h-[60px] lg:px-6 justify-between shadow-[0_1px_3px_0_rgba(0,0,0,0.02)]">
      <div className="flex items-center gap-4 md:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="shrink-0 bg-slate-50 border-slate-200">
              <Menu className="h-5 w-5 text-slate-600" />
              <span className="sr-only">Toggle navigation menu</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex flex-col w-[280px] bg-slate-50/95 backdrop-blur">
            <Link href="/" className="flex items-center gap-3 font-bold mb-6 text-slate-800">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shadow-sm">
                <Laptop className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="text-xl tracking-tight">ITAM Studio</span>
            </Link>
            <nav className="grid gap-2 text-base font-medium overflow-y-auto px-1">
              {navigation.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all",
                      isActive ? "bg-white shadow-sm border border-slate-200/60 text-primary font-semibold" : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    )}
                  >
                    <item.icon className={cn("h-5 w-5", isActive ? "text-primary" : "text-slate-400")} />
                    {item.name}
                  </Link>
                );
              })}
            </nav>
          </SheetContent>
        </Sheet>
        <Link href="/" className="flex items-center gap-2 font-semibold md:hidden text-slate-800">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary shadow-sm">
            <Laptop className="h-3.5 w-3.5 text-primary-foreground" />
          </div>
          <span className="tracking-tight">ITAM</span>
        </Link>
      </div>
      <div className="flex w-full items-center justify-end gap-4 md:ml-auto md:gap-2 lg:gap-4">
        <Button
          variant="outline"
          size="sm"
          className="text-slate-600 hover:text-slate-900 border-slate-200 bg-white shadow-sm hover:bg-slate-50"
          onClick={() => void handleLogout()}
        >
          Logout
        </Button>
      </div>
    </header>
  );
}
