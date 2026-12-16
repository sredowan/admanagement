import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Users,
  DollarSign,
  FileText,
  CreditCard,
  Settings,
  PieChart,
  Wallet,
  ArrowLeftRight,
  Receipt,
  Plus,
  Menu,
  X,
  ArrowLeft,
  ChevronRight,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

// Full navigation items matching desktop sidebar
export const allNavItems = [
  {
    group: "Financial Operations",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard, color: "text-blue-500", bg: "bg-blue-500/10" },
      { title: "Invoices", url: "/invoices", icon: FileText, color: "text-indigo-500", bg: "bg-indigo-500/10" },
      { title: "Payments", url: "/payments", icon: CreditCard, color: "text-emerald-500", bg: "bg-emerald-500/10" },
      { title: "Transactions", url: "/transactions", icon: ArrowLeftRight, color: "text-amber-500", bg: "bg-amber-500/10" },
      { title: "Expenses", url: "/expenses", icon: Receipt, color: "text-rose-500", bg: "bg-rose-500/10" },
      { title: "Accounting", url: "/accounting", icon: Wallet, color: "text-cyan-500", bg: "bg-cyan-500/10" },
    ],
  },
  {
    group: "Clients & Spend",
    items: [
      { title: "Clients", url: "/clients", icon: Users, color: "text-purple-500", bg: "bg-purple-500/10" },
      { title: "Ad Costs", url: "/ad-costs", icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-600/10" },
    ],
  },
  {
    group: "Analytics & Tools",
    items: [
      { title: "Reports", url: "/reports", icon: PieChart, color: "text-pink-500", bg: "bg-pink-500/10" },
      { title: "Settings", url: "/settings", icon: Settings, color: "text-slate-500", bg: "bg-slate-500/10" },
    ],
  },
];

// Quick Action Drawer Items
export const quickActionItems = [
  {
    title: "New Invoice",
    description: "Bill ad costs or services",
    url: "/invoices/new",
    icon: FileText,
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-500/10 border-blue-500/20",
  },
  {
    title: "Record Expense",
    description: "Log agency or client spend",
    url: "/expenses",
    icon: Receipt,
    color: "text-rose-600 dark:text-rose-400",
    bg: "bg-rose-500/10 border-rose-500/20",
  },
  {
    title: "Log Payment",
    description: "Receive client money",
    url: "/payments",
    icon: CreditCard,
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-500/10 border-emerald-500/20",
  },
  {
    title: "Transfer Funds",
    description: "Move money between accounts",
    url: "/accounting",
    icon: ArrowLeftRight,
    color: "text-purple-600 dark:text-purple-400",
    bg: "bg-purple-500/10 border-purple-500/20",
  },
  {
    title: "Add Client",
    description: "Register new business",
    url: "/clients",
    icon: Users,
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-500/10 border-amber-500/20",
  },
  {
    title: "Daily Ad Cost",
    description: "Track Facebook / Google spend",
    url: "/ad-costs",
    icon: DollarSign,
    color: "text-sky-600 dark:text-sky-400",
    bg: "bg-sky-500/10 border-sky-500/20",
  },
];

interface MobileNavProps {
  onOpenQuickActions: () => void;
  onOpenMenu: () => void;
}

/**
 * Mobile Top App Bar
 */
export function MobileHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const [location] = useLocation();

  // Determine active title or subpage title
  const getPageInfo = () => {
    if (location === "/") return { title: "Dashboard", isNested: false };
    if (location === "/invoices") return { title: "Invoices", isNested: false };
    if (location === "/invoices/new") return { title: "New Invoice", isNested: true, backTo: "/invoices" };
    if (location.startsWith("/invoices/") && location.endsWith("/edit")) return { title: "Edit Invoice", isNested: true, backTo: "/invoices" };
    if (location.startsWith("/invoices/")) return { title: "Invoice Details", isNested: true, backTo: "/invoices" };
    if (location === "/payments") return { title: "Payments", isNested: false };
    if (location === "/transactions") return { title: "Transactions", isNested: false };
    if (location === "/expenses") return { title: "Expenses", isNested: false };
    if (location === "/accounting") return { title: "Bank Accounts", isNested: false };
    if (location === "/clients") return { title: "Clients", isNested: false };
    if (location === "/ad-costs") return { title: "Ad Costs", isNested: false };
    if (location === "/reports") return { title: "Reports", isNested: false };
    if (location === "/settings") return { title: "Settings", isNested: false };
    return { title: "AdBill Pro", isNested: false };
  };

  const { title, isNested, backTo } = getPageInfo();

  return (
    <header className="sticky top-0 z-40 md:hidden bg-background/85 backdrop-blur-lg border-b px-4 h-14 flex items-center justify-between shadow-2xs">
      <div className="flex items-center gap-2.5">
        {isNested && backTo ? (
          <Link href={backTo} className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground active:scale-95 transition-transform p-1">
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Link>
        ) : (
          <Link href="/" className="flex items-center gap-2 active:scale-95 transition-transform">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <FileText className="h-4 w-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-tight leading-none text-foreground">
                AdBill Pro
              </span>
              <span className="text-[10px] text-muted-foreground font-medium mt-0.5">
                {title}
              </span>
            </div>
          </Link>
        )}
      </div>

      <div className="flex items-center gap-1">
        <ThemeToggle />
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMenu}
          className="h-9 w-9 rounded-full active:scale-90 transition-transform"
          aria-label="Open Mobile Menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </div>
    </header>
  );
}

