import type { InvoiceWithDetails } from "@shared/schema";

export interface ClientDueSummary {
  /** Outstanding balance across the client's invoices (carried-forward dues counted once). */
  due: number;
  /** Number of invoices that still have a payable balance. */
  unpaidInvoices: number;
  /** Date of the oldest invoice that still has a payable balance. */
  oldestUnpaidDate?: string;
}

const previousDueOf = (inv: InvoiceWithDetails): number =>
  (inv.items || [])
    .filter((it) => it.itemType === "PreviousDue" || it.description?.toLowerCase().includes("previous due"))
    .reduce((sum, it) => sum + Number(it.amount || 0), 0);

/**
 * Per-client outstanding dues, using the same rule as the Transactions
 * statement: when a later invoice rolls a previous due forward, the earlier
 * invoice's balance is not counted again.
 */
export function computeClientDues(invoices: InvoiceWithDetails[] | undefined): Map<string, ClientDueSummary> {
  const byClient = new Map<string, InvoiceWithDetails[]>();
  (invoices || []).forEach((inv) => {
    const list = byClient.get(inv.clientId) || [];
    list.push(inv);
    byClient.set(inv.clientId, list);
  });

  const result = new Map<string, ClientDueSummary>();
  byClient.forEach((list, clientId) => {
    const sorted = [...list].sort((a, b) => {
      const d = a.invoiceDate.localeCompare(b.invoiceDate);
      return d !== 0 ? d : a.id.localeCompare(b.id);
    });

    const summary: ClientDueSummary = { due: 0, unpaidInvoices: 0 };
    sorted.forEach((inv, i) => {
      const carriedForward = sorted.slice(i + 1).some((next) => previousDueOf(next) > 0);
      const due = Number(inv.dueAmount || 0);
      if (carriedForward) return;
      // Negative dues (over-payments) reduce the balance, matching the statement.
      summary.due += due;
      if (due <= 0.009) return;
      summary.unpaidInvoices += 1;
      if (!summary.oldestUnpaidDate) summary.oldestUnpaidDate = inv.invoiceDate;
    });
    result.set(clientId, summary);
  });

  return result;
}
