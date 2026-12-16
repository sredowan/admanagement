import { useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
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
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Plus,
  Search,
  Users,
  Pencil,
  Trash2,
  Mail,
  Phone,
  ArrowLeftRight,
  Wallet,
  FileText,
  Clock,
  ArrowDownWideNarrow,
} from "lucide-react";
import type { AdCost, Client, InvoiceWithDetails } from "@shared/schema";
import { clientFormSchema } from "@shared/schema";
import { z } from "zod";
import { formatCurrency } from "@/lib/currency";
import { computeClientDues } from "@/lib/invoice-dues";

type ClientFormData = z.infer<typeof clientFormSchema>;

function ClientForm({
  client,
  onSuccess,
  onCancel,
}: {
  client?: Client;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { toast } = useToast();
  const isEditing = !!client;

  const form = useForm<ClientFormData>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: {
      companyName: client?.companyName || "",
      contactPerson: client?.contactPerson || "",
      phone: client?.phone || "",
      email: client?.email || "",
      billingAddress: client?.billingAddress || "",
      defaultMarkupPercent: client?.defaultMarkupPercent || 20,
      defaultVatPercent: client?.defaultVatPercent || 0,
      notes: client?.notes || "",
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: ClientFormData) => {
      if (isEditing) {
        return apiRequest("PATCH", `/api/clients/${client.id}`, data);
      }
      return apiRequest("POST", "/api/clients", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/metrics"] });
      toast({
        title: isEditing ? "Client updated" : "Client created",
        description: `${form.getValues("companyName")} has been ${isEditing ? "updated" : "added"}.`,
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

  const onSubmit = (data: ClientFormData) => {
    mutation.mutate(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="companyName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Company Name *</FormLabel>
              <FormControl>
                <Input
                  placeholder="Enter company name"
                  {...field}
                  data-testid="input-company-name"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="contactPerson"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Contact Person</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Contact name"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-contact-person"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="email@company.com"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-email"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone</FormLabel>
                <FormControl>
                  <Input
                    placeholder="+880 1XXX-XXXXXX"
                    {...field}
                    value={field.value || ""}
                    data-testid="input-phone"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="defaultMarkupPercent"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Default Markup %</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    {...field}
                    data-testid="input-markup"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="defaultVatPercent"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Default VAT %</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  {...field}
                  value={field.value || 0}
                  data-testid="input-vat"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="billingAddress"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Billing Address</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Full billing address"
                  {...field}
                  value={field.value || ""}
                  data-testid="input-address"
                />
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
                  placeholder="Additional notes..."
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
          <Button type="submit" disabled={mutation.isPending} data-testid="button-save-client">
            {mutation.isPending ? "Saving..." : isEditing ? "Update Client" : "Add Client"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

export default function ClientsPage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | undefined>();
  const [searchQuery, setSearchQuery] = useState("");
  const { toast } = useToast();

  const { data: clients, isLoading } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery<InvoiceWithDetails[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: adCosts } = useQuery<AdCost[]>({
    queryKey: ["/api/ad-costs"],
  });

  const [sortByDue, setSortByDue] = useState(false);
  const [onlyWithDue, setOnlyWithDue] = useState(false);

  const dues = useMemo(() => computeClientDues(invoices), [invoices]);

  // Ad spend logged but not yet put on an invoice, per client
  const unbilledByClient = useMemo(() => {
    const map = new Map<string, number>();
    (adCosts || []).forEach((c) => {
      if (c.invoiced) return;
      map.set(c.clientId, (map.get(c.clientId) || 0) + Number(c.spendBdt || 0));
    });
    return map;
  }, [adCosts]);

  const getDue = (clientId: string) => dues.get(clientId)?.due || 0;

  const totals = useMemo(() => {
    let totalDue = 0;
    let clientsWithDue = 0;
    let unpaidInvoices = 0;
    (clients || []).forEach((c) => {
      const d = dues.get(c.id);
      if (!d) return;
      totalDue += d.due;
      unpaidInvoices += d.unpaidInvoices;
      if (d.due > 0.009) clientsWithDue += 1;
    });
    let totalUnbilled = 0;
    unbilledByClient.forEach((v) => (totalUnbilled += v));
    return { totalDue, clientsWithDue, unpaidInvoices, totalUnbilled };
  }, [clients, dues, unbilledByClient]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/clients/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/metrics"] });
      toast({
        title: "Client deleted",
        description: "The client has been removed.",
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

  const filteredClients = clients
    ?.filter(
      (client) =>
        client.companyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client.contactPerson?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client.email?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .filter((client) => !onlyWithDue || getDue(client.id) > 0.009);

  const displayedClients = sortByDue
    ? [...(filteredClients || [])].sort((a, b) => getDue(b.id) - getDue(a.id))
    : filteredClients;

  const displayedDueTotal = (displayedClients || []).reduce((sum, c) => sum + getDue(c.id), 0);

  const handleEdit = (client: Client) => {
    setEditingClient(client);
    setDialogOpen(true);
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
    setEditingClient(undefined);
  };


  return (
    <div className="p-4 sm:p-6 pb-24 md:pb-6 space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-page-title">
            Clients
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage your client accounts and billing settings
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button
              onClick={() => setEditingClient(undefined)}
              data-testid="button-add-client"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Client
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingClient ? "Edit Client" : "Add New Client"}
              </DialogTitle>
            </DialogHeader>
            <ClientForm
              client={editingClient}
              onSuccess={handleDialogClose}
              onCancel={handleDialogClose}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Dues summary across all clients */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs sm:text-sm text-muted-foreground">Total Due (All Clients)</p>
              <Wallet className="h-4 w-4 text-red-500" />
            </div>
            {invoicesLoading ? (
              <Skeleton className="h-7 w-28 mt-2" />
            ) : (
              <p className="text-lg sm:text-2xl font-semibold font-mono mt-1 text-red-600 dark:text-red-400" data-testid="text-total-due">
                {formatCurrency(totals.totalDue)}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs sm:text-sm text-muted-foreground">Clients With Dues</p>
              <Users className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-lg sm:text-2xl font-semibold mt-1">
              {totals.clientsWithDue}
              <span className="text-sm text-muted-foreground font-normal"> / {clients?.length || 0}</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs sm:text-sm text-muted-foreground">Unpaid Invoices</p>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-lg sm:text-2xl font-semibold mt-1">{totals.unpaidInvoices}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs sm:text-sm text-muted-foreground">Unbilled Ad Spend</p>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="text-lg sm:text-2xl font-semibold font-mono mt-1">{formatCurrency(totals.totalUnbilled)}</p>
            <p className="text-[11px] text-muted-foreground">Logged ad costs not invoiced yet (actual cost)</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 flex-1 min-w-[220px]">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="clients-search-input"
                  placeholder="Search clients..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-clients"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => document.getElementById("clients-search-input")?.focus()}
                data-testid="button-search-clients"
              >
                <Search className="h-4 w-4 mr-1" />
                Search
              </Button>
              {searchQuery && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                >
                  Clear
                </Button>
              )}
            </div>
            <Button
              variant={onlyWithDue ? "default" : "outline"}
              size="sm"
              onClick={() => setOnlyWithDue((v) => !v)}
              aria-pressed={onlyWithDue}
            >
              Only with dues
            </Button>
            <Button
              variant={sortByDue ? "default" : "outline"}
              size="sm"
              onClick={() => setSortByDue((v) => !v)}
              aria-pressed={sortByDue}
            >
              <ArrowDownWideNarrow className="h-4 w-4 mr-1" />
              Highest due first
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                  <Skeleton className="h-8 w-20" />
                </div>
              ))}
            </div>
          ) : displayedClients && displayedClients.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs uppercase tracking-wider">
                      Company
                    </TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">
                      Contact
                    </TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-right">
                      Markup
                    </TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-right">
                      VAT
                    </TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-right">
                      Total Due
                    </TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedClients.map((client) => {
                    const due = dues.get(client.id);
                    const dueAmount = due?.due || 0;
                    const unbilled = unbilledByClient.get(client.id) || 0;
                    return (
                    <TableRow key={client.id} data-testid={`row-client-${client.id}`}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{client.companyName}</p>
                          {client.billingAddress && (
                            <p className="text-sm text-muted-foreground truncate max-w-[200px]">
                              {client.billingAddress}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {client.contactPerson && (
                            <p className="text-sm">{client.contactPerson}</p>
                          )}
                          {client.email && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Mail className="h-3 w-3" />
                              <span>{client.email}</span>
                            </div>
                          )}
                          {client.phone && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              <span>{client.phone}</span>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {client.defaultMarkupPercent}%
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {client.defaultVatPercent || 0}%
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap" data-testid={`text-due-${client.id}`}>
                        <p
                          className={`font-mono font-semibold ${
                            dueAmount > 0.009 ? "text-red-600 dark:text-red-400" : "text-muted-foreground"
                          }`}
                        >
                          {formatCurrency(dueAmount)}
                        </p>
                        {due && due.unpaidInvoices > 0 && (
                          <p className="text-xs text-muted-foreground">
                            {due.unpaidInvoices} unpaid invoice{due.unpaidInvoices > 1 ? "s" : ""}
                          </p>
                        )}
                        {unbilled > 0 && (
                          <p className="text-xs text-amber-600 dark:text-amber-400" title="Ad costs logged but not invoiced yet">
                            + {formatCurrency(unbilled)} unbilled
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            asChild
                            variant="ghost"
                            size="icon"
                            aria-label="View Statement"
                            title="View Statement & Transactions"
                            data-testid={`button-statement-client-${client.id}`}
                          >
                            <Link href={`/transactions?clientId=${client.id}`}>
                              <ArrowLeftRight className="h-4 w-4 text-primary" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Edit client"
                            onClick={() => handleEdit(client)}
                            data-testid={`button-edit-client-${client.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Delete client"
                            onClick={() => deleteMutation.mutate(client.id)}
                            disabled={deleteMutation.isPending}
                            data-testid={`button-delete-client-${client.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                    );
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={4} className="text-sm font-medium">
                      Total due ({displayedClients.length} client{displayedClients.length === 1 ? "" : "s"})
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-red-600 dark:text-red-400">
                      {formatCurrency(displayedDueTotal)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12">
              <Users className="h-12 w-12 mx-auto text-muted-foreground opacity-50" />
              <h3 className="mt-4 text-lg font-medium">No clients found</h3>
              <p className="text-muted-foreground mt-1">
                {searchQuery
                  ? "Try a different search term"
                  : "Get started by adding your first client"}
              </p>
              {!searchQuery && (
                <Button
                  className="mt-4"
                  onClick={() => {
                    setEditingClient(undefined);
                    setDialogOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Client
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
