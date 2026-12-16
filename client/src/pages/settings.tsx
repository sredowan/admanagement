import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { setTimezone, getTimezone } from "@/lib/date";
import {
  INVOICE_SETTING_DEFAULTS,
  useAppSettings,
  type InvoiceSettingKey,
  type InvoiceSettings,
} from "@/lib/settings";
import { Save, FileText, Building2, Smartphone, Landmark, Calculator, RotateCcw, Tag } from "lucide-react";
import { useInvoiceItemTypes } from "@/lib/invoice-item-types";
import { ManageItemTypesDialog } from "@/components/invoices/manage-item-types-dialog";
import { Badge } from "@/components/ui/badge";

const AVAILABLE_TIMEZONES = [
  "Asia/Dhaka",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Europe/London",
  "America/New_York",
  "Australia/Sydney",
  "UTC",
];

const INVOICE_KEYS = Object.keys(INVOICE_SETTING_DEFAULTS) as InvoiceSettingKey[];

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function SettingsPage() {
  const { toast } = useToast();
  const settings = useAppSettings();
  const [selectedTimezone, setSelectedTimezone] = useState<string>(getTimezone());
  const [form, setForm] = useState<InvoiceSettings>({ ...INVOICE_SETTING_DEFAULTS });
  const [loaded, setLoaded] = useState(false);
  const [manageTypesOpen, setManageTypesOpen] = useState(false);
  const {
    itemTypesList,
    customTypes,
    addItemType,
    deleteItemType,
    isAdding: isAddingType,
    isDeleting: isDeletingType,
  } = useInvoiceItemTypes();

  // Populate the form once the saved settings arrive.
  useEffect(() => {
    if (!settings.data || loaded) return;
    const next = { ...INVOICE_SETTING_DEFAULTS } as InvoiceSettings;
    for (const key of INVOICE_KEYS) {
      const raw = settings.getRaw(key);
      if (raw !== undefined) next[key] = raw;
    }
    setForm(next);
    const tz = settings.getRaw("timezone");
    if (tz) setSelectedTimezone(tz);
    setLoaded(true);
  }, [settings.data, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key: InvoiceSettingKey) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const text = (key: InvoiceSettingKey) => ({
    id: key,
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key)(e.target.value),
  });

  const invoiceMutation = useMutation({
    mutationFn: async (values: InvoiceSettings) => {
      await apiRequest("POST", "/api/settings", values);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Invoice settings saved", description: "New and existing invoices will use these details." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const timezoneMutation = useMutation({
    mutationFn: async (input: { timezone: string }) => {
      await apiRequest("POST", "/api/settings", input);
      return input.timezone;
    },
    onSuccess: (timezone) => {
      setTimezone(timezone);
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Settings saved", description: `Timezone updated to ${timezone}` });
      setTimeout(() => window.location.reload(), 1000);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleSaveInvoice = () => {
    const numericKeys: InvoiceSettingKey[] = [
      "defaultFbDollarRate",
      "defaultSupplierDollarRate",
      "defaultBkashFeePercent",
    ];
    for (const key of numericKeys) {
      const n = parseFloat(form[key]);
      if (!Number.isFinite(n) || n < 0) {
        toast({ title: "Invalid value", description: "Rates and fees must be positive numbers.", variant: "destructive" });
        return;
      }
    }
    const values = { ...form };
    for (const key of INVOICE_KEYS) values[key] = values[key].trim();
    invoiceMutation.mutate(values);
  };

  return (
    <div className="p-4 sm:p-6 pb-24 md:pb-6 space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold">Settings</h1>
          <p className="text-muted-foreground mt-1">Agency details, invoice defaults and preferences</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setForm({ ...INVOICE_SETTING_DEFAULTS })}
            disabled={invoiceMutation.isPending}
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset to defaults
          </Button>
          <Button onClick={handleSaveInvoice} disabled={invoiceMutation.isPending || !loaded}>
            <Save className="w-4 h-4 mr-2" />
            {invoiceMutation.isPending ? "Saving..." : "Save Invoice Settings"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        {/* Agency details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" /> Agency Details
            </CardTitle>
            <CardDescription>Shown in the invoice header and on statements</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field id="agencyName" label="Agency / Company Name">
              <Input {...text("agencyName")} placeholder="Your agency name" />
            </Field>
            <Field id="agencyAddress" label="Address">
              <Textarea {...text("agencyAddress")} placeholder="Street, City" rows={2} />
            </Field>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field id="agencyPhone" label="Phone">
                <Input {...text("agencyPhone")} placeholder="+880 1XXX-XXXXXX" />
              </Field>
              <Field id="agencyEmail" label="Email">
                <Input {...text("agencyEmail")} type="email" placeholder="billing@agency.com" />
              </Field>
            </div>
          </CardContent>
        </Card>

        {/* Invoice defaults */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5" /> New Invoice Defaults
            </CardTitle>
            <CardDescription>Pre-filled when you create an invoice (you can still change them per invoice)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field id="invoicePrefix" label="Invoice Number Prefix" hint="e.g. INV → INV-20261214-AB12">
                <Input {...text("invoicePrefix")} placeholder="INV" />
              </Field>
              <Field id="defaultBkashFeePercent" label="bKash Fee %">
                <Input {...text("defaultBkashFeePercent")} type="number" min={0} step={0.01} className="font-mono" />
              </Field>
              <Field id="defaultFbDollarRate" label="FB Dollar Rate (৳/$)" hint="Rate the ad platform bills at">
                <Input {...text("defaultFbDollarRate")} type="number" min={0} step={0.01} className="font-mono" />
              </Field>
              <Field id="defaultSupplierDollarRate" label="Supplier Dollar Rate (৳/$)" hint="Rate you pay the supplier">
                <Input {...text("defaultSupplierDollarRate")} type="number" min={0} step={0.01} className="font-mono" />
              </Field>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label htmlFor="defaultIncludeBkashFee">Charge bKash fee to client by default</Label>
                <p className="text-xs text-muted-foreground">Adds the fee to the invoice total</p>
              </div>
              <Switch
                id="defaultIncludeBkashFee"
                checked={form.defaultIncludeBkashFee === "true"}
                onCheckedChange={(c) => set("defaultIncludeBkashFee")(c ? "true" : "false")}
              />
            </div>
          </CardContent>
        </Card>

        {/* Mobile banking */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Smartphone className="h-5 w-5" /> Mobile Banking
                </CardTitle>
                <CardDescription>Payment details printed on the invoice</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="showMobilePayment" className="text-xs text-muted-foreground">Show on invoice</Label>
                <Switch
                  id="showMobilePayment"
                  checked={form.showMobilePayment === "true"}
                  onCheckedChange={(c) => set("showMobilePayment")(c ? "true" : "false")}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field id="mobileProvider" label="Provider">
                <Input {...text("mobileProvider")} placeholder="Bkash / Nagad" />
              </Field>
              <Field id="mobileNumber" label="Number">
                <Input {...text("mobileNumber")} placeholder="01XXXXXXXXX" className="font-mono" />
              </Field>
              <Field id="mobileType" label="Account Type">
                <Input {...text("mobileType")} placeholder="Personal / Merchant" />
              </Field>
            </div>
          </CardContent>
        </Card>

        {/* Bank */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Landmark className="h-5 w-5" /> Bank Transfer
                </CardTitle>
                <CardDescription>Bank account printed on the invoice</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="showBankPayment" className="text-xs text-muted-foreground">Show on invoice</Label>
                <Switch
                  id="showBankPayment"
                  checked={form.showBankPayment === "true"}
                  onCheckedChange={(c) => set("showBankPayment")(c ? "true" : "false")}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field id="bankName" label="Bank Name">
                <Input {...text("bankName")} placeholder="Dutch Bangla Bank Ltd." />
              </Field>
              <Field id="bankBranch" label="Branch">
                <Input {...text("bankBranch")} placeholder="Branch name" />
              </Field>
              <Field id="bankAccountName" label="Account Name">
                <Input {...text("bankAccountName")} placeholder="Company name" />
              </Field>
              <Field id="bankAccountNumber" label="Account Number">
                <Input {...text("bankAccountNumber")} placeholder="XXXX.XXXX.XXXX" className="font-mono" />
              </Field>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" /> Invoice Footer
            </CardTitle>
            <CardDescription>Closing message printed at the bottom of every invoice</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field id="invoiceFooterNote" label="Footer Note">
              <Textarea {...text("invoiceFooterNote")} rows={2} placeholder="Thank you for your business!" />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
              <div className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                  Invoice Additional Item Types
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {itemTypesList.map((t) => (
                    <Badge key={t.value} variant="secondary" className="text-xs font-normal">
                      {t.label}
                    </Badge>
                  ))}
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setManageTypesOpen(true)}>
                <Tag className="w-4 h-4 mr-1.5" />
                Manage Additional Item Types
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                Tip: open any invoice from the{" "}
                <Link href="/invoices" className="underline underline-offset-2">Invoices</Link>{" "}
                page to preview the result.
              </p>
              <Button onClick={handleSaveInvoice} disabled={invoiceMutation.isPending || !loaded}>
                <Save className="w-4 h-4 mr-2" />
                {invoiceMutation.isPending ? "Saving..." : "Save Invoice Settings"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ManageItemTypesDialog
        open={manageTypesOpen}
        onOpenChange={setManageTypesOpen}
        itemTypesList={itemTypesList}
        customTypes={customTypes}
        onAddItemType={addItemType}
        onDeleteItemType={deleteItemType}
        isAdding={isAddingType}
        isDeleting={isDeletingType}
      />

      <Card>
        <CardHeader>
          <CardTitle>Application Settings</CardTitle>
          <CardDescription>Configure global application preferences</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Default Timezone</Label>
            <div className="flex flex-wrap gap-4">
              <Select value={selectedTimezone} onValueChange={setSelectedTimezone}>
                <SelectTrigger className="w-full sm:w-[300px]">
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_TIMEZONES.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={() => timezoneMutation.mutate({ timezone: selectedTimezone })}
                disabled={timezoneMutation.isPending}
              >
                <Save className="w-4 h-4 mr-2" />
                Save Timezone
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              This will affect how dates are displayed across the application.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
