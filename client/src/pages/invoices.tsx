import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { queryClient, apiRequest } from "@/lib/queryClient";
import { SearchableClientSelect } from "@/components/searchable-client-select";
import {
  Plus,
  Search,
  FileText,
  Eye,
  Trash2,
} from "lucide-react";
import type { Invoice, Client, InvoiceWithDetails } from "@shared/schema";
import { format, safeFormat } from "@/lib/date";
import { formatCurrency } from "@/lib/currency";

export default function InvoicesPage() {
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClient, setSelectedClient] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const { toast } = useToast();

  const { data: invoices, isLoading } = useQuery<InvoiceWithDetails[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/invoices/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ad-costs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/metrics"] });
      toast({
        title: "Invoice deleted",
        description: "The invoice has been removed.",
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

  const filteredInvoices = invoices?.filter((invoice) => {
    const matchesClient = selectedClient === "all" || invoice.clientId === selectedClient;
    const matchesStatus = selectedStatus === "all" || invoice.status === selectedStatus;
    const matchesSearch =
      !searchQuery ||
      invoice.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesClient && matchesStatus && matchesSearch;
  });

  const getClientName = (clientId: string) => {
    return clients?.find((c) => c.id === clientId)?.companyName || "Unknown";
  };

  const rolloverMap = useMemo(() => {
    const map = new Map<string, { isCarriedForward: boolean; carriedForwardTo?: string }>();
    const byClient = new Map<string, InvoiceWithDetails[]>();
    (invoices || []).forEach((inv) => {
      const list = byClient.get(inv.clientId) || [];
      list.push(inv);
      byClient.set(inv.clientId, list);
    });

    const getPrevDue = (inv: InvoiceWithDetails) =>
      inv.items?.filter((it) => it.itemType === "PreviousDue" || it.description?.toLowerCase().includes("previous due"))
        .reduce((sum, it) => sum + Number(it.amount || 0), 0) || 0;

    byClient.forEach((clientInvs) => {
      clientInvs.sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate) || a.id.localeCompare(b.id));
      for (let i = 0; i < clientInvs.length; i++) {
        const inv = clientInvs[i];
        const next = clientInvs.slice(i + 1).find((sub) => getPrevDue(sub) > 0);
        if (next) {
          map.set(inv.id, { isCarriedForward: true, carriedForwardTo: next.invoiceNumber });
        } else {
          map.set(inv.id, { isCarriedForward: false });
        }
      }
    });
    return map;
  }, [invoices]);

  const getStatusBadge = (status: string, isCarriedForward?: boolean) => {
    if (isCarriedForward) {
      return (
        <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-xs font-semibold">
          Carried Forward
        </Badge>
      );
    }
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      Paid: "default",
      Pending: "secondary",
      Overdue: "destructive",
      Draft: "outline",
      Partial: "secondary",
    };
    return (
      <Badge variant={variants[status] || "secondary"} className="text-xs">
        {status}
      </Badge>
    );
  };

  const sortedInvoices = useMemo(() => {
    return [...(filteredInvoices || [])].sort((a, b) => {
      const dateA = new Date(a.invoiceDate).getTime();
      const dateB = new Date(b.invoiceDate).getTime();
      return (isNaN(dateB) ? 0 : dateB) - (isNaN(dateA) ? 0 : dateA);
    });
  }, [filteredInvoices]);

  return (
    <div className="p-4 sm:p-6 pb-24 md:pb-6 space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold" data-testid="text-page-title">
            Invoices
          </h1>
          <p className="text-muted-foreground mt-0.5 text-xs sm:text-sm">
            Manage and create invoices for your clients
          </p>
        </div>
        <Button asChild data-testid="button-create-invoice" size="sm" className="sm:size-default">
          <Link href="/invoices/new">
            <Plus className="h-4 w-4 mr-1.5 sm:mr-2" />
            Create Invoice
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-4">
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search invoice number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 text-xs sm:text-sm"
                data-testid="input-search-invoices"
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <SearchableClientSelect
                clients={clients}
                value={selectedClient}
                onValueChange={setSelectedClient}
                includeAllOption
                allOptionLabel="All Clients"
                allOptionValue="all"
                className="flex-1 sm:w-[200px] text-xs sm:text-sm"
                data-testid="filter-client"
              />
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger className="w-[120px] sm:w-[150px] text-xs sm:text-sm" data-testid="filter-status">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="Draft">Draft</SelectItem>
                  <SelectItem value="Pending">Pending</SelectItem>
                  <SelectItem value="Paid">Paid</SelectItem>
                  <SelectItem value="Partial">Partial</SelectItem>
                  <SelectItem value="Overdue">Overdue</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 sm:p-6 space-y-4">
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
          ) : sortedInvoices && sortedInvoices.length > 0 ? (
            <>
              {/* Native Mobile Invoices Feed (md:hidden) */}
              <div className="md:hidden divide-y divide-border">
                {sortedInvoices.map((invoice) => {
                  const rollover = rolloverMap.get(invoice.id);
                  const clientName = getClientName(invoice.clientId);

                  return (
                    <div
                      key={invoice.id}
                      className="p-3.5 space-y-2.5 hover:bg-muted/30 transition-colors"
                      data-testid={`mobile-row-invoice-${invoice.id}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-sm text-foreground">
                              {invoice.invoiceNumber}
                            </span>
                            {getStatusBadge(invoice.status, rollover?.isCarriedForward)}
                          </div>
                          <div className="text-xs font-medium text-foreground">
                            {clientName}
                          </div>
                          <div className="text-[11px] text-muted-foreground font-mono">
                            {safeFormat(invoice.invoiceDate, "MMM d, yyyy")}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-sm sm:text-base text-foreground">
                            {formatCurrency(invoice.totalAmount)}
                          </div>
                          <div className="text-xs font-mono font-semibold mt-0.5">
                            {rollover?.isCarriedForward ? (
                              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                                Rolled to {rollover.carriedForwardTo}
                              </span>
                            ) : invoice.dueAmount > 0 ? (
                              <span className="text-destructive font-semibold">
                                Due: {formatCurrency(invoice.dueAmount)}
                              </span>
                            ) : (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                Paid
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Bottom row: Period & Action Buttons */}
                      <div className="flex items-center justify-between pt-2 border-t text-xs">
                        <span className="text-[10px] text-muted-foreground font-mono truncate max-w-[130px]">
                          {safeFormat(invoice.periodStart, "MMM d")} - {safeFormat(invoice.periodEnd, "MMM d")}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button variant="outline" size="sm" asChild className="h-7 text-xs px-2.5">
                            <Link href={`/invoices/${invoice.id}`}>
                              <Eye className="h-3.5 w-3.5 mr-1" /> View
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs text-rose-500 hover:text-rose-600 px-2"
                            onClick={() => deleteMutation.mutate(invoice.id)}
                            disabled={deleteMutation.isPending}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Data Table (hidden on mobile) */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs uppercase tracking-wider">
                        Invoice #
                      </TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">
                        Client
                      </TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">
                        Period
                      </TableHead>
                      <TableHead className="text-xs uppercase tracking-wider">
                        Date
                      </TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-right">
                        Amount
                      </TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-right">
                        Due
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
                    {sortedInvoices.map((invoice) => (
                      <TableRow
                        key={invoice.id}
                        data-testid={`row-invoice-${invoice.id}`}
                      >
                        <TableCell className="font-mono font-medium">
                          {invoice.invoiceNumber}
                        </TableCell>
                        <TableCell>{getClientName(invoice.clientId)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {safeFormat(invoice.periodStart, "MMM d")} -{" "}
                          {safeFormat(invoice.periodEnd, "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {safeFormat(invoice.invoiceDate, "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="text-right font-mono font-medium">
                          {formatCurrency(invoice.totalAmount)}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {(() => {
                            const rollover = rolloverMap.get(invoice.id);
                            if (rollover?.isCarriedForward) {
                              return (
                                <div className="flex flex-col items-end">
                                  <span className="line-through text-xs text-muted-foreground font-normal">
                                    {formatCurrency(invoice.dueAmount)}
                                  </span>
                                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                                    ৳0 (Rolled to {rollover.carriedForwardTo})
                                  </span>
                                </div>
                              );
                            }
                            return invoice.dueAmount > 0 ? (
                              <span className="text-destructive font-semibold">
                                {formatCurrency(invoice.dueAmount)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="text-center">
                          {getStatusBadge(invoice.status, rolloverMap.get(invoice.id)?.isCarriedForward)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="View invoice"
                              asChild
                              data-testid={`button-view-invoice-${invoice.id}`}
                            >
                              <Link href={`/invoices/${invoice.id}`}>
                                <Eye className="h-4 w-4" />
                              </Link>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete invoice"
                              onClick={() => deleteMutation.mutate(invoice.id)}
                              disabled={deleteMutation.isPending}
                              data-testid={`button-delete-invoice-${invoice.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          ) : (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground opacity-50" />
              <h3 className="mt-4 text-lg font-medium">No invoices found</h3>
              <p className="text-muted-foreground mt-1">
                {searchQuery || selectedClient !== "all" || selectedStatus !== "all"
                  ? "Try adjusting your filters"
                  : "Create your first invoice to get started"}
              </p>
              {!searchQuery && selectedClient === "all" && selectedStatus === "all" && (
                <Button className="mt-4" asChild>
                  <Link href="/invoices/new">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Invoice
                  </Link>
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