/**
 * Mobile Bottom Tab Navigation Bar
 */
export function MobileBottomNav({ onOpenQuickActions, onOpenMenu }: MobileNavProps) {
  const [location] = useLocation();

  const isHome = location === "/";
  const isInvoices = location.startsWith("/invoices");
  const isExpenses = location.startsWith("/expenses");
  const isTransactions = location.startsWith("/transactions") || location.startsWith("/accounting");

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-background/95 backdrop-blur-xl border-t shadow-2xl h-16 pb-safe flex items-center justify-around px-2">
      {/* 1. Home / Dashboard */}
      <Link
        href="/"
        className={cn(
          "flex flex-col items-center justify-center flex-1 h-full py-1 text-[11px] font-medium transition-colors active:scale-95",
          isHome ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
        )}
      >
        <LayoutDashboard className={cn("h-5 w-5 mb-0.5 transition-transform", isHome && "scale-110")} />
        <span>Home</span>
      </Link>

      {/* 2. Invoices */}
      <Link
        href="/invoices"
        className={cn(
          "flex flex-col items-center justify-center flex-1 h-full py-1 text-[11px] font-medium transition-colors active:scale-95",
          isInvoices ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
        )}
      >
        <FileText className={cn("h-5 w-5 mb-0.5 transition-transform", isInvoices && "scale-110")} />
        <span>Invoices</span>
      </Link>

      {/* 3. Center Elevated Action Button (FAB) */}
      <div className="flex items-center justify-center flex-1">
        <button
          type="button"
          onClick={onOpenQuickActions}
          className="-mt-5 h-12 w-12 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 flex items-center justify-center border-4 border-background active:scale-90 transition-transform cursor-pointer"
          aria-label="Quick Actions"
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </button>
      </div>

      {/* 4. Expenses */}
      <Link
        href="/expenses"
        className={cn(
          "flex flex-col items-center justify-center flex-1 h-full py-1 text-[11px] font-medium transition-colors active:scale-95",
          isExpenses ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Receipt className={cn("h-5 w-5 mb-0.5 transition-transform", isExpenses && "scale-110")} />
        <span>Expenses</span>
      </Link>

      {/* 5. More Menu Drawer */}
      <button
        type="button"
        onClick={onOpenMenu}
        className={cn(
          "flex flex-col items-center justify-center flex-1 h-full py-1 text-[11px] font-medium transition-colors active:scale-95 text-muted-foreground hover:text-foreground"
        )}
        aria-label="More Menu"
      >
        <Menu className="h-5 w-5 mb-0.5" />
        <span>More</span>
      </button>
    </nav>
  );
}

/**
 * Mobile Quick Action Bottom Sheet
 */
export function MobileQuickActionsSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl pb-8 px-4 pt-3 max-h-[85vh] overflow-y-auto">
        {/* Grab Handle */}
        <div className="w-12 h-1.5 bg-muted-foreground/30 rounded-full mx-auto mb-4" />

        <SheetHeader className="text-left pb-3 border-b">
          <SheetTitle className="text-base font-bold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Quick Actions
          </SheetTitle>
          <SheetDescription className="text-xs">
            Instantly create documents, log payments, and manage expenses
          </SheetDescription>
        </SheetHeader>

        <div className="grid grid-cols-2 gap-3 pt-4">
          {quickActionItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                href={item.url}
                onClick={() => onOpenChange(false)}
                className={cn(
                  "p-3.5 rounded-xl border flex flex-col justify-between transition-all active:scale-95 cursor-pointer shadow-2xs hover:shadow-xs",
                  item.bg
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={cn("h-9 w-9 rounded-lg bg-background flex items-center justify-center shadow-xs", item.color)}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground opacity-60" />
                </div>
                <div>
                  <h4 className="font-semibold text-xs text-foreground leading-tight">
                    {item.title}
                  </h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Mobile Navigation Drawer (All Modules)
 */
export function MobileNavDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [location] = useLocation();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[85%] max-w-sm p-0 flex flex-col justify-between">
        <div className="overflow-y-auto p-4 space-y-6 flex-1">
          {/* Brand Card */}
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl border">
            <div className="h-10 w-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shadow-xs">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm">AdBill Pro</span>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">v1.2</Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">Agency Billing Management</p>
            </div>
          </div>

          {/* Nav Groups */}
          {allNavItems.map((group) => (
            <div key={group.group} className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2">
                {group.group}
              </span>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));

                  return (
                    <Link
                      key={item.title}
                      href={item.url}
                      onClick={() => onOpenChange(false)}
                      className={cn(
                        "flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all active:scale-98 cursor-pointer",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                          : "hover:bg-muted text-foreground"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "h-7 w-7 rounded-md flex items-center justify-center shrink-0",
                            isActive ? "bg-primary-foreground/20 text-primary-foreground" : cn(item.bg, item.color)
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <span>{item.title}</span>
                      </div>
                      <ChevronRight className={cn("h-3.5 w-3.5 opacity-50", isActive && "text-primary-foreground opacity-90")} />
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer info & Settings quick link */}
        <div className="p-4 border-t bg-muted/20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Dark / Light Mode</span>
          </div>
          <ThemeToggle />
        </div>
      </SheetContent>
    </Sheet>
  );
}
