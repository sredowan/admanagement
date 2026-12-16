import { useQuery } from "@tanstack/react-query";

/**
 * Invoice / agency settings stored as key-value rows in the `settings` table.
 * Keys are kept identical to the ones the invoice view already reads so that
 * existing saved values keep working.
 */
export const INVOICE_SETTING_DEFAULTS = {
  // Agency details (invoice header)
  agencyName: "AdBill Pro",
  agencyAddress: "",
  agencyPhone: "",
  agencyEmail: "",

  // Mobile banking block
  showMobilePayment: "true",
  mobileProvider: "Bkash / Nagad",
  mobileNumber: "",
  mobileType: "Personal",

  // Bank transfer block
  showBankPayment: "true",
  bankName: "",
  bankAccountName: "",
  bankAccountNumber: "",
  bankBranch: "",

  // Defaults applied when creating a new invoice
  invoicePrefix: "INV",
  defaultFbDollarRate: "122",
  defaultSupplierDollarRate: "128",
  defaultBkashFeePercent: "1.8",
  defaultIncludeBkashFee: "true",

  // Footer
  invoiceFooterNote: "Thank you for your business!",
} as const;

export type InvoiceSettingKey = keyof typeof INVOICE_SETTING_DEFAULTS;
export type InvoiceSettings = Record<InvoiceSettingKey, string>;

type SettingRow = { key: string; value: string };

export function useAppSettings() {
  const query = useQuery<SettingRow[]>({ queryKey: ["/api/settings"] });

  /** Raw stored value, or undefined when the key was never saved. */
  const getRaw = (key: string): string | undefined =>
    query.data?.find((s) => s.key === key)?.value;

  /** Stored value, falling back to the default when missing or blank. */
  const get = (key: InvoiceSettingKey): string => {
    const value = getRaw(key);
    return value !== undefined && value !== "" ? value : INVOICE_SETTING_DEFAULTS[key];
  };

  const getNumber = (key: InvoiceSettingKey): number => {
    const parsed = parseFloat(get(key));
    return Number.isFinite(parsed) ? parsed : parseFloat(INVOICE_SETTING_DEFAULTS[key]);
  };

  const getBool = (key: InvoiceSettingKey): boolean => get(key) === "true";

  return { ...query, getRaw, get, getNumber, getBool };
}
