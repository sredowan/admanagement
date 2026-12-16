         import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Calendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAppSettings } from "@/lib/settings";
import { useInvoiceItemTypes } from "@/lib/invoice-item-types";
import { ManageItemTypesDialog } from "@/components/invoices/manage-item-types-dialog";
import { SearchableClientSelect } from "@/components/searchable-client-select";
import { computeClientDues } from "@/lib/invoice-dues";
import {
  ArrowLeft,
  CalendarIcon,
  Plus,
  Trash2,
  Calculator,
  FileText,
  AlertCircle,
  CheckCircle2,
  Tag,
} from "lucide-react";
import type { Client, AdCost, InsertInvoice, InsertInvoiceItem, InvoiceWithDetails } from "@shared/schema";
import { platforms, itemTypes } from "@shared/schema";
import { format } from "@/lib/date";
import { subDays, startOfMonth, endOfMonth } from "date-fns";
import { cn } from "@/lib/utils";
import { SiFacebook, SiGoogle, SiLinkedin, SiYoutube } from "react-icons/si";
import { formatCurrency } from "@/lib/currency";

const platformIcons: Record<string, typeof SiFacebook> = {
  Facebook: SiFacebook,
  Google: SiGoogle,
  LinkedIn: SiLinkedin,
  YouTube: SiYoutube,
};

interface AdditionalItem {
  id: string;
  itemType: string;
  description: string;
  amount: number;
  actualCost: number;
}

