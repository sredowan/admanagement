import { forwardRef } from "react";
import { format } from "@/lib/date";
import { formatCurrency } from "@/lib/currency";
import type { Client, Invoice } from "@shared/schema";

export interface StatementLedgerItem {
  id: string;
  date: string;
  type: "Invoice" | "Payment";
  reference: string;
  description: string;
  moneyIn: number; // Payments received
  moneyOut: number; // Invoices billed
  balance: number; // Running due balance
}

export interface StatementInvoiceItem {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  periodStart: string;
  periodEnd: string;
  status: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  originalDueAmount?: number;
  isCarriedForward?: boolean;
  carriedForwardTo?: string;
  previousDueRolled?: number;
}

export interface StatementPdfProps {
  client: Client | null;
  periodLabel: string;
  generatedDate: string;
  agencyName: string;
  openingBalance: number;
  totalBilled: number;
  totalPaid: number;
  closingBalance: number;
  invoices: StatementInvoiceItem[];
  ledger: StatementLedgerItem[];
}

const thStyle: React.CSSProperties = {
  textAlign: "left",
  padding: "6px 8px",
  fontSize: "9px",
  fontWeight: 700,
  letterSpacing: "0.03em",
  textTransform: "uppercase",
  color: "#333333",
  borderBottom: "1.5px solid #cccccc",
};

const tdStyle: React.CSSProperties = {
  padding: "5px 8px",
  fontSize: "10px",
  color: "#222222",
  verticalAlign: "middle",
};

