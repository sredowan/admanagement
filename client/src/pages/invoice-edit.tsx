import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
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
import { useInvoiceItemTypes } from "@/lib/invoice-item-types";
import { useAppSettings } from "@/lib/settings";
import { ManageItemTypesDialog } from "@/components/invoices/manage-item-types-dialog";
import { SearchableClientSelect } from "@/components/searchable-client-select";
import {
    ArrowLeft,
    CalendarIcon,
    Plus,
    Trash2,
    Calculator,
    FileText,
    Tag,
} from "lucide-react";
import type { Client, AdCost, InsertInvoice, InsertInvoiceItem, InvoiceWithDetails } from "@shared/schema";
import { platforms, itemTypes } from "@shared/schema";
import { format } from "@/lib/date";
import { subDays, startOfMonth, endOfMonth, parseISO } from "date-fns";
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

export default function InvoiceEditPage() {
    const { id } = useParams<{ id: string }>();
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
    const [invoiceNumber, setInvoiceNumber] = useState("");

    const [datePickerOpen, setDatePickerOpen] = useState<string | null>(null);

    // Settings → New Invoice Defaults: used as fallbacks and by "Apply Settings rates"
    const appSettings = useAppSettings();
    const settingsFbRate = appSettings.getNumber("defaultFbDollarRate");
    const settingsSupplierRate = appSettings.getNumber("defaultSupplierDollarRate");
    const settingsBkashPercent = appSettings.getNumber("defaultBkashFeePercent");
    const settingsIncludeBkash = appSettings.getBool("defaultIncludeBkashFee");

    const applySettingsRates = () => {
        setFbDollarRate(settingsFbRate);
        setSupplierDollarRate(settingsSupplierRate);
        setBkashFeePercent(settingsBkashPercent);
        setIncludeBkashFee(settingsIncludeBkash);
        toast({ title: "Rates updated from Settings", description: "Save the invoice to keep them." });
    };

    // Fetch existing invoice
    const { data: invoice, isLoading: isLoadingInvoice } = useQuery<InvoiceWithDetails>({
        queryKey: ["/api/invoices", id],
    });

    const { data: clients } = useQuery<Client[]>({
        queryKey: ["/api/clients"],
    });

    const { data: allAdCosts } = useQuery<AdCost[]>({
        queryKey: ["/api/ad-costs"],
    });

    const {
        itemTypesList,
        customTypes,
        getTypeMeta,
        addItemType,
        deleteItemType,
        isAdding: isAddingType,
        isDeleting: isDeletingType,
    } = useInvoiceItemTypes(invoice ? [invoice] : undefined);
    const [manageTypesOpen, setManageTypesOpen] = useState(false);
    const [pendingTypeTargetItemId, setPendingTypeTargetItemId] = useState<string | null>(null);

    // Populate state from existing invoice
    useEffect(() => {
        if (invoice) {
            setInvoiceNumber(invoice.invoiceNumber);
            setSelectedClientId(invoice.clientId);
            setInvoiceDate(new Date(invoice.invoiceDate));
            setPeriodStart(new Date(invoice.periodStart));
            setPeriodEnd(new Date(invoice.periodEnd));
            setNotes(invoice.notes || "");

            setFbDollarRate(Number(invoice.fbDollarRate) || settingsFbRate);
            setSupplierDollarRate(Number(invoice.supplierDollarRate) || settingsSupplierRate);
            setBkashFeePercent(Number(invoice.bkashFeePercent ?? settingsBkashPercent));
            setIncludeBkashFee(
                Boolean(invoice.includeBkashFee) && String(invoice.includeBkashFee) !== "0"
            );
            setMarkupPercent(Number(invoice.markupPercent ?? 20));
            setVatPercent(Number(invoice.vatPercent ?? 0));

            // Populate Items
            const adCostItems = invoice.items?.filter(i => i.itemType === 'AdCost') || [];
            const otherItems = invoice.items?.filter(i => i.itemType !== 'AdCost') || [];

            const adCostIds = new Set<string>();
            adCostItems.forEach(item => {
                if (item.adCostId) {
                    adCostIds.add(item.adCostId);
                }
            });
            setSelectedAdCostIds(adCostIds);

            const mappedAdditionalItems: AdditionalItem[] = otherItems.map(item => ({
                id: crypto.randomUUID(),
                itemType: item.itemType,
                description: item.description,
                amount: Number(item.amount || 0),
                actualCost: Number(item.actualCost || 0)
            }));
            setAdditionalItems(mappedAdditionalItems);
        }
    }, [invoice]); // eslint-disable-line react-hooks/exhaustive-deps

    const selectedClient = clients?.find((c) => c.id === selectedClientId);

    const availableAdCosts = useMemo(() => {
        if (!allAdCosts || !selectedClientId) return [];
        const startStr = format(periodStart, "yyyy-MM-dd");
        const endStr = format(periodEnd, "yyyy-MM-dd");
        return allAdCosts.filter((cost) => {
            const isForThisClient = cost.clientId === selectedClientId;
            const isInDateRange = cost.date >= startStr && cost.date <= endStr;
            const isInvoiced = Boolean(cost.invoiced) && String(cost.invoiced) !== "0";
            const isAlreadyOnThisInvoice = cost.invoiceId === id;
            // Always show items already linked to this invoice, plus uninvoiced items in range
            return isForThisClient && (isAlreadyOnThisInvoice || (!isInvoiced && isInDateRange));
        });
    }, [allAdCosts, selectedClientId, periodStart, periodEnd, id]);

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
    // Must stay in step with invoice-create.tsx and the API, or re-saving an
    // invoice that carries a rolled-forward due re-taxes that due.
    const newChargesSubtotal = adCostWithMarkup + totalNewAdditionalAmount;
    const vatAmount = newChargesSubtotal * (vatPercent / 100);
    const subtotal = newChargesSubtotal + totalPreviousDueAmount;
    const bkashFee = includeBkashFee ? subtotal * (bkashFeePercent / 100) : 0;
    const totalAmount = subtotal + vatAmount + bkashFee;

    const usdSpend = totalAdSpend / fbDollarRate;
    const supplierPayment = usdSpend * supplierDollarRate;

    // Profit excludes carried-forward previous dues
    const netProfit = (totalAmount - totalPreviousDueAmount) - supplierPayment - totalAdditionalActualCost - bkashFee;

    const handleClientChange = (clientId: string) => {
        // changing client might clear ad costs
        if (clientId !== selectedClientId) {
            if (!confirm("Changing client will clear selected ad costs. Continue?")) return;
            setSelectedClientId(clientId);
            setSelectedAdCostIds(new Set());
            const client = clients?.find((c) => c.id === clientId);
            if (client) {
                setMarkupPercent(client.defaultMarkupPercent);
                setVatPercent(client.defaultVatPercent || 0);
            }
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
        setAdditionalItems(additionalItems.filter((item) => item.id !== id));
    };

    const updateMutation = useMutation({
        mutationFn: async () => {
            // Logic similar to create but PATCH/PUT
            const invoiceData: any = {
                clientId: selectedClientId,
                invoiceDate: format(invoiceDate, "yyyy-MM-dd"),
                periodStart: format(periodStart, "yyyy-MM-dd"),
                periodEnd: format(periodEnd, "yyyy-MM-dd"),
                status: invoice?.status || "Pending",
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

            // Using PATCH /api/invoices/:id but with extended payload support (needs Backend update)
            // Assuming we will implement full update logic in PATCH
            return apiRequest("PATCH", `/api/invoices/${id}`, {
                invoice: invoiceData,
                items,
                adCostIds: Array.from(selectedAdCostIds),
                fullUpdate: true // Signal to backend to do full robust update
            });
        },
        onSuccess: (data: any) => {
            queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
            queryClient.invalidateQueries({ queryKey: ["/api/invoices", id] });
            queryClient.invalidateQueries({ queryKey: ["/api/ad-costs"] });
            queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["/api/dashboard/metrics"] });
            toast({
                title: "Invoice Updated",
                description: "The invoice has been updated successfully.",
            });
            navigate(`/invoices/${id}`);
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

    const canSave =
        selectedClientId && (selectedAdCostIds.size > 0 || additionalItems.some((i) => i.amount > 0));

    if (isLoadingInvoice) return <div className="p-6">Loading...</div>;
    if (!invoice) return <div className="p-6">Invoice not found</div>;

    return (
        <div className="p-6 space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon"
                aria-label="Back to invoice" onClick={() => navigate(`/invoices/${id}`)}>
                    <ArrowLeft className="h-4 w-4" />
                </Button>
                <div>
                    <h1 className="text-3xl font-semibold">
                        Edit Invoice: {invoiceNumber}
                    </h1>
                    <p className="text-muted-foreground mt-1">
                        Modify invoice details and items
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
                                    No ad costs found for this period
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
                                                            "actualCost",
                                                            parseFloat(e.target.value) || 0
                                                        )
                                                    }
                                                    className="pl-8 font-mono"
                                                />
                                            </div>

                                            {/* Bill Client Field */}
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
                            />
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-6">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 gap-2">
                            <CardTitle className="text-lg flex items-center gap-2">
                                <Calculator className="h-4 w-4" />
                                Rate Settings
                            </CardTitle>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={applySettingsRates}
                                disabled={!appSettings.data}
                                title={`FB ৳${settingsFbRate} · Supplier ৳${settingsSupplierRate} · bKash ${settingsBkashPercent}%${settingsIncludeBkash ? " (charged)" : ""}`}
                                data-testid="button-apply-settings-rates"
                            >
                                Apply Settings rates
                            </Button>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label>FB Dollar Rate ($1 = ৳)</Label>
                                <Input
                                    type="number"
                                    min={1}
                                    value={fbDollarRate}
                                    onChange={(e) => setFbDollarRate(parseFloat(e.target.value) || settingsFbRate)}
                                    className="font-mono"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Supplier Dollar Rate ($1 = ৳)</Label>
                                <Input
                                    type="number"
                                    min={1}
                                    value={supplierDollarRate}
                                    onChange={(e) => setSupplierDollarRate(parseFloat(e.target.value) || settingsSupplierRate)}
                                    className="font-mono"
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
                                        onChange={(e) => setBkashFeePercent(parseFloat(e.target.value) || 0)}
                                        className="font-mono flex-1"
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
                                        className="text-sm font-medium leading-none"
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
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Previous Due (not taxed)</span>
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
                                <span className="font-mono text-lg">
                                    {formatCurrency(totalAmount)}
                                </span>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Profit Analysis</CardTitle>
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
                                >
                                    {formatCurrency(netProfit)}
                                </span>
                            </div>
                        </CardContent>
                    </Card>

                    <Button
                        className="w-full"
                        size="lg"
                        disabled={!canSave || updateMutation.isPending}
                        onClick={() => updateMutation.mutate()}
                    >
                        <FileText className="h-4 w-4 mr-2" />
                        {updateMutation.isPending ? "Saving..." : "Save Invoice"}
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