export default function InvoiceCreatePage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [invoiceDate, setInvoiceDate] = useState<Date>(new Date());
  const [periodStart, setPeriodStart] = useState<Date>(subDays(new Date(), 6));
  const [periodEnd, setPeriodEnd] = useState<Date>(new Date());
  const [selectedAdCostIds, setSelectedAdCostIds] = useState<Set<string>>(new Set());
  const [additionalItems, setAdditionalItems] = useState<AdditionalItem[]>([]);
  const [notes, setNotes] = useState("");

  const [fbDollarRate, setFbDollarRate] = useState(122);
  const [supplierDollarRate, setSupplierDollarRate] = useState(128);
  const [bkashFeePercent, setBkashFeePercent] = useState(1.8);
  const [includeBkashFee, setIncludeBkashFee] = useState(true);
  const [markupPercent, setMarkupPercent] = useState(20);
  const [vatPercent, setVatPercent] = useState(0);
  const [includePreviousDue, setIncludePreviousDue] = useState<boolean>(true);
  const [previousDueAmount, setPreviousDueAmount] = useState<number>(0);

  const [datePickerOpen, setDatePickerOpen] = useState<string | null>(null);

  // Pre-fill rates/fees from Settings → New Invoice Defaults (once, when loaded)
  const appSettings = useAppSettings();
  const [settingsDefaultsApplied, setSettingsDefaultsApplied] = useState(false);
  useEffect(() => {
    if (!appSettings.data || settingsDefaultsApplied) return;
    setFbDollarRate(appSettings.getNumber("defaultFbDollarRate"));
    setSupplierDollarRate(appSettings.getNumber("defaultSupplierDollarRate"));
    setBkashFeePercent(appSettings.getNumber("defaultBkashFeePercent"));
    setIncludeBkashFee(appSettings.getBool("defaultIncludeBkashFee"));
    setSettingsDefaultsApplied(true);
  }, [appSettings.data, settingsDefaultsApplied]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: allAdCosts } = useQuery<AdCost[]>({
    queryKey: ["/api/ad-costs"],
  });

  const { data: allInvoices } = useQuery<InvoiceWithDetails[]>({
    queryKey: ["/api/invoices"],
  });

  const clientDuesMap = useMemo(() => computeClientDues(allInvoices), [allInvoices]);
  const {
    itemTypesList,
    customTypes,
    getTypeMeta,
    addItemType,
    deleteItemType,
    isAdding: isAddingType,
    isDeleting: isDeletingType,
  } = useInvoiceItemTypes(allInvoices);
  const [manageTypesOpen, setManageTypesOpen] = useState(false);
  const [pendingTypeTargetItemId, setPendingTypeTargetItemId] = useState<string | null>(null);

  const selectedClient = clients?.find((c) => c.id === selectedClientId);

  const clientInvoices = useMemo(() => {
    if (!allInvoices || !selectedClientId) return [];
    return allInvoices
      .filter((inv) => inv.clientId === selectedClientId)
      .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate));
  }, [allInvoices, selectedClientId]);

  const latestInvoice = clientInvoices[0] || null;
  const clientPreviousDue = latestInvoice ? Number(latestInvoice.dueAmount || 0) : 0;

  // DEBUGGING: Capture why costs are being filtered
  const debugInfo = useMemo(() => {
    if (!allAdCosts) return "Loading...";
    if (!selectedClientId) return "No client selected";

    const startDate = format(periodStart, "yyyy-MM-dd");
    const endDate = format(periodEnd, "yyyy-MM-dd");

    const logs = allAdCosts.map(cost => {
      if (cost.clientId !== selectedClientId) return null; // Ignore other clients
      const costDate = cost.date;
      const isDateMatch = costDate >= startDate && costDate <= endDate;
      const isInvoiced = cost.invoiced;

      const status = (!isInvoiced && isDateMatch) ? "MATCH" : "REJECTED";
      const reason = isInvoiced ? "Invoiced" : (!isDateMatch ? `Date Mismatch (${costDate} vs ${startDate}-${endDate})` : "OK");

      return {
        id: cost.id.substr(0, 4),
        date: costDate,
        invoiced: isInvoiced,
        status,
        reason
      };
    }).filter(Boolean); // Filter out nulls (other clients)

    return {
      period: `${startDate} to ${endDate}`,
      totalRelevantCosts: logs.length,
      costs: logs
    };
  }, [allAdCosts, selectedClientId, periodStart, periodEnd]);

  const availableAdCosts = useMemo(() => {
    if (!allAdCosts || !selectedClientId) return [];
    // Filter ad costs based on selected client and date range
    return allAdCosts.filter((cost) => {
      if (cost.clientId !== selectedClientId) return false;
      if (cost.invoiced) return false;

      // Strict date filtering
      if (!periodStart || !periodEnd) return false;

      // Normalize filtering by comparing "YYYY-MM-DD" strings to avoid timezone/time issues
      const costDate = cost.date; // already YYYY-MM-DD from DB
      // Use our fixed timezone-aware format for start/end
      const startDate = format(periodStart, "yyyy-MM-dd");
      const endDate = format(periodEnd, "yyyy-MM-dd");

      return costDate >= startDate && costDate <= endDate;
    });
  }, [allAdCosts, selectedClientId, periodStart, periodEnd]);

  const selectedAdCosts = availableAdCosts.filter((c) => selectedAdCostIds.has(c.id));
  const totalAdSpend = selectedAdCosts.reduce((sum, c) => sum + c.spendBdt, 0);

  const nonPreviousDueItems = additionalItems.filter((i) => i.itemType !== "PreviousDue");
  const previousDueItems = additionalItems.filter((i) => i.itemType === "PreviousDue");

  const totalNewAdditionalAmount = nonPreviousDueItems.reduce((sum, item) => sum + item.amount, 0);
  const totalPreviousDueAmount = previousDueItems.reduce((sum, item) => sum + item.amount, 0);
  const totalAdditionalItems = additionalItems.reduce((sum, item) => sum + item.amount, 0);
  const totalAdditionalActualCost = additionalItems.reduce((sum, item) => sum + (item.actualCost || 0), 0);

  const adCostWithMarkup = totalAdSpend * (1 + markupPercent / 100);
  // VAT applies only to new charges (not to previously taxed dues!)
  const newChargesSubtotal = adCostWithMarkup + totalNewAdditionalAmount;
  const vatAmount = newChargesSubtotal * (vatPercent / 100);
  const subtotal = newChargesSubtotal + totalPreviousDueAmount;
  const bkashFee = includeBkashFee ? subtotal * (bkashFeePercent / 100) : 0;
  const totalAmount = subtotal + vatAmount + (includeBkashFee ? bkashFee : 0);

  const usdSpend = totalAdSpend / fbDollarRate;
  const supplierPayment = usdSpend * supplierDollarRate;

  // Profit excludes carried-forward previous dues
  const netProfit = (totalAmount - totalPreviousDueAmount) - supplierPayment - totalAdditionalActualCost - bkashFee;

  const handleClientChange = (clientId: string) => {
    setSelectedClientId(clientId);
    setSelectedAdCostIds(new Set());
    const client = clients?.find((c) => c.id === clientId);
    if (client) {
      setMarkupPercent(client.defaultMarkupPercent);
      setVatPercent(client.defaultVatPercent || 0);
    }

    const clientInvs = (allInvoices || [])
      .filter((inv) => inv.clientId === clientId)
      .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate));
    const latest = clientInvs[0];
    const prevDue = latest ? Number(latest.dueAmount || 0) : 0;
    setPreviousDueAmount(prevDue);

    if (prevDue > 0) {
      setIncludePreviousDue(true);
      setAdditionalItems((current) => {
        const withoutOld = current.filter((it) => it.itemType !== "PreviousDue");
        return [
          ...withoutOld,
          {
            id: crypto.randomUUID(),
            itemType: "PreviousDue",
            description: `Previous Due Balance (${latest.invoiceNumber})`,
            amount: prevDue,
            actualCost: 0,
          },
        ];
      });
    } else {
      setIncludePreviousDue(false);
      setAdditionalItems((current) => current.filter((it) => it.itemType !== "PreviousDue"));
    }
  };

  const toggleIncludePreviousDue = (checked: boolean) => {
    setIncludePreviousDue(checked);
    if (checked) {
      setAdditionalItems((current) => {
        const hasIt = current.some((it) => it.itemType === "PreviousDue");
        if (hasIt) return current;
        return [
          ...current,
          {
            id: crypto.randomUUID(),
            itemType: "PreviousDue",
            description: latestInvoice ? `Previous Due Balance (${latestInvoice.invoiceNumber})` : "Previous Due Balance",
            amount: previousDueAmount,
            actualCost: 0,
          },
        ];
      });
    } else {
      setAdditionalItems((current) => current.filter((it) => it.itemType !== "PreviousDue"));
    }
  };

  const toggleAdCost = (id: string) => {
    const newSet = new Set(selectedAdCostIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedAdCostIds(newSet);
  };

  const selectAllAdCosts = () => {
    if (selectedAdCostIds.size === availableAdCosts.length) {
      setSelectedAdCostIds(new Set());
    } else {
      setSelectedAdCostIds(new Set(availableAdCosts.map((c) => c.id)));
    }
  };

  const addAdditionalItem = () => {
    setAdditionalItems([
      ...additionalItems,
      { id: crypto.randomUUID(), itemType: "Salary", description: "", amount: 0, actualCost: 0 },
    ]);
  };

  const updateAdditionalItem = (id: string, field: keyof AdditionalItem, value: any) => {
    if (field === "itemType" && value === "__add_new_type__") {
      setPendingTypeTargetItemId(id);
      setManageTypesOpen(true);
      return;
    }

    setAdditionalItems(
      additionalItems.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          if (field === "itemType") {
            const meta = getTypeMeta(value);
            if (meta?.defaultAmount && updated.amount === 0) {
              updated.amount = meta.defaultAmount;
            }
            const costMode = meta?.costMode ?? (value === "Salary" || value === "PreviousDue" ? "zero" : "match");
            updated.actualCost = costMode === "zero" ? 0 : updated.amount;
          }
          if (field === "amount") {
            const meta = getTypeMeta(item.itemType);
            const costMode = meta?.costMode ?? (item.itemType === "Salary" || item.itemType === "PreviousDue" ? "zero" : "match");
            if (costMode === "match" && item.actualCost === item.amount) {
              updated.actualCost = value;
            }
          }

          return updated;
        }
        return item;
      })
    );
  };

  const removeAdditionalItem = (id: string) => {
    const itemToRemove = additionalItems.find((item) => item.id === id);
    if (itemToRemove?.itemType === "PreviousDue") {
      setIncludePreviousDue(false);
    }
    setAdditionalItems(additionalItems.filter((item) => item.id !== id));
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const prefix = (appSettings.get("invoicePrefix") || "INV").replace(/\s+/g, "");
      const invoiceNumber = `${prefix}-${format(new Date(), "yyyyMMdd")}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;

      const invoiceData: InsertInvoice = {
        invoiceNumber,
        clientId: selectedClientId,
        invoiceDate: format(invoiceDate, "yyyy-MM-dd"),
        periodStart: format(periodStart, "yyyy-MM-dd"),
        periodEnd: format(periodEnd, "yyyy-MM-dd"),
        status: "Pending",
        fbDollarRate,
        supplierDollarRate,
        bkashFeePercent,
        includeBkashFee,
        markupPercent,
        vatPercent,
        notes,
      };

      const items: Omit<InsertInvoiceItem, "invoiceId">[] = [];

      selectedAdCosts.forEach((cost) => {
        items.push({
          itemType: "AdCost",
          description: `${cost.platform} Ad - ${cost.campaignName || "Campaign"}`,
          platform: cost.platform,
          date: cost.date,
          adCostId: cost.id,
          actualCost: cost.spendBdt,
          amount: cost.spendBdt * (1 + markupPercent / 100),
        });
      });

      additionalItems.forEach((item) => {
        // Use description or fallback to Item Type, so we don't skip valid costs just because of empty desc
        const finalDescription = item.description || item.itemType;

        if (item.amount > 0) {
          items.push({
            itemType: item.itemType,
            description: finalDescription,
            actualCost: item.actualCost || 0,
            amount: item.amount,
          });
        }
      });

      return apiRequest("POST", "/api/invoices", {
        invoice: invoiceData,
        items,
        adCostIds: Array.from(selectedAdCostIds),
        previousInvoiceId: latestInvoice?.id || null,
      });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ad-costs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/metrics"] });
      toast({
        title: "Invoice created",
        description: "The invoice has been generated successfully.",
      });
      navigate(`/invoices/${data.id}`);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });


  const PlatformIcon = ({ platform }: { platform: string }) => {
    const Icon = platformIcons[platform];
    if (Icon) return <Icon className="h-4 w-4" />;
    return null;
  };

  const canCreate =
    selectedClientId && (selectedAdCostIds.size > 0 || additionalItems.some((i) => i.amount > 0));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon"
        aria-label="Back to invoices" onClick={() => navigate("/invoices")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-page-title">
            Create Invoice
          </h1>
          <p className="text-muted-foreground mt-1">
            Generate a new invoice for your client
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Invoice Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Client *</Label>
                  <SearchableClientSelect
                    clients={clients}
                    value={selectedClientId}
                    onValueChange={handleClientChange}
                    placeholder="Select a client"
                    duesMap={clientDuesMap}
                    data-testid="select-client"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Invoice Date</Label>
                  <Popover
                    open={datePickerOpen === "invoice"}
                    onOpenChange={(open) => setDatePickerOpen(open ? "invoice" : null)}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                        data-testid="button-invoice-date"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {format(invoiceDate, "MMM d, yyyy")}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={invoiceDate}
                        onSelect={(date) => {
                          if (date) {
                            setInvoiceDate(date);
                            setDatePickerOpen(null);
                          }
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                {selectedClientId && (
                  <div
                    className={cn(
                      "col-span-full p-3.5 rounded-lg border flex items-center justify-between gap-3 flex-wrap",
                      clientPreviousDue > 0
                        ? "bg-amber-500/10 border-amber-500/30 text-amber-950 dark:text-amber-200"
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-950 dark:text-emerald-200"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      {clientPreviousDue > 0 ? (
                        <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <div>
                        <div className="text-sm font-semibold">
                          {clientPreviousDue > 0 ? (
                            <>
                              Previous Outstanding Due:{" "}
                              <span className="font-mono font-bold text-base text-rose-600 dark:text-rose-400">
                                {formatCurrency(clientPreviousDue)}
                              </span>
                            </>
                          ) : (
                            <>All previous dues are cleared (৳0 Due)</>
                          )}
                        </div>
                        {latestInvoice && (
                          <div className="text-xs text-muted-foreground mt-0.5">
                            From latest invoice {latestInvoice.invoiceNumber} ({format(new Date(latestInvoice.invoiceDate), "MMM d, yyyy")})
                          </div>
                        )}
                      </div>
                    </div>

                    {clientPreviousDue > 0 && (
                      <div className="flex items-center space-x-2 bg-background/80 px-3 py-1.5 rounded-md border shadow-xs">
                        <Checkbox
                          id="includePreviousDue"
                          checked={includePreviousDue}
                          onCheckedChange={(checked) => toggleIncludePreviousDue(!!checked)}
                        />
                        <label
                          htmlFor="includePreviousDue"
                          className="text-xs font-medium cursor-pointer"
                        >
                          Include Previous Due in this Invoice
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Period Start</Label>
                  <Popover
                    open={datePickerOpen === "start"}
                    onOpenChange={(open) => setDatePickerOpen(open ? "start" : null)}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                        data-testid="button-period-start"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {format(periodStart, "MMM d, yyyy")}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={periodStart}
                        onSelect={(date) => {
                          if (date) {
                            setPeriodStart(date);
                            setDatePickerOpen(null);
                          }
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label>Period End</Label>
                  <Popover
                    open={datePickerOpen === "end"}
                    onOpenChange={(open) => setDatePickerOpen(open ? "end" : null)}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                        data-testid="button-period-end"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {format(periodEnd, "MMM d, yyyy")}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={periodEnd}
                        onSelect={(date) => {
                          if (date) {
                            setPeriodEnd(date);
                            setDatePickerOpen(null);
                          }
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="flex gap-2 flex-wrap">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPeriodStart(subDays(new Date(), 2));
                    setPeriodEnd(new Date());
                  }}
                >
                  Last 3 Days
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPeriodStart(subDays(new Date(), 3));
                    setPeriodEnd(new Date());
                  }}
                >
                  Last 4 Days
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPeriodStart(subDays(new Date(), 6));
                    setPeriodEnd(new Date());
                  }}
                >
                  Last 7 Days
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPeriodStart(startOfMonth(new Date()));
                    setPeriodEnd(endOfMonth(new Date()));
                  }}
                >
                  This Month
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-lg">Ad Costs</CardTitle>
              {availableAdCosts.length > 0 && (
                <Button variant="outline" size="sm" onClick={selectAllAdCosts}>
                  {selectedAdCostIds.size === availableAdCosts.length
                    ? "Deselect All"
                    : "Select All"}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {!selectedClientId ? (
                <div className="text-center py-8 text-muted-foreground">
                  Please select a client first
                </div>
              ) : availableAdCosts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No uninvoiced ad costs found for this period
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[40px]"></TableHead>
                        <TableHead className="text-xs uppercase">Date</TableHead>
                        <TableHead className="text-xs uppercase">Platform</TableHead>
                        <TableHead className="text-xs uppercase">Campaign</TableHead>
                        <TableHead className="text-xs uppercase text-right">Spend</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {availableAdCosts.map((cost) => (
                        <TableRow key={cost.id}>
                          <TableCell>
                            <Checkbox
                              checked={selectedAdCostIds.has(cost.id)}
                              onCheckedChange={() => toggleAdCost(cost.id)}
                              data-testid={`checkbox-ad-cost-${cost.id}`}
                            />
                          </TableCell>
                          <TableCell className="font-mono text-sm">
                            {format(new Date(cost.date), "MMM d")}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <PlatformIcon platform={cost.platform} />
                              <span>{cost.platform}</span>
                            </div>
                          </TableCell>
                          <TableCell className="max-w-[150px] truncate">
                            {cost.campaignName || "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCurrency(cost.spendBdt)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-lg">Additional Items</CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPendingTypeTargetItemId(null);
                    setManageTypesOpen(true);
                  }}
                  data-testid="button-manage-invoice-item-types"
                >
                  <Tag className="h-4 w-4 mr-1" />
                  Manage / + New Type
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={addAdditionalItem}>
                  <Plus className="h-4 w-4 mr-1" />
                  Add Item
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {additionalItems.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground">
                  Add salary, service charges, adjustments, or custom item types
                </div>
              ) : (
                <div className="space-y-3">
                  {additionalItems.map((item) => (
                    <div key={item.id} className="flex items-start gap-3 flex-wrap sm:flex-nowrap">
                      <Select
                        value={item.itemType}
                        onValueChange={(v) => updateAdditionalItem(item.id, "itemType", v)}
                      >
                        <SelectTrigger className="w-[155px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {itemTypesList.map((t) => (
                            <SelectItem key={t.value} value={t.value}>
                              {t.label}
                            </SelectItem>
                          ))}
                          <Separator className="my-1" />
                          <SelectItem value="__add_new_type__" className="text-primary font-medium">
                            + Add New Item Type...
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        placeholder="Description"
                        value={item.description}
                        onChange={(e) =>
                          updateAdditionalItem(item.id, "description", e.target.value)
                        }
                        className="flex-1"
                      />

                      {/* Our Cost Field */}
                      <div className="relative w-[120px]">
                        <span className="absolute left-3 -top-2 bg-card px-1 text-[10px] text-muted-foreground">
                          Our Cost
                        </span>
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                          ৳
                        </span>
                        <Input
                          type="number"
                          min={0}
                          value={item.actualCost || 0}
                          onChange={(e) =>
                            updateAdditionalItem(
                              item.id,
                              "actualCost", // Update Our Cost
                              parseFloat(e.target.value) || 0
                            )
                          }
                          className="pl-8 font-mono"
                        />
                      </div>

                      {/* Billed Amount Field */}
                      <div className="relative w-[120px]">
                        <span className="absolute left-3 -top-2 bg-card px-1 text-[10px] text-muted-foreground">
                          Bill Client
                        </span>
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                          ৳
                        </span>
                        <Input
                          type="number"
                          min={0}
                          value={item.amount}
                          onChange={(e) =>
                            updateAdditionalItem(
                              item.id,
                              "amount",
                              parseFloat(e.target.value) || 0
                            )
                          }
                          className="pl-8 font-mono"
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove line item"
                        onClick={() => removeAdditionalItem(item.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Add notes for this invoice..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                data-testid="input-notes"
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Calculator className="h-4 w-4" />
                Rate Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>FB Dollar Rate ($1 = ৳)</Label>
                <Input
                  type="number"
                  min={1}
                  value={fbDollarRate}
                  onChange={(e) => setFbDollarRate(parseFloat(e.target.value) || 122)}
                  className="font-mono"
                  data-testid="input-fb-rate"
                />
              </div>
              <div className="space-y-2">
                <Label>Supplier Dollar Rate ($1 = ৳)</Label>
                <Input
                  type="number"
                  min={1}
                  value={supplierDollarRate}
                  onChange={(e) => setSupplierDollarRate(parseFloat(e.target.value) || 128)}
                  className="font-mono"
                  data-testid="input-supplier-rate"
                />
              </div>
              <div className="space-y-2">
                <Label>bKash Fee %</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    value={bkashFeePercent}
                    onChange={(e) => setBkashFeePercent(parseFloat(e.target.value) || 1.8)}
                    className="font-mono flex-1"
                    data-testid="input-bkash-fee"
                  />
                </div>
                <div className="flex items-center space-x-2 pt-1">
                  <Checkbox
                    id="includeBkashFee"
                    checked={includeBkashFee}
                    onCheckedChange={(checked) => setIncludeBkashFee(!!checked)}
                  />
                  <label
                    htmlFor="includeBkashFee"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Charge fee to client?
                  </label>
                </div>
              </div>
              <Separator />
              <div className="space-y-2">
                <Label>Markup %</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={markupPercent}
                  onChange={(e) => setMarkupPercent(parseFloat(e.target.value) || 0)}
                  className="font-mono"
                  data-testid="input-markup"
                />
              </div>
              <div className="space-y-2">
                <Label>VAT %</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={vatPercent}
                  onChange={(e) => setVatPercent(parseFloat(e.target.value) || 0)}
                  className="font-mono"
                  data-testid="input-vat"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Invoice Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Ad Costs ({selectedAdCostIds.size})</span>
                <span className="font-mono">{formatCurrency(totalAdSpend)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  Markup ({markupPercent}%)
                </span>
                <span className="font-mono">
                  {formatCurrency(totalAdSpend * (markupPercent / 100))}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Additional Items</span>
                <span className="font-mono">{formatCurrency(totalNewAdditionalAmount)}</span>
              </div>
              {totalPreviousDueAmount > 0 && (
                <div className="flex justify-between text-sm text-amber-600 dark:text-amber-400 font-medium">
                  <span>Previous Due Added</span>
                  <span className="font-mono">+{formatCurrency(totalPreviousDueAmount)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-mono">{formatCurrency(subtotal)}</span>
              </div>
              {vatPercent > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">VAT ({vatPercent}%)</span>
                  <span className="font-mono">{formatCurrency(vatAmount)}</span>
                </div>
              )}
              {includeBkashFee && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">bKash Fee ({bkashFeePercent}%)</span>
                  <span className="font-mono">{formatCurrency(bkashFee)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span className="font-mono text-lg" data-testid="text-total">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Profit Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">USD Spend</span>
                <span className="font-mono">${usdSpend.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Supplier Payment</span>
                <span className="font-mono">{formatCurrency(supplierPayment)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">bKash Fee</span>
                <span className="font-mono">{formatCurrency(bkashFee)}</span>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>Net Profit</span>
                <span
                  className={cn(
                    "font-mono text-lg",
                    netProfit >= 0 ? "text-chart-2" : "text-destructive"
                  )}
                  data-testid="text-profit"
                >
                  {formatCurrency(netProfit)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Button
            className="w-full"
            size="lg"
            disabled={!canCreate || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            data-testid="button-create-invoice"
          >
            <FileText className="h-4 w-4 mr-2" />
            {createMutation.isPending ? "Creating..." : "Create Invoice"}
          </Button>
        </div>
      </div>

      <ManageItemTypesDialog
        open={manageTypesOpen}
        onOpenChange={(open) => {
          setManageTypesOpen(open);
          if (!open) setPendingTypeTargetItemId(null);
        }}
        itemTypesList={itemTypesList}
        customTypes={customTypes}
        onAddItemType={addItemType}
        onDeleteItemType={deleteItemType}
        onSelectCreated={(created) => {
          if (pendingTypeTargetItemId) {
            setAdditionalItems((prev) =>
              prev.map((it) => {
                if (it.id !== pendingTypeTargetItemId) return it;
                const nextAmt = created.defaultAmount && it.amount === 0 ? created.defaultAmount : it.amount;
                return {
                  ...it,
                  itemType: created.value,
                  amount: nextAmt,
                  actualCost: created.costMode === "zero" ? 0 : nextAmt,
                };
              })
            );
            setPendingTypeTargetItemId(null);
            setManageTypesOpen(false);
          }
        }}
        isAdding={isAddingType}
        isDeleting={isDeletingType}
      />
    </div>
  );
}