export const StatementPdfDocument = forwardRef<HTMLDivElement, StatementPdfProps>(
  function StatementPdfDocument(
    {
      client,
      periodLabel,
      generatedDate,
      agencyName,
      openingBalance,
      totalBilled,
      totalPaid,
      closingBalance,
      invoices,
      ledger,
    },
    ref,
  ) {
    return (
      <div
        ref={ref}
        style={{
          width: "210mm",
          padding: "12mm",
          background: "#ffffff",
          color: "#111111",
          fontFamily: "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          fontSize: "10px",
          boxSizing: "border-box",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            borderBottom: "2px solid #0f172a",
            paddingBottom: "10px",
          }}
        >
          <div>
            <div style={{ fontSize: "20px", fontWeight: 800, letterSpacing: "-0.02em", color: "#0f172a" }}>
              {agencyName}
            </div>
            <div
              style={{
                fontSize: "12px",
                fontWeight: 700,
                color: "#2563eb",
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                marginTop: "2px",
              }}
            >
              Statement of Account
            </div>
          </div>
          <div style={{ textAlign: "right", fontSize: "10px", color: "#475569" }}>
            <div>
              <strong>Generated:</strong> {generatedDate}
            </div>
            <div style={{ marginTop: "2px" }}>
              <strong>Statement Period:</strong> {periodLabel}
            </div>
          </div>
        </div>

        {/* Client & Account Meta */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.2fr 1fr",
            gap: "16px",
            marginTop: "12px",
            padding: "10px",
            background: "#f8fafc",
            borderRadius: "4px",
            border: "1px solid #e2e8f0",
          }}
        >
          <div>
            <div style={{ fontSize: "9px", textTransform: "uppercase", fontWeight: 700, color: "#64748b" }}>
              Statement For
            </div>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
              {client ? client.companyName : "All Clients Combined"}
            </div>
            {client?.contactPerson && (
              <div style={{ fontSize: "10px", color: "#334155", marginTop: "2px" }}>
                Attn: {client.contactPerson}
              </div>
            )}
            {client?.phone && (
              <div style={{ fontSize: "10px", color: "#334155" }}>Phone: {client.phone}</div>
            )}
            {client?.email && (
              <div style={{ fontSize: "10px", color: "#334155" }}>Email: {client.email}</div>
            )}
            {client?.billingAddress && (
              <div style={{ fontSize: "10px", color: "#475569", marginTop: "2px" }}>
                {client.billingAddress}
              </div>
            )}
          </div>

          <div>
            <div style={{ fontSize: "9px", textTransform: "uppercase", fontWeight: 700, color: "#64748b" }}>
              Financial Summary ({periodLabel})
            </div>
            <div style={{ marginTop: "4px", fontSize: "10px", lineHeight: "1.5" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#475569" }}>Opening Due Balance:</span>
                <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600 }}>
                  {formatCurrency(openingBalance)}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#475569" }}>Total Invoiced (Money Out):</span>
                <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, color: "#dc2626" }}>
                  +{formatCurrency(totalBilled)}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#475569" }}>Total Paid (Money In):</span>
                <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, color: "#16a34a" }}>
                  -{formatCurrency(totalPaid)}
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  borderTop: "1px solid #cbd5e1",
                  marginTop: "4px",
                  paddingTop: "4px",
                  fontSize: "12px",
                  fontWeight: 800,
                }}
              >
                <span>Total Due Balance:</span>
                <span
                  style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    color: closingBalance > 0 ? "#b91c1c" : "#16a34a",
                  }}
                >
                  {formatCurrency(closingBalance)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Invoices Due Status */}
        <div style={{ marginTop: "16px" }}>
          <div
            style={{
              fontSize: "11px",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              color: "#0f172a",
              borderBottom: "1px solid #cbd5e1",
              paddingBottom: "4px",
              marginBottom: "6px",
            }}
          >
            Invoice Due Status Breakdown ({invoices.length} Invoices)
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#f1f5f9" }}>
                <th style={thStyle}>Invoice #</th>
                <th style={thStyle}>Date</th>
                <th style={thStyle}>Period</th>
                <th style={thStyle}>Status</th>
                <th style={{ ...thStyle, textAlign: "right" }}>Total Billed</th>
                <th style={{ ...thStyle, textAlign: "right" }}>Paid</th>
                <th style={{ ...thStyle, textAlign: "right", color: "#b91c1c" }}>Due Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#64748b", padding: "12px" }}>
                    No invoices recorded for this period.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} style={{ borderBottom: "1px solid #e2e8f0" }}>
                    <td style={{ ...tdStyle, fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600 }}>
                      {inv.invoiceNumber}
                    </td>
                    <td style={{ ...tdStyle, fontFamily: "'IBM Plex Mono', monospace" }}>
                      {format(new Date(inv.invoiceDate), "MMM d, yyyy")}
                    </td>
                    <td style={{ ...tdStyle, fontSize: "9px", color: "#475569" }}>
                      {format(new Date(inv.periodStart), "MM/dd")} - {format(new Date(inv.periodEnd), "MM/dd")}
                    </td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: "2px 6px",
                          borderRadius: "3px",
                          fontSize: "9px",
                          fontWeight: 700,
                          background:
                            inv.isCarriedForward
                              ? "#fef3c7"
                              : inv.status === "Paid"
                              ? "#dcfce7"
                              : inv.status === "Partial"
                              ? "#fef9c3"
                              : inv.status === "Overdue"
                              ? "#fee2e2"
                              : "#f1f5f9",
                          color:
                            inv.isCarriedForward
                              ? "#b45309"
                              : inv.status === "Paid"
                              ? "#15803d"
                              : inv.status === "Partial"
                              ? "#a16207"
                              : inv.status === "Overdue"
                              ? "#b91c1c"
                              : "#475569",
                        }}
                      >
                        {inv.isCarriedForward ? "Carried Forward" : inv.status}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right", fontFamily: "'IBM Plex Mono', monospace" }}>
                      {formatCurrency(inv.totalAmount)}
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right", fontFamily: "'IBM Plex Mono', monospace", color: "#16a34a" }}>
                      {formatCurrency(inv.paidAmount)}
                    </td>
                    <td
                      style={{
                        ...tdStyle,
                        textAlign: "right",
                        fontFamily: "'IBM Plex Mono', monospace",
                        fontWeight: 700,
                        color: inv.isCarriedForward ? "#64748b" : inv.dueAmount > 0 ? "#b91c1c" : "#16a34a",
                      }}
                    >
                      {inv.isCarriedForward ? (
                        <div>
                          <span style={{ textDecoration: "line-through", color: "#94a3b8", fontSize: "9px", marginRight: "4px" }}>
                            {formatCurrency(inv.originalDueAmount ?? 0)}
                          </span>
                          <span style={{ color: "#d97706", fontSize: "8.5px", fontWeight: 600 }}>
                            ৳0 (Rolled into {inv.carriedForwardTo})
                          </span>
                        </div>
                      ) : (
                        formatCurrency(inv.dueAmount)
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Section 2: Detailed Money In & Out Chronological Ledger */}
        <div style={{ marginTop: "18px" }}>
          <div
            style={{
              fontSize: "11px",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              color: "#0f172a",
              borderBottom: "1px solid #cbd5e1",
              paddingBottom: "4px",
              marginBottom: "6px",
            }}
          >
            Transaction Statement Ledger (Money In / Money Out)
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#f1f5f9" }}>
                <th style={thStyle}>Date</th>
                <th style={thStyle}>Type</th>
                <th style={thStyle}>Reference</th>
                <th style={thStyle}>Description / Notes</th>
                <th style={{ ...thStyle, textAlign: "right", color: "#16a34a" }}>Money In (Paid)</th>
                <th style={{ ...thStyle, textAlign: "right", color: "#dc2626" }}>Money Out (Billed)</th>
                <th style={{ ...thStyle, textAlign: "right" }}>Balance Due</th>
              </tr>
            </thead>
            <tbody>
              {/* Opening balance row if filtered */}
              {openingBalance !== 0 && (
                <tr style={{ borderBottom: "1px solid #e2e8f0", background: "#fbfcfd" }}>
                  <td style={{ ...tdStyle, fontFamily: "'IBM Plex Mono', monospace" }}>—</td>
                  <td style={{ ...tdStyle, fontWeight: 600 }}>Opening</td>
                  <td style={tdStyle}>Previous Due</td>
                  <td style={{ ...tdStyle, color: "#64748b" }}>Balance prior to selected date range</td>
                  <td style={{ ...tdStyle, textAlign: "right" }}>—</td>
                  <td style={{ ...tdStyle, textAlign: "right" }}>—</td>
                  <td style={{ ...tdStyle, textAlign: "right", fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700 }}>
                    {formatCurrency(openingBalance)}
                  </td>
                </tr>
              )}
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ ...tdStyle, textAlign: "center", color: "#64748b", padding: "12px" }}>
                    No transactions recorded during this period.
                  </td>
                </tr>
              ) : (
                ledger.map((item) => (
                  <tr key={item.id} style={{ borderBottom: "1px solid #e2e8f0" }}>
                    <td style={{ ...tdStyle, fontFamily: "'IBM Plex Mono', monospace", whiteSpace: "nowrap" }}>
                      {format(new Date(item.date), "MMM d, yyyy")}
                    </td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: "2px 5px",
                          borderRadius: "3px",
                          fontSize: "9px",
                          fontWeight: 700,
                          background: item.type === "Payment" ? "#dcfce7" : "#fee2e2",
                          color: item.type === "Payment" ? "#15803d" : "#b91c1c",
                        }}
                      >
                        {item.type === "Payment" ? "Money In" : "Money Out"}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600 }}>
                      {item.reference}
                    </td>
                    <td style={{ ...tdStyle, color: "#475569" }}>{item.description || "—"}</td>
                    <td
                      style={{
                        ...tdStyle,
                        textAlign: "right",
                        fontFamily: "'IBM Plex Mono', monospace",
                        color: "#16a34a",
                        fontWeight: item.moneyIn > 0 ? 600 : 400,
                      }}
                    >
                      {item.moneyIn > 0 ? `+${formatCurrency(item.moneyIn)}` : "—"}
                    </td>
                    <td
                      style={{
                        ...tdStyle,
                        textAlign: "right",
                        fontFamily: "'IBM Plex Mono', monospace",
                        color: "#dc2626",
                        fontWeight: item.moneyOut > 0 ? 600 : 400,
                      }}
                    >
                      {item.moneyOut > 0 ? `+${formatCurrency(item.moneyOut)}` : "—"}
                    </td>
                    <td
                      style={{
                        ...tdStyle,
                        textAlign: "right",
                        fontFamily: "'IBM Plex Mono', monospace",
                        fontWeight: 700,
                        color: item.balance > 0 ? "#b91c1c" : "#16a34a",
                      }}
                    >
                      {formatCurrency(item.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div
          style={{
            marginTop: "24px",
            paddingTop: "12px",
            borderTop: "1px solid #cbd5e1",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "9px",
            color: "#64748b",
          }}
        >
          <div>
            This is a computer-generated statement of account issued by <strong>{agencyName}</strong>.
          </div>
          <div>Page 1 of 1</div>
        </div>
      </div>
    );
  },
);
