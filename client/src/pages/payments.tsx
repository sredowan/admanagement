import { useState, useRef, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearch } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { SearchableClientSelect } from "@/components/searchable-client-select";
import {
  Plus,
  Search,
  CreditCard,
  CalendarIcon,
  Trash2,
  Wallet,
  Building,
  Smartphone,
  FileDown,
  X,
} from "lucide-react";
import html2pdf from "html2pdf.js";
import { PaymentsPdfDocument } from "@/components/payments/payments-pdf-document";
import type { Payment, Client, Invoice } from "@shared/schema";
import { paymentFormSchema, paymentMethods } from "@shared/schema";
import { format } from "@/lib/date";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/currency";

type PaymentFormData = z.infer<typeof paymentFormSchema>;

const methodIcons: Record<string, typeof Wallet> = {
  Cash: Wallet,
  bKash: Smartphone,
  "Financial Statement": Building,
};

function PaymentForm({
  onSuccess,
  onCancel,
  clients,
  invoices,
  defaultInvoiceId,
}: {
  onSuccess: () => void;
  onCancel: () => void;
  clients: Client[];
  invoices: Invoice[];
  defaultInvoiceId?: string;
}) {
  const { toast } = useToast();
  const [calendarOpen, setCalendarOpen] = useState(false);

  const defaultInvoice = defaultInvoiceId
    ? invoices.find((i) => i.id === defaultInvoiceId)
    : undefined;

  const form = useForm<PaymentFormData>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: {
      clientId: defaultInvoice?.clientId || "",
      invoiceId: defaultInvoiceId || "",
      date: format(new Date(), "yyyy-MM-dd"),
      amount: defaultInvoice?.dueAmount || 0,
      method: "bKash",
      notes: "",
    },
  });

  const selectedClientId = form.watch("clientId");
  const clientInvoices = invoices.filter(
    (i) => i.clientId === selectedClientId && i.status !== "Paid"
  );

  const mutation = useMutation({
    mutationFn: async (data: PaymentFormData) => {
      return apiRequest("POST", "/api/payments", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/metrics"] });
      toast({
        title: "Payment recorded",
        description: "The payment has been added successfully.",
      });
      onSuccess();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: PaymentFormData) => {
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
                  onValueChange={(value) => {
                    field.onChange(value);
                    form.setValue("invoiceId", "");
                  }}
                  placeholder="Select a client"
                  data-testid="select-client"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="invoiceId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Invoice (Optional)</FormLabel>
              <Select
                onValueChange={(val) => field.onChange(val === "_none" ? "" : val)}
                value={field.value || "_none"}
              >
                <FormControl>
                  <SelectTrigger data-testid="select-invoice">
                    <SelectValue placeholder="Link to invoice (optional)" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="_none">No specific invoice</SelectItem>
                  {clientInvoices.map((invoice) => (
                    <SelectItem key={invoice.id} value={invoice.id}>
                      {invoice.invoiceNumber} - Due:{" "}
                      {new Intl.NumberFormat("en-BD", {
                        style: "currency",
                        currency: "BDT",
                        minimumFractionDigits: 0,
                      }).format(invoice.dueAmount)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                <FormLabel>Payment Date *</FormLabel>
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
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
                      selected={field.value ? new Date(field.value) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          field.onChange(format(date, "yyyy-MM-dd"));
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
            name="method"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Payment Method *</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid="select-method">
                      <SelectValue placeholder="Select method" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {paymentMethods.map((method) => (
                      <SelectItem key={method} value={method}>
                        {method}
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
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Amount (BDT) *</FormLabel>
              <FormControl>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    ৳
                  </span>
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    className="pl-8 font-mono"
                    {...field}
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    data-testid="input-amount"
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notes</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Payment notes..."
                  {...field}
                  value={field.value || ""}
                  data-testid="input-notes"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending} data-testid="button-save-payment">
            {mutation.isPending ? "Saving..." : "Record Payment"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

export default function PaymentsPage() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const defaultInvoiceId = params.get("invoiceId") || undefined;

  const [dialogOpen, setDialogOpen] = useState(!!defaultInvoiceId);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClient, setSelectedClient] = useState<string>("all");
  const [selectedMethod, setSelectedMethod] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [isExporting, setIsExporting] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const { data: payments, isLoading } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: invoices } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: settings } = useQuery<{ key: string; value: string }[]>({
    queryKey: ["/api/settings"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/payments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/metrics"] });
      toast({
        title: "Payment deleted",
        description: "The payment record has been removed.",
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

  // Normalise a stored payment date to a yyyy-MM-dd key in the app timezone, so
  // that filtering matches the date the row actually displays. Invalid dates
  // return "" and are excluded whenever a date bound is set.
  const toDateKey = (value: string) => {
    try {
      const d = new Date(value);
      return isNaN(d.getTime()) ? "" : format(d, "yyyy-MM-dd");
    } catch {
      return "";
    }
  };

  const filteredPayments = payments?.filter((payment) => {
    const matchesClient = selectedClient === "all" || payment.clientId === selectedClient;
    const matchesMethod = selectedMethod === "all" || payment.method === selectedMethod;
    const matchesSearch =
      !searchQuery ||
      payment.notes?.toLowerCase().includes(searchQuery.toLowerCase());

    const dateKey = toDateKey(payment.date);
    const matchesDate =
      (!dateFrom || (!!dateKey && dateKey >= dateFrom)) &&
      (!dateTo || (!!dateKey && dateKey <= dateTo));

    return matchesClient && matchesMethod && matchesSearch && matchesDate;
  });

  const sortedPayments = useMemo(
    () =>
      [...(filteredPayments || [])].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [filteredPayments]
  );

  const totalPayments = filteredPayments?.reduce((sum, p) => sum + p.amount, 0) || 0;

  const hasActiveFilters =
    !!searchQuery || selectedClient !== "all" || selectedMethod !== "all" || !!dateFrom || !!dateTo;

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedClient("all");
    setSelectedMethod("all");
    setDateFrom("");
    setDateTo("");
  };

  const getClientName = (clientId: string) => {
    return clients?.find((c) => c.id === clientId)?.companyName || "Unknown";
  };

  const getInvoiceNumber = (invoiceId: string | null) => {
    if (!invoiceId) return null;
    return invoices?.find((i) => i.id === invoiceId)?.invoiceNumber;
  };


  const MethodIcon = ({ method }: { method: string }) => {
    const Icon = methodIcons[method] || Wallet;
    return <Icon className="h-4 w-4" />;
  };

  const agencyName =
    settings?.find((s) => s.key === "agencyName")?.value || "AdBill Pro";

  const handleExportPdf = async () => {
    const element = pdfRef.current;
    if (!element) return;

    const rangePart = dateFrom || dateTo
      ? `_${dateFrom || "start"}_to_${dateTo || format(new Date(), "yyyy-MM-dd")}`
      : "";
    const clientPart =
      selectedClient !== "all"
        ? `_${getClientName(selectedClient).replace(/[^a-zA-Z0-9]+/g, "-")}`
        : "";

    // Declared separately so TS skips excess-property checks on html2pdf's
    // options type, which omits `pagebreak` (same pattern as invoice-view).
    const opt = {
      margin: 0,
      filename: `payments${clientPart}${rangePart}.pdf`,
      image: { type: "jpeg" as const, quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: "mm" as const, format: "a4" as const, orientation: "portrait" as const },
      pagebreak: { mode: ["avoid-all", "css", "legacy"] },
    };

    setIsExporting(true);
    try {
      await html2pdf().set(opt).from(element).save();
    } catch (error: any) {
      toast({
        title: "Export failed",
        description: error?.message || "Could not generate the PDF.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 pb-24 md:pb-6 space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold" data-testid="text-page-title">
            Payments
          </h1>
          <p className="text-muted-foreground mt-0.5 text-xs sm:text-sm">
            Track and manage client payments
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-payment" size="sm" className="sm:size-default">
              <Plus className="h-4 w-4 mr-1.5 sm:mr-2" />
              Record Payment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Record Payment</DialogTitle>
            </DialogHeader>
            {clients && clients.length > 0 && invoices ? (
              <PaymentForm
                clients={clients}
                invoices={invoices}
                defaultInvoiceId={defaultInvoiceId}
                onSuccess={() => setDialogOpen(false)}
                onCancel={() => setDialogOpen(false)}
              />
            ) : (
              <div className="text-center py-6">
                <p className="text-muted-foreground">
                  Please add a client first.
                </p>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-payments"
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
              <Select value={selectedMethod} onValueChange={setSelectedMethod}>
                <SelectTrigger className="w-[150px]" data-testid="filter-method">
                  <SelectValue placeholder="All Methods" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Methods</SelectItem>
                  {paymentMethods.map((method) => (
                    <SelectItem key={method} value={method}>
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end gap-3 flex-wrap">
              <div className="space-y-1">
                <label htmlFor="payments-date-from" className="text-xs font-medium">
                  From
                </label>
                <Input
                  id="payments-date-from"
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-[150px]"
                  data-testid="filter-date-from"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="payments-date-to" className="text-xs font-medium">
                  To
                </label>
                <Input
                  id="payments-date-to"
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-[150px]"
                  data-testid="filter-date-to"
                />
              </div>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  onClick={clearFilters}
                  data-testid="button-clear-filters"
                >
                  <X className="h-4 w-4 mr-1.5" />
                  Clear filters
                </Button>
              )}

              <div className="ml-auto flex items-center gap-4">
                <Button
                  variant="outline"
                  onClick={handleExportPdf}
                  disabled={isExporting || sortedPayments.length === 0}
                  data-testid="button-export-pdf"
                >
                  <FileDown className="h-4 w-4 mr-2" />
                  {isExporting ? "Exporting…" : "Export PDF"}
                </Button>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Total:</span>
                  <span className="font-mono font-semibold text-lg text-chart-2" data-testid="text-total-payments">
                    {formatCurrency(totalPayments)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-32" />
                    <Skeleton className="h-4 w-48" />
                  </div>
                  <Skeleton className="h-8 w-24" />
                </div>
              ))}
            </div>
          ) : filteredPayments && filteredPayments.length > 0 ? (
            <>
              {/* Native Mobile Payments Feed (md:hidden) */}
              <div className="md:hidden divide-y divide-border">
                {sortedPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="p-3.5 space-y-2 hover:bg-muted/30 transition-colors"
                    data-testid={`mobile-row-payment-${payment.id}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-xs text-foreground">
                            {getClientName(payment.clientId)}
                          </span>
                          {payment.invoiceId && (
                            <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0">
                              {getInvoiceNumber(payment.invoiceId)}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-0.5">
                          <MethodIcon method={payment.method} />
                          <span>{payment.method}</span>
                          <span>•</span>
                          <span className="font-mono text-[11px]">
                            {format(new Date(payment.date), "MMM d, yyyy")}
                          </span>
                        </div>
                        {payment.notes && (
                          <p className="text-[11px] text-muted-foreground italic line-clamp-1 mt-0.5">
                            "{payment.notes}"
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end shrink-0">
                        <div
                          className={cn(
                            "font-bold font-mono text-sm sm:text-base",
                            payment.amount < 0 ? "text-red-600" : "text-green-600"
                          )}
                        >
                          {payment.amount < 0 ? "-" : "+"}{formatCurrency(Math.abs(payment.amount))}
                        </div>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-muted-foreground hover:text-rose-600 mt-1"
                              disabled={deleteMutation.isPending}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Payment</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete this payment record? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteMutation.mutate(payment.id)}>
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View (hidden on mobile) */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs uppercase tracking-wider">Date</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Client</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Invoice</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Method</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-right">
                        Amount
                      </TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">Notes</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-right">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedPayments.map((payment) => (
                      <TableRow key={payment.id} data-testid={`row-payment-${payment.id}`}>
                        <TableCell className="font-mono text-sm">
                          {format(new Date(payment.date), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell>{getClientName(payment.clientId)}</TableCell>
                        <TableCell>
                          {payment.invoiceId ? (
                            <Badge variant="outline" className="font-mono text-xs">
                              {getInvoiceNumber(payment.invoiceId)}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <MethodIcon method={payment.method} />
                            <span>{payment.method}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          <div className={cn("font-bold", payment.amount < 0 ? "text-red-600" : "text-green-600")}>
                            {payment.amount < 0 ? "-" : "+"}{formatCurrency(Math.abs(payment.amount))}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate text-muted-foreground">
                          {payment.notes || "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Delete payment"
                                disabled={deleteMutation.isPending}
                                data-testid={`button-delete-payment-${payment.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Payment</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete this payment record? This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => deleteMutation.mutate(payment.id)}>
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          ) : (
            <div className="text-center py-12">
              <CreditCard className="h-12 w-12 mx-auto text-muted-foreground opacity-50" />
              <h3 className="mt-4 text-lg font-medium">No payments found</h3>
              <p className="text-muted-foreground mt-1">
                {hasActiveFilters
                  ? "Try adjusting your filters"
                  : "Record your first payment to get started"}
              </p>
              {hasActiveFilters ? (
                <Button variant="outline" className="mt-4" onClick={clearFilters}>
                  <X className="h-4 w-4 mr-2" />
                  Clear filters
                </Button>
              ) : (
                <Button className="mt-4" onClick={() => setDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Record Payment
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Off-screen source for the PDF export. Kept in the layout (not display:none)
          so html2canvas can measure it, but positioned outside the viewport. */}
      <div
        aria-hidden="true"
        className="pointer-events-none"
        style={{ position: "fixed", left: "-10000px", top: 0 }}
      >
        <PaymentsPdfDocument
          ref={pdfRef}
          payments={sortedPayments}
          total={totalPayments}
          agencyName={agencyName}
          getClientName={getClientName}
          getInvoiceNumber={getInvoiceNumber}
          filters={{
            dateFrom,
            dateTo,
            clientName: selectedClient === "all" ? "All Clients" : getClientName(selectedClient),
            method: selectedMethod,
            search: searchQuery,
          }}
        />
      </div>
    </div>
  );
}
