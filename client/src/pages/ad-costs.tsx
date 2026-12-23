import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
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
import { SearchableClientSelect } from "@/components/searchable-client-select";
import { BulkAdCostDialog } from "@/components/ad-costs/bulk-ad-cost-dialog";
import {
  SpendCurrencyToggle,
  UsdBdtRateField,
  usdToBdt,
  useSpendCurrency,
  useUsdBdtRate,
} from "@/components/ad-costs/spend-currency";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Plus,
  Search,
  DollarSign,
  CalendarIcon,
  CalendarRange,
  Pencil,
  Trash2,
  Copy,
  Check,
} from "lucide-react";
import type { AdCost, Client } from "@shared/schema";
import { adCostFormSchema, platforms } from "@shared/schema";
import { format } from "@/lib/date";
import { startOfMonth, endOfMonth, subMonths, addDays } from "date-fns";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { SiFacebook, SiGoogle, SiLinkedin, SiYoutube } from "react-icons/si";
import { formatCurrency } from "@/lib/currency";

type AdCostFormData = z.infer<typeof adCostFormSchema>;

const platformIcons: Record<string, typeof SiFacebook> = {
  Facebook: SiFacebook,
  Google: SiGoogle,
  LinkedIn: SiLinkedin,
  YouTube: SiYoutube,
};

const platformColors: Record<string, string> = {
  Facebook: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  Google: "bg-red-500/10 text-red-600 dark:text-red-400",
  LinkedIn: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  YouTube: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  Other: "bg-gray-500/10 text-gray-600 dark:text-gray-400",
};

const isCostInvoiced = (cost: AdCost) =>
  Boolean(cost.invoiced) && String(cost.invoiced) !== "0";

