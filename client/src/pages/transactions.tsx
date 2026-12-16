import { useState, useRef, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearch } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  Search,
  FileDown,
  Building,
  User,
  Phone,
  Mail,
  Receipt,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RotateCcw,
  ArrowDownWideNarrow,
  Users,
  X,
} from "lucide-react";
import html2pdf from "html2pdf.js";
import {
  StatementPdfDocument,
  type StatementLedgerItem,
  type StatementInvoiceItem,
} from "@/components/transactions/statement-pdf-document";
import { SearchableClientSelect } from "@/components/searchable-client-select";
import { computeClientDues } from "@/lib/invoice-dues";
import type { Client, Invoice, Payment, InvoiceWithDetails } from "@shared/schema";
import { format } from "@/lib/date";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { startOfMonth, endOfMonth, subMonths, startOfYear, endOfYear, subDays } from "date-fns";

export default function TransactionsPage() {
  const { toast } = useToast();
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const initialClientId = searchParams.get("clientId") || "all";

  const [selectedClientId, setSelectedClientId] = useState<string>(initialClientId);
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<"all" | "in" | "out">("all");
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [showDueClientsList, setShowDueClientsList] = useState<boolean>(true);
  const [clientDueFilter, setClientDueFilter] = useState<"most-due" | "with-due" | "all-az">("most-due");
  const [clientListSearch, setClientListSearch] = useState<string>("");
  const clientListSearchRef = useRef<HTMLInputElement>(null);

  const pdfRef = useRef<HTMLDivElement>(null);

  // Sync if URL query param changes
  useEffect(() => {
    const cid = searchParams.get("clientId");
    if (cid && cid !== selectedClientId) {
      setSelectedClientId(cid);
    }
  }, [searchString]);

  // Fetch all required data
  const { data: clients, isLoading: loadingClients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: invoices, isLoading: loadingInvoices } = useQuery<InvoiceWithDetails[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: payments, isLoading: loadingPayments } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
  });

  const { data: settings } = useQuery<{ key: string; value: string }[]>({
    queryKey: ["/api/settings"],
  });

  const agencyName = settings?.find((s) => s.key === "agencyName")?.value || "AdBill Pro";

  const clientDuesMap = useMemo(() => computeClientDues(invoices), [invoices]);

  // Per-client lifetime summary (billed, paid, lifetime due, unpaid invoices)
  const rankedClientsByDue = useMemo(() => {
    if (!clients) return [];

    const getPrevDue = (inv: InvoiceWithDetails): number =>
      (inv.items || [])
        .filter((it) => it.itemType === "PreviousDue" || it.description?.toLowerCase().includes("previous due"))
        .reduce((s, it) => s + Number(it.amount || 0), 0);

    const billedByClient = new Map<string, number>();
    (invoices || []).forEach((inv) => {
      const fresh = Math.max(0, Number(inv.totalAmount || 0) - getPrevDue(inv));
      billedByClient.set(inv.clientId, (billedByClient.get(inv.clientId) || 0) + fresh);
    });

    const paidByClient = new Map<string, number>();
    (payments || []).forEach((p) => {
      paidByClient.set(p.clientId, (paidByClient.get(p.clientId) || 0) + Number(p.amount || 0));
    });

    const q = clientListSearch.trim().toLowerCase();
    const rows = clients
      .map((client) => {
        const dueInfo = clientDuesMap.get(client.id);
        return {
          client,
          totalBilled: billedByClient.get(client.id) || 0,
          totalPaid: paidByClient.get(client.id) || 0,
          lifetimeDue: dueInfo?.due || 0,
          unpaidInvoices: dueInfo?.unpaidInvoices || 0,
        };
      })
      .filter((row) => {
        if (clientDueFilter === "with-due" && row.lifetimeDue <= 0.009) return false;
        if (!q) return true;
        return (
          row.client.companyName.toLowerCase().includes(q) ||
          (row.client.contactPerson && row.client.contactPerson.toLowerCase().includes(q)) ||
          (row.client.phone && row.client.phone.toLowerCase().includes(q)) ||
          (row.client.email && row.client.email.toLowerCase().includes(q))
        );
      });

    if (clientDueFilter === "all-az") {
      rows.sort((a, b) => a.client.companyName.localeCompare(b.client.companyName));
    } else {
      rows.sort((a, b) => {
        const diff = b.lifetimeDue - a.lifetimeDue;
        if (Math.abs(diff) > 0.009) return diff;
        return b.totalBilled - a.totalBilled;
      });
    }

    return rows;
  }, [clients, invoices, payments, clientDuesMap, clientDueFilter, clientListSearch]);

  // Selected client object
  const selectedClient = useMemo(() => {
    if (!clients || selectedClientId === "all") return null;
    return clients.find((c) => c.id === selectedClientId) || null;
  }, [clients, selectedClientId]);

  // Date range presets helper
  const handlePreset = (preset: "this-month" | "last-month" | "last-30" | "this-year" | "all") => {
    const now = new Date();
    if (preset === "all") {
      setDateFrom("");
      setDateTo("");
    } else if (preset === "this-month") {
      setDateFrom(format(startOfMonth(now), "yyyy-MM-dd"));
      setDateTo(format(endOfMonth(now), "yyyy-MM-dd"));
    } else if (preset === "last-month") {
      const prev = subMonths(now, 1);
      setDateFrom(format(startOfMonth(prev), "yyyy-MM-dd"));
      setDateTo(format(endOfMonth(prev), "yyyy-MM-dd"));
    } else if (preset === "last-30") {
      setDateFrom(format(subDays(now, 30), "yyyy-MM-dd"));
      setDateTo(format(now, "yyyy-MM-dd"));
    } else if (preset === "this-year") {
      setDateFrom(format(startOfYear(now), "yyyy-MM-dd"));
      setDateTo(format(endOfYear(now), "yyyy-MM-dd"));
    }
  };

  // Compute transactions, due status, and opening balances without duplicate dues
  const statementData = useMemo(() => {
    // Helper to get previous due rolled into an invoice
    const getInvoicePreviousDue = (inv: InvoiceWithDetails): number => {
      if (!inv.items || inv.items.length === 0) return 0;
      return inv.items
        .filter((it) => it.itemType === "PreviousDue" || it.description?.toLowerCase().includes("previous due"))
        .reduce((sum, it) => sum + Number(it.amount || 0), 0);
    };

    // Helper to get fresh/new charges billed in this invoice (excluding carried-forward dues)
    const getInvoiceNewCharges = (inv: InvoiceWithDetails): number => {
      const prevDue = getInvoicePreviousDue(inv);
      return Math.max(0, Number(inv.totalAmount || 0) - prevDue);
    };

    // Build timeline map of carried forward invoices per client across the entire database
    const invoiceRolloverMap = new Map<string, { isCarriedForward: boolean; carriedForwardTo?: string }>();
    const invoicesByClient = new Map<string, InvoiceWithDetails[]>();

    (invoices || []).forEach((inv) => {
      const list = invoicesByClient.get(inv.clientId) || [];
      list.push(inv);
      invoicesByClient.set(inv.clientId, list);
    });

    invoicesByClient.forEach((clientInvs) => {
      // Sort ascending by date, then id
      clientInvs.sort((a, b) => {
        const d = a.invoiceDate.localeCompare(b.invoiceDate);
        if (d !== 0) return d;
        return a.id.localeCompare(b.id);
      });

      for (let i = 0; i < clientInvs.length; i++) {
        const inv = clientInvs[i];
        // If any subsequent invoice has PreviousDue > 0, this invoice's due was rolled forward
        const subsequentRollover = clientInvs.slice(i + 1).find((next) => getInvoicePreviousDue(next) > 0);
        if (subsequentRollover) {
          invoiceRolloverMap.set(inv.id, {
            isCarriedForward: true,
            carriedForwardTo: subsequentRollover.invoiceNumber,
          });
        } else {
          invoiceRolloverMap.set(inv.id, {
            isCarriedForward: false,
          });
        }
      }
    });

    const clientInvoices = (invoices || []).filter(
      (inv) => selectedClientId === "all" || inv.clientId === selectedClientId,
    );

    const clientPayments = (payments || []).filter(
      (p) => selectedClientId === "all" || p.clientId === selectedClientId,
    );

    // Calculate opening balance before `dateFrom`
    // Net billed from new charges minus payments before dateFrom
    let openingBilled = 0;
    let openingPaid = 0;
    if (dateFrom) {
      clientInvoices.forEach((inv) => {
        if (inv.invoiceDate < dateFrom) {
          openingBilled += getInvoiceNewCharges(inv);
        }
      });
      clientPayments.forEach((p) => {
        if (p.date < dateFrom) {
          openingPaid += Number(p.amount || 0);
        }
      });
    }
    const openingBalance = openingBilled - openingPaid;

    // Filter items within period
    const periodInvoices = clientInvoices.filter((inv) => {
      if (dateFrom && inv.invoiceDate < dateFrom) return false;
      if (dateTo && inv.invoiceDate > dateTo) return false;
      return true;
    });

    const periodPayments = clientPayments.filter((p) => {
      if (dateFrom && p.date < dateFrom) return false;
      if (dateTo && p.date > dateTo) return false;
      return true;
    });

    // Invoice breakdown list (with rollover metadata and 0 payable due if carried forward)
    const invoiceBreakdown: StatementInvoiceItem[] = periodInvoices.map((inv) => {
      const rollover = invoiceRolloverMap.get(inv.id);
      const isCarriedForward = rollover?.isCarriedForward || false;
      const carriedForwardTo = rollover?.carriedForwardTo;
      const dueAmount = isCarriedForward ? 0 : Number(inv.dueAmount || 0);

      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        periodStart: inv.periodStart,
        periodEnd: inv.periodEnd,
        status: isCarriedForward ? "Carried Forward" : inv.status,
        totalAmount: Number(inv.totalAmount || 0),
        paidAmount: Number(inv.paidAmount || 0),
        dueAmount,
        originalDueAmount: Number(inv.dueAmount || 0),
        isCarriedForward,
        carriedForwardTo,
        previousDueRolled: getInvoicePreviousDue(inv),
      };
    });

    // Combined Raw Ledger Items
    type RawItem =
      | { kind: "inv"; date: string; data: InvoiceWithDetails }
      | { kind: "pay"; date: string; data: Payment };

    const rawList: RawItem[] = [
      ...periodInvoices.map((inv) => ({ kind: "inv" as const, date: inv.invoiceDate, data: inv })),
      ...periodPayments.map((p) => ({ kind: "pay" as const, date: p.date, data: p })),
    ];

    // Sort chronologically ascending to compute running balance correctly
    rawList.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      // If same date, show invoices first then payments
      if (a.kind === "inv" && b.kind === "pay") return -1;
      if (a.kind === "pay" && b.kind === "inv") return 1;
      return 0;
    });

    let currentBalance = openingBalance;
    const computedLedger: StatementLedgerItem[] = [];

    for (const item of rawList) {
      if (item.kind === "inv") {
        const inv = item.data;
        const newCharges = getInvoiceNewCharges(inv);
        const prevDue = getInvoicePreviousDue(inv);
        currentBalance += newCharges;

        const description = prevDue > 0
          ? `Invoice (${format(new Date(inv.periodStart), "MM/dd")} - ${format(new Date(inv.periodEnd), "MM/dd")}) [New charges: ${formatCurrency(newCharges)}, includes ${formatCurrency(prevDue)} previous due]`
          : `Invoice for period ${format(new Date(inv.periodStart), "MM/dd")} - ${format(new Date(inv.periodEnd), "MM/dd")}`;

        computedLedger.push({
          id: `inv-${inv.id}`,
          date: inv.invoiceDate,
          type: "Invoice",
          reference: inv.invoiceNumber,
          description,
          moneyIn: 0,
          moneyOut: newCharges,
          balance: currentBalance,
        });
      } else {
        const p = item.data;
        const paid = Number(p.amount || 0);
        currentBalance -= paid;
        const linkedInv = p.invoiceId ? invoices?.find((i) => i.id === p.invoiceId) : null;
        computedLedger.push({
          id: `pay-${p.id}`,
          date: p.date,
          type: "Payment",
          reference: `Payment (${p.method})`,
          description: p.notes
            ? `${p.notes}${linkedInv ? ` [Inv: ${linkedInv.invoiceNumber}]` : ""}`
            : linkedInv
            ? `Paid for ${linkedInv.invoiceNumber}`
            : `Payment received via ${p.method}`,
          moneyIn: paid,
          moneyOut: 0,
          balance: currentBalance,
        });
      }
    }

    // Totals in period (new charges billed and payments collected)
    const totalBilled = periodInvoices.reduce((sum, inv) => sum + getInvoiceNewCharges(inv), 0);
    const totalPaid = periodPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const closingBalance = openingBalance + totalBilled - totalPaid;

    // Total lifetime due across all client invoices (strictly canonical, no carried forward duplicates!)
    const totalLifetimeDue = clientInvoices.reduce((sum, inv) => {
      const rollover = invoiceRolloverMap.get(inv.id);
      if (rollover?.isCarriedForward) return sum;
      return sum + Number(inv.dueAmount || 0);
    }, 0);

    const unpaidInvoicesCount = clientInvoices.filter((inv) => {
      const rollover = invoiceRolloverMap.get(inv.id);
      return !rollover?.isCarriedForward && Number(inv.dueAmount || 0) > 0;
    }).length;

    // Filtered ledger for display based on typeFilter and searchQuery
    const displayLedger = computedLedger.filter((item) => {
      if (typeFilter === "in" && item.type !== "Payment") return false;
      if (typeFilter === "out" && item.type !== "Invoice") return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesRef = item.reference.toLowerCase().includes(query);
        const matchesDesc = item.description.toLowerCase().includes(query);
        if (!matchesRef && !matchesDesc) return false;
      }
      return true;
    });

    return {
      openingBalance,
      totalBilled,
      totalPaid,
      closingBalance,
      totalLifetimeDue,
      unpaidInvoicesCount,
      invoiceBreakdown,
      fullLedger: computedLedger,
      displayLedger,
    };
  }, [invoices, payments, selectedClientId, dateFrom, dateTo, typeFilter, searchQuery]);

  // Export PDF Handler
  const handleExportPdf = async () => {
    const element = pdfRef.current;
    if (!element) return;

    const clientSlug = selectedClient
      ? selectedClient.companyName.replace(/[^a-zA-Z0-9]+/g, "-")
      : "all-clients";
    const rangeSlug = dateFrom || dateTo ? `_${dateFrom || "start"}_to_${dateTo || "now"}` : "_all-time";
    const filename = `statement_${clientSlug}${rangeSlug}.pdf`;

    const opt = {
      margin: 0,
      filename,
      image: { type: "jpeg" as const, quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: "mm" as const, format: "a4" as const, orientation: "portrait" as const },
      pagebreak: { mode: ["avoid-all", "css", "legacy"] },
    };

    setIsExporting(true);
    try {
      await html2pdf().set(opt).from(element).save();
      toast({
        title: "Statement Exported",
        description: `Successfully downloaded ${filename}`,
      });
    } catch (err: any) {
      toast({
        title: "Export Failed",
        description: err?.message || "Could not generate PDF statement.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const periodLabel = useMemo(() => {
    if (dateFrom && dateTo) {
      return `${format(new Date(dateFrom), "MMM d, yyyy")} — ${format(new Date(dateTo), "MMM d, yyyy")}`;
    }
    if (dateFrom) return `Since ${format(new Date(dateFrom), "MMM d, yyyy")}`;
    if (dateTo) return `Up to ${format(new Date(dateTo), "MMM d, yyyy")}`;
    return "All Time (Full History)";
  }, [dateFrom, dateTo]);

  const isLoading = loadingClients || loadingInvoices || loadingPayments;

  return (
    <div className="p-4 sm:p-6 pb-24 md:pb-6 space-y-4 sm:space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-tight" data-testid="text-page-title">
              Transactions & Statements
            </h1>
          </div>
          <p className="text-muted-foreground mt-1">
            Client financial ledger, money in & out tracking, and full statement of account
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant={showDueClientsList ? "default" : "outline"}
            onClick={() => setShowDueClientsList((v) => !v)}
            data-testid="button-toggle-due-clients"
          >
            <ArrowDownWideNarrow className="h-4 w-4 mr-2" />
            Most Lifetime Due Clients
          </Button>
          <Button
            variant="outline"
            onClick={handleExportPdf}
            disabled={isExporting || isLoading}
            data-testid="button-export-statement-pdf"
          >
            <FileDown className="h-4 w-4 mr-2" />
            {isExporting ? "Generating PDF..." : "Export Statement PDF"}
          </Button>
        </div>
      </div>

      {/* Filter Toolbar Card */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 items-end">
            {/* Client Selector */}
            <div className="space-y-1.5 md:col-span-1 lg:col-span-1">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Client
              </label>
              <SearchableClientSelect
                clients={clients}
                value={selectedClientId}
                onValueChange={setSelectedClientId}
                includeAllOption
                allOptionLabel="All Clients (Aggregate)"
                allOptionValue="all"
                duesMap={clientDuesMap}
                defaultSortByDue
                data-testid="select-statement-client"
              />
            </div>

            {/* Date From */}
            <div className="space-y-1.5">
              <label htmlFor="tx-date-from" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                From Date
              </label>
              <Input
                id="tx-date-from"
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => setDateFrom(e.target.value)}
                data-testid="input-date-from"
              />
            </div>

            {/* Date To */}
            <div className="space-y-1.5">
              <label htmlFor="tx-date-to" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                To Date
              </label>
              <Input
                id="tx-date-to"
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => setDateTo(e.target.value)}
                data-testid="input-date-to"
              />
            </div>

            {/* Search Box */}
            <div className="space-y-1.5">
              <label htmlFor="tx-search" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Search
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="tx-search"
                  placeholder="Filter by ref or notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-transactions"
                />
              </div>
            </div>
          </div>

          {/* Quick Date Presets & Type Filters */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-muted-foreground mr-1">Period Presets:</span>
              <Button
                variant={!dateFrom && !dateTo ? "secondary" : "ghost"}
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => handlePreset("all")}
              >
                All Time
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => handlePreset("this-month")}
              >
                This Month
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => handlePreset("last-month")}
              >
                Last Month
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => handlePreset("last-30")}
              >
                Last 30 Days
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => handlePreset("this-year")}
              >
                This Year
              </Button>
              {(dateFrom || dateTo) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => handlePreset("all")}
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Reset
                </Button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground mr-1">Type:</span>
              <Button
                variant={typeFilter === "all" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => setTypeFilter("all")}
              >
                All
              </Button>
              <Button
                variant={typeFilter === "in" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 text-xs px-2.5 text-emerald-600 dark:text-emerald-400"
                onClick={() => setTypeFilter("in")}
              >
                Money In
              </Button>
              <Button
                variant={typeFilter === "out" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 text-xs px-2.5 text-rose-600 dark:text-rose-400"
                onClick={() => setTypeFilter("out")}
              >
                Money Out
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Selected Client Card (if specific client chosen) */}
      {selectedClient && (
        <Card className="border-l-4 border-l-primary bg-muted/20">
          <CardContent className="p-4 flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                <Building className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold">{selectedClient.companyName}</h2>
                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                  {selectedClient.contactPerson && (
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      {selectedClient.contactPerson}
                    </span>
                  )}
                  {selectedClient.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {selectedClient.phone}
                    </span>
                  )}
                  {selectedClient.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      {selectedClient.email}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs text-muted-foreground">Total Lifetime Due</span>
              <div
                className={`text-xl font-mono font-bold ${
                  statementData.totalLifetimeDue > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {formatCurrency(statementData.totalLifetimeDue)}
              </div>
              <span className="text-xs text-muted-foreground">
                {statementData.unpaidInvoicesCount} unpaid{" "}
                {statementData.unpaidInvoicesCount === 1 ? "invoice" : "invoices"}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Money In */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Money In (Received)
            </CardTitle>
            <div className="h-8 w-8 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ArrowDownLeft className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(statementData.totalPaid)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Payments collected in period</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Money Out */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Money Out (Billed)
            </CardTitle>
            <div className="h-8 w-8 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
                  {formatCurrency(statementData.totalBilled)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Invoices issued in period</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Closing Balance / Current Due */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Statement Balance (Due)
            </CardTitle>
            <div className="h-8 w-8 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Receipt className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div
                  className={`text-2xl font-bold font-mono ${
                    statementData.closingBalance > 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {formatCurrency(statementData.closingBalance)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {dateFrom ? "Balance as of end of period" : "Total net outstanding balance"}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Opening Balance (if date filtered) or Unpaid Invoices */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {dateFrom ? "Opening Balance" : "Unpaid Invoices"}
            </CardTitle>
            <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : dateFrom ? (
              <>
                <div className="text-2xl font-bold font-mono">
                  {formatCurrency(statementData.openingBalance)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Previous due before {dateFrom}</p>
              </>
            ) : (
              <>
                <div className="text-2xl font-bold font-mono">
                  {statementData.unpaidInvoicesCount}
                </div>
                <p className="text-xs text-muted-foreground mt-1">Pending / partial invoices</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Clients Ranked by Most Lifetime Due */}
      {showDueClientsList && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Clients by Lifetime Due
                </CardTitle>
                <CardDescription>
                  Filter and select clients ranked by total outstanding lifetime due ({rankedClientsByDue.length} shown)
                </CardDescription>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1">
                  <div className="relative w-[190px] sm:w-[220px]">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      ref={clientListSearchRef}
                      placeholder="Search client list..."
                      value={clientListSearch}
                      onChange={(e) => setClientListSearch(e.target.value)}
                      className="h-8 pl-8 pr-7 text-xs"
                      data-testid="input-search-due-clients"
                    />
                    {clientListSearch && (
                      <button
                        type="button"
                        onClick={() => setClientListSearch("")}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                    onClick={() => clientListSearchRef.current?.focus()}
                    data-testid="button-search-due-clients"
                  >
                    <Search className="h-3.5 w-3.5 mr-1" />
                    Search
                  </Button>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 text-xs"
                    variant={clientDueFilter === "most-due" ? "default" : "outline"}
                    onClick={() => setClientDueFilter("most-due")}
                    data-testid="filter-most-lifetime-due"
                  >
                    <ArrowDownWideNarrow className="h-3.5 w-3.5 mr-1" />
                    Most Lifetime Due
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 text-xs"
                    variant={clientDueFilter === "with-due" ? "default" : "outline"}
                    onClick={() => setClientDueFilter("with-due")}
                    data-testid="filter-only-due-clients"
                  >
                    Has Due Only
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 text-xs"
                    variant={clientDueFilter === "all-az" ? "default" : "outline"}
                    onClick={() => setClientDueFilter("all-az")}
                  >
                    A–Z
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[48px]">#</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead className="text-right">Total Billed</TableHead>
                    <TableHead className="text-right">Total Paid</TableHead>
                    <TableHead className="text-center">Unpaid Invoices</TableHead>
                    <TableHead className="text-right">Lifetime Due</TableHead>
                    <TableHead className="text-right">Statement</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 3 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell><Skeleton className="h-4 w-6" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-10 mx-auto" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                        <TableCell><Skeleton className="h-7 w-20 ml-auto" /></TableCell>
                      </TableRow>
                    ))
                  ) : rankedClientsByDue.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        No clients match the current due filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    rankedClientsByDue.map((row, idx) => {
                      const isActive = selectedClientId === row.client.id;
                      return (
                        <TableRow
                          key={row.client.id}
                          className={cn(
                            "cursor-pointer",
                            isActive && "bg-primary/5"
                          )}
                          onClick={() => setSelectedClientId(isActive ? "all" : row.client.id)}
                          data-testid={`row-due-client-${row.client.id}`}
                        >
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {idx + 1}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{row.client.companyName}</div>
                            {row.client.contactPerson && (
                              <div className="text-xs text-muted-foreground">{row.client.contactPerson}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {formatCurrency(row.totalBilled)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(row.totalPaid)}
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs">
                            {row.unpaidInvoices > 0 ? (
                              <Badge variant="outline" className="font-mono">
                                {row.unpaidInvoices}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">0</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold">
                            <span
                              className={
                                row.lifetimeDue > 0.009
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-emerald-600 dark:text-emerald-400"
                              }
                            >
                              {formatCurrency(row.lifetimeDue)}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant={isActive ? "default" : "outline"}
                              className="h-7 text-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedClientId(isActive ? "all" : row.client.id);
                              }}
                            >
                              {isActive ? "All Clients" : "Filter"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Section 1: Invoices Due Breakdown Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                Invoices Due Breakdown
              </CardTitle>
              <CardDescription>
                Outstanding dues and payment status by individual invoice ({statementData.invoiceBreakdown.length} invoices)
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Billing Period</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Billed Amount</TableHead>
                  <TableHead className="text-right">Paid Amount</TableHead>
                  <TableHead className="text-right">Due Amount</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-6 w-16" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                      <TableCell><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : statementData.invoiceBreakdown.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      No invoices found for this client and period.
                    </TableCell>
                  </TableRow>
                ) : (
                  statementData.invoiceBreakdown.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-mono font-semibold">
                        <Link href={`/invoices/${inv.id}`} className="hover:underline flex items-center gap-1 text-primary">
                          {inv.invoiceNumber}
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        </Link>
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {format(new Date(inv.invoiceDate), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {format(new Date(inv.periodStart), "MM/dd")} - {format(new Date(inv.periodEnd), "MM/dd")}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            inv.isCarriedForward
                              ? "outline"
                              : inv.status === "Paid"
                              ? "default"
                              : inv.status === "Partial"
                              ? "outline"
                              : inv.status === "Overdue"
                              ? "destructive"
                              : "secondary"
                          }
                          className={cn(
                            "capitalize text-xs font-semibold",
                            inv.isCarriedForward && "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                          )}
                        >
                          {inv.isCarriedForward ? "Carried Forward" : inv.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium">
                        {formatCurrency(inv.totalAmount)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                        {formatCurrency(inv.paidAmount)}
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold">
                        {inv.isCarriedForward ? (
                          <div className="flex flex-col items-end">
                            <span className="line-through text-xs text-muted-foreground font-normal">
                              {formatCurrency(inv.originalDueAmount ?? 0)}
                            </span>
                            <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
                              ৳0 (Carried to {inv.carriedForwardTo})
                            </span>
                          </div>
                        ) : (
                          <span
                            className={
                              inv.dueAmount > 0
                                ? "text-rose-600 dark:text-rose-400 font-bold"
                                : "text-emerald-600 dark:text-emerald-400"
                            }
                          >
                            {formatCurrency(inv.dueAmount)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
                          <Link href={`/invoices/${inv.id}`}>View</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Detailed Money In & Out Chronological Ledger */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-primary" />
                Transaction Statement Ledger
              </CardTitle>
              <CardDescription>
                Chronological record of invoices billed (money out) and payments received (money in)
              </CardDescription>
            </div>
            <div className="text-xs text-muted-foreground">
              Showing {statementData.displayLedger.length} of {statementData.fullLedger.length} transactions
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Description / Notes</TableHead>
                  <TableHead className="text-right text-emerald-600 dark:text-emerald-400">
                    Money In (+)
                  </TableHead>
                  <TableHead className="text-right text-rose-600 dark:text-rose-400">
                    Money Out (-)
                  </TableHead>
                  <TableHead className="text-right">Running Due</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* Optional Opening Balance row */}
                {dateFrom && (
                  <TableRow className="bg-muted/30 font-medium">
                    <TableCell className="font-mono text-xs text-muted-foreground">—</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        Opening
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold">Previous Due</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      Balance prior to {dateFrom}
                    </TableCell>
                    <TableCell className="text-right text-xs">—</TableCell>
                    <TableCell className="text-right text-xs">—</TableCell>
                    <TableCell className="text-right font-mono font-bold">
                      {formatCurrency(statementData.openingBalance)}
                    </TableCell>
                  </TableRow>
                )}

                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : statementData.displayLedger.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      <ArrowLeftRight className="h-8 w-8 mx-auto opacity-40 mb-2" />
                      No transactions recorded for the selected filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  statementData.displayLedger.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-sm whitespace-nowrap">
                        {format(new Date(item.date), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>
                        {item.type === "Payment" ? (
                          <Badge
                            variant="secondary"
                            className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs flex items-center gap-1 w-fit"
                          >
                            <ArrowDownLeft className="h-3 w-3" />
                            Money In
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 text-xs flex items-center gap-1 w-fit"
                          >
                            <ArrowUpRight className="h-3 w-3" />
                            Money Out
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold">
                        {item.reference}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-xs truncate">
                        {item.description || "—"}
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium text-emerald-600 dark:text-emerald-400">
                        {item.moneyIn > 0 ? `+${formatCurrency(item.moneyIn)}` : "—"}
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium text-rose-600 dark:text-rose-400">
                        {item.moneyOut > 0 ? `+${formatCurrency(item.moneyOut)}` : "—"}
                      </TableCell>
                      <TableCell
                        className={`text-right font-mono font-bold ${
                          item.balance > 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {formatCurrency(item.balance)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Hidden Off-Screen Container for PDF Rasterization */}
      <div style={{ position: "fixed", left: "-9999px", top: 0 }}>
        <StatementPdfDocument
          ref={pdfRef}
          client={selectedClient}
          periodLabel={periodLabel}
          generatedDate={format(new Date(), "MMM d, yyyy")}
          agencyName={agencyName}
          openingBalance={statementData.openingBalance}
          totalBilled={statementData.totalBilled}
          totalPaid={statementData.totalPaid}
          closingBalance={statementData.closingBalance}
          invoices={statementData.invoiceBreakdown}
          ledger={statementData.fullLedger}
        />
      </div>
    </div>
  );
}
