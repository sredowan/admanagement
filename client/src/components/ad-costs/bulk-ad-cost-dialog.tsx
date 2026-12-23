import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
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
import { SearchableClientSelect } from "@/components/searchable-client-select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatCurrency } from "@/lib/currency";
import { format } from "@/lib/date";
import { addDays, differenceInCalendarDays, startOfMonth, subDays } from "date-fns";
import { platforms, type AdCost, type Client, type Platform } from "@shared/schema";
import {
  CalendarRange,
  Plus,
  Trash2,
  ClipboardPaste,
  Check,
  AlertTriangle,
  Wand2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SpendCurrencyToggle,
  UsdBdtRateField,
  usdToBdt,
  useSpendCurrency,
  useUsdBdtRate,
} from "@/components/ad-costs/spend-currency";

const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

interface BulkRow {
  id: string;
  date: string;
  /** Spend in the dialog's chosen currency (USD or BDT), as typed. */
  amount: string;
  campaignOverride?: string;
}

interface BulkAdCostDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: Client[];
  existingAdCosts?: AdCost[];
  existingCampaigns?: string[];
  defaultClientId?: string;
  onCreatedRange?: (minDate: string, maxDate: string) => void;
}

function buildRowsForRange(startStr: string, endStr: string, defaultSpend: string): BulkRow[] {
  if (!startStr || !endStr || startStr > endStr) return [];
  const start = new Date(`${startStr}T00:00:00`);
  const end = new Date(`${endStr}T00:00:00`);
  const days = differenceInCalendarDays(end, start);
  if (days < 0 || days > 92) return [];

  const rows: BulkRow[] = [];
  for (let i = 0; i <= days; i++) {
    const d = addDays(start, i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    rows.push({
      id: crypto.randomUUID(),
      date: `${yyyy}-${mm}-${dd}`,
      amount: defaultSpend,
    });
  }
  return rows;
}

export function BulkAdCostDialog({
  open,
  onOpenChange,
  clients,
  existingAdCosts = [],
  existingCampaigns = [],
  defaultClientId = "",
  onCreatedRange,
}: BulkAdCostDialogProps) {
  const { toast } = useToast();
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const weekAgoStr = format(subDays(new Date(), 6), "yyyy-MM-dd");

  const [clientId, setClientId] = useState<string>(defaultClientId);
  const [platform, setPlatform] = useState<Platform>("Facebook");
  const [campaignName, setCampaignName] = useState<string>("");
  const [campaignSuggestionsOpen, setCampaignSuggestionsOpen] = useState(false);

  const [rangeStart, setRangeStart] = useState<string>(weekAgoStr);
  const [rangeEnd, setRangeEnd] = useState<string>(todayStr);
  const [defaultDailySpend, setDefaultDailySpend] = useState<string>("");
  const [skipZeroRows, setSkipZeroRows] = useState<boolean>(true);

  const [currency, setCurrency] = useSpendCurrency();
  const fx = useUsdBdtRate();
  const symbol = currency === "USD" ? "$" : "৳";

  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);
  const [pasteText, setPasteText] = useState<string>("");

  const [rows, setRows] = useState<BulkRow[]>(() =>
    buildRowsForRange(weekAgoStr, todayStr, "")
  );

  // Set of already-logged keys to warn about potential duplicates
  const existingDateSet = useMemo(() => {
    const set = new Set<string>();
    const campKey = campaignName.trim().toLowerCase();
    for (const c of existingAdCosts) {
      if (c.clientId !== clientId) continue;
      if (c.platform !== platform) continue;
      if ((c.campaignName || "").trim().toLowerCase() === campKey) {
        set.add(c.date);
      }
    }
    return set;
  }, [existingAdCosts, clientId, platform, campaignName]);

  const handleGenerateRange = (start = rangeStart, end = rangeEnd) => {
    if (!start || !end) {
      toast({ title: "Select dates", description: "Choose both Start Date and End Date.", variant: "destructive" });
      return;
    }
    if (start > end) {
      toast({ title: "Invalid date range", description: "Start Date must be on or before End Date.", variant: "destructive" });
      return;
    }
    const diff = differenceInCalendarDays(new Date(`${end}T00:00:00`), new Date(`${start}T00:00:00`));
    if (diff > 92) {
      toast({ title: "Range too large", description: "Please generate at most 93 days at a time.", variant: "destructive" });
      return;
    }
    setRows(buildRowsForRange(start, end, defaultDailySpend));
  };

  const handleApplyDefaultSpendToAll = () => {
    if (!defaultDailySpend.trim()) return;
    setRows((prev) => prev.map((r) => ({ ...r, amount: defaultDailySpend })));
  };

  const handleApplyPaste = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    // Supports either:
    // 1. "YYYY-MM-DD, 1250" / "YYYY-MM-DD\t1250"
    // 2. Plain list of numbers ("1250\n980\n1400"), applied sequentially from rangeStart
    const parsedRows: BulkRow[] = [];
    const baseStart = new Date(`${(rangeStart || todayStr)}T00:00:00`);

    lines.forEach((line, idx) => {
      const dateMatch = line.match(/^(\d{4}-\d{2}-\d{2})[\s,\t;|]+([0-9.,]+)/);
      if (dateMatch) {
        const cleanNum = dateMatch[2].replace(/,/g, "");
        parsedRows.push({
          id: crypto.randomUUID(),
          date: dateMatch[1],
          amount: cleanNum,
        });
      } else {
        const numMatch = line.replace(/,/g, "").match(/([0-9]+(?:\.[0-9]+)?)/);
        if (numMatch) {
          const d = addDays(baseStart, idx);
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, "0");
          const dd = String(d.getDate()).padStart(2, "0");
          parsedRows.push({
            id: crypto.randomUUID(),
            date: `${yyyy}-${mm}-${dd}`,
            amount: numMatch[1],
          });
        }
      }
    });

    if (parsedRows.length === 0) {
      toast({
        title: "Could not parse values",
        description: "Paste one daily spend per line, or 'YYYY-MM-DD  amount' per line.",
        variant: "destructive",
      });
      return;
    }

    setRows(parsedRows);
    setPasteText("");
    setShowPasteBox(false);
    toast({
      title: "Rows populated",
      description: `Loaded ${parsedRows.length} date entries from pasted text.`,
    });
  };

  const addSingleRow = () => {
    const lastDate = rows.length > 0 ? rows[rows.length - 1].date : todayStr;
    const nextD = addDays(new Date(`${lastDate}T00:00:00`), 1);
    const yyyy = nextD.getFullYear();
    const mm = String(nextD.getMonth() + 1).padStart(2, "0");
    const dd = String(nextD.getDate()).padStart(2, "0");
    setRows((prev) => [
      ...prev,
      { id: crypto.randomUUID(), date: `${yyyy}-${mm}-${dd}`, amount: defaultDailySpend },
    ]);
  };

  const updateRow = (id: string, field: keyof BulkRow, val: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)));
  };

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const isUsd = currency === "USD";
  const rateMissing = isUsd && fx.rate === null;

  /** Typed row amount → BDT, or NaN when it can't be converted yet. */
  const toBdt = (amount: number) => {
    if (!isUsd) return amount;
    return fx.rate === null ? NaN : usdToBdt(amount, fx.rate);
  };

  const validEntries = useMemo(() => {
    return rows
      .map((r) => {
        const amount = parseFloat(r.amount);
        const typed = Number.isFinite(amount) ? amount : NaN;
        return {
          date: r.date,
          typedAmount: typed,
          spendBdt: toBdt(typed),
          campaignName: (r.campaignOverride ?? campaignName).trim(),
        };
      })
      .filter((e) => {
        if (!e.date || !Number.isFinite(e.spendBdt) || e.spendBdt < 0) return false;
        if (skipZeroRows && e.spendBdt === 0) return false;
        return true;
      });
    // toBdt depends only on isUsd and fx.rate
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, campaignName, skipZeroRows, isUsd, fx.rate]);

  const totalBulkSpend = useMemo(
    () => validEntries.reduce((sum, e) => sum + e.spendBdt, 0),
    [validEntries]
  );
  const totalBulkUsd = useMemo(
    () => validEntries.reduce((sum, e) => sum + e.typedAmount, 0),
    [validEntries]
  );

  const bulkMutation = useMutation({
    mutationFn: async () => {
      if (!clientId) throw new Error("Please select a client");
      if (validEntries.length === 0) {
        throw new Error("Enter at least one date with a spend amount greater than 0");
      }
      const payload = {
        entries: validEntries.map((e) => ({
          clientId,
          date: e.date,
          platform,
          campaignName: e.campaignName,
          spendBdt: e.spendBdt,
        })),
      };
      return apiRequest("POST", "/api/ad-costs", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ad-costs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      const dates = validEntries.map((e) => e.date).sort();
      if (dates.length > 0 && onCreatedRange) {
        onCreatedRange(dates[0], dates[dates.length - 1]);
      }
      toast({
        title: "Bulk ad costs saved",
        description: `Added ${validEntries.length} daily cost entries (${formatCurrency(totalBulkSpend)}).`,
      });
      onOpenChange(false);
    },
    onError: (err: any) => {
      toast({
        title: "Error saving bulk entries",
        description: err?.message || "Could not save ad costs.",
        variant: "destructive",
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <CalendarRange className="h-5 w-5 text-primary" />
            Bulk Dates Ad Cost Entry
          </DialogTitle>
          <DialogDescription className="text-xs">
            Enter daily ad spend across a date range or multiple dates at once for a client and campaign.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-y-auto pr-1">
          {/* Shared Client / Platform / Campaign */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg border bg-muted/20">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Client *</Label>
              <SearchableClientSelect
                clients={clients}
                value={clientId}
                onValueChange={setClientId}
                placeholder="Select a client"
                data-testid="bulk-select-client"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Platform *</Label>
              <Select value={platform} onValueChange={(v) => setPlatform(v as Platform)}>
                <SelectTrigger data-testid="bulk-select-platform">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {platforms.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 relative">
              <Label className="text-xs font-semibold">Campaign Name</Label>
              <Input
                placeholder="e.g. Lead Ad Dec"
                value={campaignName}
                autoComplete="off"
                onFocus={() => {
                  if (existingCampaigns.length > 0) setCampaignSuggestionsOpen(true);
                }}
                onBlur={() => setTimeout(() => setCampaignSuggestionsOpen(false), 180)}
                onChange={(e) => {
                  setCampaignName(e.target.value);
                  if (existingCampaigns.length > 0) setCampaignSuggestionsOpen(true);
                }}
                data-testid="bulk-input-campaign"
              />
              {campaignSuggestionsOpen && existingCampaigns.length > 0 && (
                <div className="absolute z-20 left-0 right-0 mt-1 bg-popover text-popover-foreground rounded-md border shadow-md max-h-[160px] overflow-auto">
                  {existingCampaigns
                    .filter((c) => c.toLowerCase().includes(campaignName.toLowerCase()))
                    .slice(0, 6)
                    .map((c) => (
                      <div
                        key={c}
                        className={cn(
                          "flex items-center px-2 py-1.5 text-xs cursor-pointer hover:bg-accent",
                          c === campaignName && "bg-accent"
                        )}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setCampaignName(c);
                          setCampaignSuggestionsOpen(false);
                        }}
                      >
                        <Check className={cn("mr-1.5 h-3.5 w-3.5", c === campaignName ? "opacity-100" : "opacity-0")} />
                        <span className="truncate">{c}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>

          {/* Spend currency + USD→BDT rate */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg border items-start">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Spend Currency</Label>
              <div>
                <SpendCurrencyToggle value={currency} onChange={setCurrency} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {currency === "USD" ? "Amounts below are in USD, saved as BDT." : "Amounts below are in BDT."}
              </p>
            </div>
            {currency === "USD" && (
              <div className="sm:col-span-2 sm:max-w-[260px]">
                <UsdBdtRateField fx={fx} id="bulk-usd-bdt-rate" compact />
              </div>
            )}
          </div>

          {/* Date Range Generator + Quick Paste */}
          <div className="p-3 rounded-lg border space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Generate Dates Range
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs px-2"
                  onClick={() => {
                    const s = format(subDays(new Date(), 6), "yyyy-MM-dd");
                    const e = todayStr;
                    setRangeStart(s);
                    setRangeEnd(e);
                    handleGenerateRange(s, e);
                  }}
                >
                  Last 7 Days
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs px-2"
                  onClick={() => {
                    const s = format(startOfMonth(new Date()), "yyyy-MM-dd");
                    const e = todayStr;
                    setRangeStart(s);
                    setRangeEnd(e);
                    handleGenerateRange(s, e);
                  }}
                >
                  Month to Date
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs px-2.5"
                  onClick={() => setShowPasteBox((v) => !v)}
                >
                  <ClipboardPaste className="h-3.5 w-3.5 mr-1" />
                  Paste Spends
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
              <div className="space-y-1">
                <Label htmlFor="bulk-start-date" className="text-xs">Start Date</Label>
                <Input
                  id="bulk-start-date"
                  type="date"
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  className="h-9 text-xs"
                  data-testid="bulk-input-start-date"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="bulk-end-date" className="text-xs">End Date</Label>
                <Input
                  id="bulk-end-date"
                  type="date"
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  className="h-9 text-xs"
                  data-testid="bulk-input-end-date"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="bulk-default-spend" className="text-xs">Default Daily Spend ({symbol})</Label>
                <div className="flex items-center gap-1">
                  <Input
                    id="bulk-default-spend"
                    type="number"
                    min={0}
                    step={0.01}
                    placeholder="Optional"
                    value={defaultDailySpend}
                    onChange={(e) => setDefaultDailySpend(e.target.value)}
                    className="h-9 font-mono text-xs"
                  />
                  {defaultDailySpend && rows.length > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-9 px-2 text-xs shrink-0"
                      onClick={handleApplyDefaultSpendToAll}
                      title="Fill all listed dates with this amount"
                    >
                      Fill All
                    </Button>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                className="h-9 text-xs"
                onClick={() => handleGenerateRange()}
                data-testid="button-generate-bulk-dates"
              >
                <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                Generate Date Rows
              </Button>
            </div>

            {showPasteBox && (
              <div className="pt-2 border-t space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Paste one spend amount per line (applied starting from {rangeStart || todayStr}), or <code>YYYY-MM-DD  1250</code> per line:
                </Label>
                <Textarea
                  rows={4}
                  placeholder={"950\n1020\n890\n1140"}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  className="font-mono text-xs"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowPasteBox(false)}>
                    Cancel
                  </Button>
                  <Button type="button" size="sm" onClick={handleApplyPaste}>
                    Apply Pasted Values
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Rows Table */}
          <div className="rounded-lg border overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-muted/40 border-b">
              <span className="text-xs font-semibold">
                Daily Entries ({rows.length} {rows.length === 1 ? "row" : "rows"})
              </span>
              <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={addSingleRow}>
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add Date Row
              </Button>
            </div>

            <div className="max-h-[300px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[170px] text-xs">Date</TableHead>
                    <TableHead className="text-xs">Spend Amount ({currency})</TableHead>
                    <TableHead className="text-xs hidden sm:table-cell">Status / Check</TableHead>
                    <TableHead className="w-[50px] text-right text-xs"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-6 text-xs text-muted-foreground">
                        Pick a date range above and click &ldquo;Generate Date Rows&rdquo;, or click &ldquo;Add Date Row&rdquo;.
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((row, index) => {
                      const alreadyLogged = clientId && existingDateSet.has(row.date);
                      return (
                        <TableRow key={row.id}>
                          <TableCell className="py-1.5">
                            <Input
                              type="date"
                              value={row.date}
                              onChange={(e) => updateRow(row.id, "date", e.target.value)}
                              className="h-8 text-xs font-mono"
                              data-testid={`bulk-row-date-${index}`}
                            />
                          </TableCell>
                          <TableCell className="py-1.5">
                            <div className="relative">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">
                                {symbol}
                              </span>
                              <Input
                                type="number"
                                min={0}
                                step={0.01}
                                placeholder="0.00"
                                value={row.amount}
                                onChange={(e) => updateRow(row.id, "amount", e.target.value)}
                                className="h-8 pl-6 font-mono text-xs"
                                data-testid={`bulk-row-spend-${index}`}
                              />
                            </div>
                          </TableCell>
                          <TableCell className="py-1.5 hidden sm:table-cell">
                            {alreadyLogged ? (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-400"
                              >
                                <AlertTriangle className="h-3 w-3 mr-1" />
                                Existing entry on date
                              </Badge>
                            ) : row.amount && parseFloat(row.amount) > 0 ? (
                              <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                {isUsd
                                  ? rateMissing
                                    ? "Needs rate"
                                    : `Ready · ${formatCurrency(toBdt(parseFloat(row.amount)))}`
                                  : "Ready"}
                              </span>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">
                                {skipZeroRows ? `Skipped (${symbol}0)` : `${symbol}0`}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="py-1.5 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              onClick={() => removeRow(row.id)}
                              aria-label="Remove date row"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="skipZeroRows"
                checked={skipZeroRows}
                onCheckedChange={(c) => setSkipZeroRows(c === true)}
              />
              <label htmlFor="skipZeroRows" className="text-xs font-medium cursor-pointer">
                Skip empty / {symbol}0 rows
              </label>
            </div>
            <div className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{validEntries.length}</span> entries • Total:{" "}
              <span className="font-mono font-bold text-foreground">{formatCurrency(totalBulkSpend)}</span>
              {isUsd && validEntries.length > 0 && (
                <span className="font-mono"> ({usdFormatter.format(totalBulkUsd)})</span>
              )}
              {rateMissing && (
                <span className="text-destructive"> · enter a USD → BDT rate</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={bulkMutation.isPending || !clientId || validEntries.length === 0}
              onClick={() => bulkMutation.mutate()}
              data-testid="button-save-bulk-ad-costs"
            >
              {bulkMutation.isPending
                ? "Saving..."
                : `Save ${validEntries.length} ${validEntries.length === 1 ? "Entry" : "Entries"}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