function AdCostForm({
  onSuccess,
  onCancel,
  clients,
  existingCampaigns = [],
  defaultValues,
  editingCost,
}: {
  onSuccess: () => void;
  onCancel: () => void;
  clients: Client[];
  existingCampaigns?: string[];
  defaultValues?: Partial<AdCostFormData>;
  editingCost?: AdCost;
}) {
  const { toast } = useToast();
  const isEditing = !!editingCost;
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [campaignSuggestionsOpen, setCampaignSuggestionsOpen] = useState(false);
  const [keepDetails, setKeepDetails] = useState(false);
  // Stored entries are in BDT, so editing starts in BDT mode.
  const [currency, setCurrency] = useSpendCurrency(isEditing ? "BDT" : undefined);
  const fx = useUsdBdtRate();
  const [usdAmount, setUsdAmount] = useState("");

  const form = useForm<AdCostFormData>({
    resolver: zodResolver(adCostFormSchema),
    defaultValues: {
      clientId: editingCost?.clientId || defaultValues?.clientId || "",
      date: editingCost?.date || defaultValues?.date || format(new Date(), "yyyy-MM-dd"),
      platform: (editingCost?.platform as any) || defaultValues?.platform || "Facebook",
      campaignName: editingCost?.campaignName || defaultValues?.campaignName || "",
      spendBdt:
        editingCost !== undefined
          ? Number(editingCost.spendBdt || 0)
          : defaultValues?.spendBdt || 0,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: AdCostFormData) => {
      if (isEditing && editingCost) {
        return apiRequest("PATCH", `/api/ad-costs/${editingCost.id}`, data);
      }
      return apiRequest("POST", "/api/ad-costs", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ad-costs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      toast({
        title: isEditing ? "Ad cost updated" : "Ad cost added",
        description: isEditing
          ? "The ad cost entry has been updated."
          : "The ad cost entry has been saved.",
      });

      if (!isEditing && keepDetails) {
        const currentValues = form.getValues();
        const nextDate = addDays(new Date(`${currentValues.date}T00:00:00`), 1);
        const yyyy = nextDate.getFullYear();
        const mm = String(nextDate.getMonth() + 1).padStart(2, "0");
        const dd = String(nextDate.getDate()).padStart(2, "0");
        form.setValue("date", `${yyyy}-${mm}-${dd}`);
      } else {
        onSuccess();
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // In USD mode the BDT field is derived: USD amount × rate.
  useEffect(() => {
    if (currency !== "USD") return;
    const usd = parseFloat(usdAmount);
    const bdt = Number.isFinite(usd) && fx.rate !== null ? usdToBdt(usd, fx.rate) : 0;
    form.setValue("spendBdt", bdt, { shouldValidate: form.formState.isSubmitted });
  }, [currency, usdAmount, fx.rate, form]);

  const onSubmit = (data: AdCostFormData) => {
    if (currency === "USD" && fx.rate === null) {
      toast({
        title: "Exchange rate needed",
        description: "Wait for the live rate to load, or enter a USD → BDT rate.",
        variant: "destructive",
      });
      return;
    }
    mutation.mutate(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="clientId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Client *</FormLabel>
              <FormControl>
                <SearchableClientSelect
                  clients={clients}
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Select a client"
                  data-testid="select-client"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date *</FormLabel>
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                        data-testid="button-date-picker"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {field.value
                          ? format(new Date(field.value), "MMM d, yyyy")
                          : "Pick a date"}
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value ? new Date(`${field.value}T00:00:00`) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          const yyyy = date.getFullYear();
                          const mm = String(date.getMonth() + 1).padStart(2, "0");
                          const dd = String(date.getDate()).padStart(2, "0");
                          field.onChange(`${yyyy}-${mm}-${dd}`);
                          setCalendarOpen(false);
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="platform"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Platform *</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid="select-platform">
                      <SelectValue placeholder="Select platform" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {platforms.map((platform) => (
                      <SelectItem key={platform} value={platform}>
                        {platform}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="campaignName"
          render={({ field }) => (
            <FormItem className="flex flex-col relative">
              <FormLabel>Campaign Name</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    placeholder="e.g., Brand Awareness Q4"
                    {...field}
                    value={field.value || ""}
                    autoComplete="off"
                    onFocus={() => {
                      if (existingCampaigns.length > 0) setCampaignSuggestionsOpen(true);
                    }}
                    onBlur={() => {
                      setTimeout(() => setCampaignSuggestionsOpen(false), 200);
                    }}
                    onChange={(e) => {
                      field.onChange(e);
                      if (existingCampaigns.length > 0) setCampaignSuggestionsOpen(true);
                    }}
                    data-testid="input-campaign-name"
                  />
                  {campaignSuggestionsOpen && existingCampaigns.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-popover text-popover-foreground rounded-md border shadow-md max-h-[200px] overflow-auto">
                      {existingCampaigns
                        .filter((c) => c.toLowerCase().includes((field.value || "").toLowerCase()))
                        .slice(0, 5)
                        .map((campaign) => (
                          <div
                            key={campaign}
                            className={cn(
                              "flex items-center px-2 py-1.5 text-sm cursor-pointer hover:bg-accent hover:text-accent-foreground",
                              campaign === field.value && "bg-accent"
                            )}
                            onMouseDown={(e) => {
                              e.preventDefault();
                            }}
                            onClick={() => {
                              field.onChange(campaign);
                              setCampaignSuggestionsOpen(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                campaign === field.value ? "opacity-100" : "opacity-0"
                              )}
                            />
                            {campaign}
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">Spend Currency</span>
          <SpendCurrencyToggle value={currency} onChange={setCurrency} />
        </div>

        {currency === "USD" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="spend-usd">Spend Amount (USD) *</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  $
                </span>
                <Input
                  id="spend-usd"
                  type="number"
                  min={0}
                  step={0.01}
                  inputMode="decimal"
                  placeholder="0.00"
                  className="pl-8 font-mono"
                  value={usdAmount}
                  onChange={(e) => setUsdAmount(e.target.value)}
                  data-testid="input-spend-usd"
                />
              </div>
            </div>
            <UsdBdtRateField fx={fx} />
          </div>
        )}

        <FormField
          control={form.control}
          name="spendBdt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {currency === "USD" ? "Converted Amount (BDT)" : "Spend Amount (BDT) *"}
              </FormLabel>
              <FormControl>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    ৳
                  </span>
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    className={cn("pl-8 font-mono", currency === "USD" && "bg-muted/50")}
                    {...field}
                    readOnly={currency === "USD"}
                    tabIndex={currency === "USD" ? -1 : undefined}
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    data-testid="input-spend-amount"
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {!isEditing && (
          <div className="flex items-center space-x-2 pb-2">
            <Checkbox
              id="keepDetails"
              checked={keepDetails}
              onCheckedChange={(c) => setKeepDetails(c === true)}
            />
            <label
              htmlFor="keepDetails"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              Keep details for next entry (Date +1 day)
            </label>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Close
          </Button>
          <Button type="submit" disabled={mutation.isPending} data-testid="button-save-ad-cost">
            {mutation.isPending
              ? "Saving..."
              : isEditing
              ? "Save Changes"
              : keepDetails
              ? "Save & Next"
              : "Save"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

export default function AdCostsPage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<AdCostFormData> | undefined>(undefined);
  const [editingCost, setEditingCost] = useState<AdCost | undefined>(undefined);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClient, setSelectedClient] = useState<string>("all");
  const [selectedPlatform, setSelectedPlatform] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "invoiced">("all");
  const [dateFrom, setDateFrom] = useState<string>(() =>
    format(startOfMonth(new Date()), "yyyy-MM-dd")
  );
  const [dateTo, setDateTo] = useState<string>(() =>
    format(endOfMonth(new Date()), "yyyy-MM-dd")
  );
  const { toast } = useToast();

  const { data: adCosts, isLoading } = useQuery<AdCost[]>({
    queryKey: ["/api/ad-costs"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/ad-costs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ad-costs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      toast({
        title: "Ad cost deleted",
        description: "The entry has been removed.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Extract unique campaign names for suggestions
  const uniqueCampaigns = useMemo(() => {
    if (!adCosts) return [];
    const campaigns = new Set<string>();
    adCosts.forEach((cost) => {
      if (cost.campaignName) campaigns.add(cost.campaignName);
    });
    return Array.from(campaigns);
  }, [adCosts]);

  const handleEdit = (cost: AdCost) => {
    if (isCostInvoiced(cost)) return;
    setEditingCost(cost);
    setFormData(undefined);
    setDialogOpen(true);
  };

  const handleDuplicate = (cost: AdCost) => {
    setEditingCost(undefined);
    setFormData({
      clientId: cost.clientId,
      date: format(new Date(), "yyyy-MM-dd"),
      platform: cost.platform as any,
      campaignName: cost.campaignName || "",
      spendBdt: Number(cost.spendBdt || 0),
    });
    setDialogOpen(true);
  };

  const openNewDialog = () => {
    setEditingCost(undefined);
    setFormData(
      selectedClient !== "all" ? { clientId: selectedClient } : undefined
    );
    setDialogOpen(true);
  };

  const filteredAdCosts = adCosts?.filter((cost) => {
    const matchesFrom = !dateFrom || cost.date >= dateFrom;
    const matchesTo = !dateTo || cost.date <= dateTo;
    const matchesClient = selectedClient === "all" || cost.clientId === selectedClient;
    const matchesPlatform = selectedPlatform === "all" || cost.platform === selectedPlatform;
    const invoiced = isCostInvoiced(cost);
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "invoiced" && invoiced) ||
      (statusFilter === "pending" && !invoiced);
    const matchesSearch =
      !searchQuery ||
      cost.campaignName?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFrom && matchesTo && matchesClient && matchesPlatform && matchesStatus && matchesSearch;
  });

  const totalSpend =
    filteredAdCosts?.reduce((sum, cost) => sum + Number(cost.spendBdt || 0), 0) || 0;

  const getClientName = (clientId: string) => {
    return clients?.find((c) => c.id === clientId)?.companyName || "Unknown";
  };

  const PlatformIcon = ({ platform }: { platform: string }) => {
    const Icon = platformIcons[platform];
    if (Icon) {
      return <Icon className="h-4 w-4" />;
    }
    return <DollarSign className="h-4 w-4" />;
  };

  return (
    <div className="p-4 sm:p-6 pb-24 md:pb-6 space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-page-title">
            Ad Costs
          </h1>
          <p className="text-muted-foreground mt-1">
            Track daily advertising spend across platforms
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="outline"
            onClick={() => setBulkDialogOpen(true)}
            data-testid="button-bulk-ad-cost"
          >
            <CalendarRange className="h-4 w-4 mr-2" />
            Bulk Dates Entry
          </Button>
          <Dialog
            open={dialogOpen}
            onOpenChange={(open) => {
              setDialogOpen(open);
              if (!open) setEditingCost(undefined);
            }}
          >
            <DialogTrigger asChild>
              <Button data-testid="button-add-ad-cost" onClick={openNewDialog}>
                <Plus className="h-4 w-4 mr-2" />
                Add Ad Cost
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {editingCost
                    ? "Edit Ad Cost Entry"
                    : formData && formData.spendBdt !== undefined
                    ? "Duplicate Ad Cost"
                    : "Add Ad Cost Entry"}
                </DialogTitle>
              </DialogHeader>
              {clients && clients.length > 0 ? (
                <AdCostForm
                  key={editingCost?.id || "new"}
                  clients={clients}
                  existingCampaigns={uniqueCampaigns}
                  defaultValues={formData}
                  editingCost={editingCost}
                  onSuccess={() => {
                    setDialogOpen(false);
                    setEditingCost(undefined);
                  }}
                  onCancel={() => {
                    setDialogOpen(false);
                    setEditingCost(undefined);
                  }}
                />
              ) : (
                <div className="text-center py-6">
                  <p className="text-muted-foreground">
                    Please add a client first before entering ad costs.
                  </p>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {clients && clients.length > 0 && (
        <BulkAdCostDialog
          open={bulkDialogOpen}
          onOpenChange={setBulkDialogOpen}
          clients={clients}
          existingAdCosts={adCosts}
          existingCampaigns={uniqueCampaigns}
          defaultClientId={selectedClient !== "all" ? selectedClient : ""}
          onCreatedRange={(minD, maxD) => {
            if (dateFrom && minD < dateFrom) setDateFrom(minD);
            if (dateTo && maxD > dateTo) setDateTo(maxD);
          }}
        />
      )}

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search campaigns..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-campaigns"
                />
              </div>
              <SearchableClientSelect
                clients={clients}
                value={selectedClient}
                onValueChange={setSelectedClient}
                includeAllOption
                allOptionLabel="All Clients"
                allOptionValue="all"
                className="w-[200px]"
                data-testid="filter-client"
              />
              <Select value={selectedPlatform} onValueChange={setSelectedPlatform}>
                <SelectTrigger className="w-[145px]" data-testid="filter-platform">
                  <SelectValue placeholder="All Platforms" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Platforms</SelectItem>
                  {platforms.map((platform) => (
                    <SelectItem key={platform} value={platform}>
                      {platform}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as "all" | "pending" | "invoiced")}
              >
                <SelectTrigger className="w-[155px]" data-testid="filter-ad-cost-status">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending (Not Invoiced)</SelectItem>
                  <SelectItem value="invoiced">Invoiced</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-[140px] h-8 text-xs"
                aria-label="From date"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-[140px] h-8 text-xs"
                aria-label="To date"
              />
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  setDateFrom(format(startOfMonth(new Date()), "yyyy-MM-dd"));
                  setDateTo(format(endOfMonth(new Date()), "yyyy-MM-dd"));
                }}
                data-testid="button-this-month"
              >
                This Month
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  const prev = subMonths(new Date(), 1);
                  setDateFrom(format(startOfMonth(prev), "yyyy-MM-dd"));
                  setDateTo(format(endOfMonth(prev), "yyyy-MM-dd"));
                }}
                data-testid="button-last-month"
              >
                Last Month
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
              >
                All Time
              </Button>
              <div className="ml-auto flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Total:</span>
                <span className="font-mono font-semibold text-lg" data-testid="text-total-spend">
                  {formatCurrency(totalSpend)}
                </span>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                  <Skeleton className="h-8 w-24" />
                </div>
              ))}
            </div>
          ) : filteredAdCosts && filteredAdCosts.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs uppercase tracking-wider">Date</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">Client</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">Platform</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">Campaign</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-right">
                      Spend
                    </TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-center">
                      Status
                    </TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...filteredAdCosts]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((cost) => {
                      const invoiced = isCostInvoiced(cost);
                      return (
                        <TableRow key={cost.id} data-testid={`row-ad-cost-${cost.id}`}>
                          <TableCell className="font-mono text-sm">
                            {format(new Date(cost.date), "MMM d, yyyy")}
                          </TableCell>
                          <TableCell>{getClientName(cost.clientId)}</TableCell>
                          <TableCell>
                            <div
                              className={cn(
                                "inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-sm",
                                platformColors[cost.platform] || platformColors.Other
                              )}
                            >
                              <PlatformIcon platform={cost.platform} />
                              <span>{cost.platform}</span>
                            </div>
                          </TableCell>
                          <TableCell className="max-w-[200px] truncate">
                            {cost.campaignName || "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium">
                            {formatCurrency(Number(cost.spendBdt || 0))}
                          </TableCell>
                          <TableCell className="text-center">
                            {invoiced ? (
                              <Badge variant="secondary" className="text-xs">
                                Invoiced
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-xs">
                                Pending
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Edit ad cost entry"
                              onClick={() => handleEdit(cost)}
                              disabled={invoiced}
                              title={
                                invoiced
                                  ? "Cannot edit — already invoiced"
                                  : "Edit ad cost entry"
                              }
                              data-testid={`button-edit-ad-cost-${cost.id}`}
                              className="mr-0.5"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Duplicate ad cost entry"
                              onClick={() => handleDuplicate(cost)}
                              title="Duplicate Entry"
                              className="mr-0.5"
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete ad cost entry"
                              onClick={() => deleteMutation.mutate(cost.id)}
                              disabled={deleteMutation.isPending || invoiced}
                              title={
                                invoiced
                                  ? "Cannot delete — already invoiced"
                                  : "Delete ad cost entry"
                              }
                              data-testid={`button-delete-ad-cost-${cost.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12">
              <DollarSign className="h-12 w-12 mx-auto text-muted-foreground opacity-50" />
              <h3 className="mt-4 text-lg font-medium">No ad costs found</h3>
              <p className="text-muted-foreground mt-1">
                {searchQuery || selectedClient !== "all" || selectedPlatform !== "all" || statusFilter !== "all"
                  ? "Try adjusting your filters"
                  : "Start tracking your ad spend"}
              </p>
              {!searchQuery && selectedClient === "all" && selectedPlatform === "all" && statusFilter === "all" && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  <Button variant="outline" onClick={() => setBulkDialogOpen(true)}>
                    <CalendarRange className="h-4 w-4 mr-2" />
                    Bulk Dates Entry
                  </Button>
                  <Button onClick={openNewDialog}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Ad Cost
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
