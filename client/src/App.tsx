import { Switch, Route } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import ClientsPage from "@/pages/clients";
import AdCostsPage from "@/pages/ad-costs";
import InvoicesPage from "@/pages/invoices";
import InvoiceCreatePage from "@/pages/invoice-create";
import InvoiceEditPage from "@/pages/invoice-edit";
import InvoiceViewPage from "@/pages/invoice-view";
import PaymentsPage from "@/pages/payments";
import TransactionsPage from "@/pages/transactions";
import SettingsPage from "@/pages/settings";
import ReportsPage from "@/pages/reports"; // Import report page
import ExpensesPage from "@/pages/expenses";
import AccountingPage from "@/pages/accounting";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/clients" component={ClientsPage} />
      <Route path="/ad-costs" component={AdCostsPage} />
      <Route path="/invoices" component={InvoicesPage} />
      <Route path="/invoices/new" component={InvoiceCreatePage} />
      <Route path="/invoices/:id/edit" component={InvoiceEditPage} />
      <Route path="/invoices/:id" component={InvoiceViewPage} />
      <Route path="/payments" component={PaymentsPage} />
      <Route path="/transactions" component={TransactionsPage} />
      <Route path="/expenses" component={ExpensesPage} />
      <Route path="/accounting" component={AccountingPage} />
      <Route path="/reports" component={ReportsPage} /> {/* Route added */}
      <Route path="/settings" component={SettingsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { setTimezone } from "@/lib/date";
import {
  MobileHeader,
  MobileBottomNav,
  MobileQuickActionsSheet,
  MobileNavDrawer,
} from "@/components/mobile-nav";

function App() {
  const [quickActionsOpen, setQuickActionsOpen] = useState(false);
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);

  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  const { data: settings } = useQuery<{ key: string; value: string }[]>({
    queryKey: ["/api/settings"],
  });

  useEffect(() => {
    if (settings) {
      const tz = settings.find(s => s.key === "timezone");
      if (tz) {
        setTimezone(tz.value);
      }
    }
  }, [settings]);

  return (
    <TooltipProvider>
      <SidebarProvider style={sidebarStyle as React.CSSProperties}>
        <div className="flex h-screen w-full">
          {/* Desktop Sidebar (hidden on mobile) */}
          <div className="hidden md:block">
            <AppSidebar />
          </div>

          <div className="flex flex-col flex-1 overflow-hidden relative">
            {/* Desktop Top Header (hidden on mobile) */}
            <header className="hidden md:flex items-center justify-between gap-2 px-4 py-2 border-b bg-background z-30">
              <SidebarTrigger />
              <ThemeToggle />
            </header>

            {/* Native Mobile Top App Bar (visible on mobile only) */}
            <MobileHeader onOpenMenu={() => setMenuDrawerOpen(true)} />

            {/* Main Application Content Container */}
            <main className="flex-1 overflow-auto bg-background pb-20 md:pb-0">
              <Router />
            </main>

            {/* Native Mobile Bottom Navigation Bar (visible on mobile only) */}
            <MobileBottomNav
              onOpenQuickActions={() => setQuickActionsOpen(true)}
              onOpenMenu={() => setMenuDrawerOpen(true)}
            />

            {/* Native Mobile Quick Actions Bottom Sheet */}
            <MobileQuickActionsSheet
              open={quickActionsOpen}
              onOpenChange={setQuickActionsOpen}
            />

            {/* Native Mobile Navigation Drawer */}
            <MobileNavDrawer
              open={menuDrawerOpen}
              onOpenChange={setMenuDrawerOpen}
            />
          </div>
        </div>
      </SidebarProvider>
      <Toaster />
    </TooltipProvider>
  );
}

export default App;

