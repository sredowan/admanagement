import { forwardRef } from "react";
import { format } from "@/lib/date";
import { formatCurrency } from "@/lib/currency";
import type { Payment } from "@shared/schema";

export interface PaymentsPdfFilters {
    dateFrom: string;
    dateTo: string;
    clientName: string;
    method: string;
    search: string;
}

interface Props {
    payments: Payment[];
    filters: PaymentsPdfFilters;
    total: number;
    agencyName: string;
    getClientName: (clientId: string) => string;
    getInvoiceNumber: (invoiceId: string | null) => string | null | undefined;
}

// Rendered off-screen and rasterised by html2pdf. Colours are hardcoded light
// values on purpose: html2canvas captures whatever is painted, so theme tokens
// would produce a black page whenever the app is in dark mode.
export const PaymentsPdfDocument = forwardRef<HTMLDivElement, Props>(
    function PaymentsPdfDocument(
        { payments, filters, total, agencyName, getClientName, getInvoiceNumber },
        ref,
    ) {
        const periodLabel = filters.dateFrom || filters.dateTo
            ? `${filters.dateFrom ? format(new Date(filters.dateFrom), "MMM d, yyyy") : "Beginning"}  —  ${filters.dateTo ? format(new Date(filters.dateTo), "MMM d, yyyy") : "Today"}`
            : "All dates";

        const appliedFilters = [
            filters.clientName !== "All Clients" ? `Client: ${filters.clientName}` : null,
            filters.method !== "all" ? `Method: ${filters.method}` : null,
            filters.search ? `Search: "${filters.search}"` : null,
        ].filter(Boolean) as string[];

        return (
            <div
                ref={ref}
                style={{
                    width: "210mm",
                    padding: "12mm",
                    background: "#ffffff",
                    color: "#111111",
                    fontFamily: "'IBM Plex Sans', sans-serif",
                    fontSize: "11px",
                    boxSizing: "border-box",
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #111111", paddingBottom: "8px" }}>
                    <div>
                        <div style={{ fontSize: "18px", fontWeight: 700, letterSpacing: "-0.01em" }}>{agencyName}</div>
                        <div style={{ fontSize: "13px", fontWeight: 600, marginTop: "2px" }}>Payment Report</div>
                    </div>
                    <div style={{ textAlign: "right", fontSize: "10px", color: "#555555" }}>
                        <div>Generated {format(new Date(), "MMM d, yyyy")}</div>
                        <div>{payments.length} {payments.length === 1 ? "record" : "records"}</div>
                    </div>
                </div>

                <div style={{ marginTop: "8px", fontSize: "10px", color: "#333333" }}>
                    <div><strong>Period:</strong> {periodLabel}</div>
                    {appliedFilters.length > 0 && (
                        <div style={{ marginTop: "2px" }}><strong>Filters:</strong> {appliedFilters.join("   ·   ")}</div>
                    )}
                </div>

                <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "10px" }}>
                    <thead>
                        <tr style={{ background: "#f1f1f1" }}>
                            <th style={thStyle}>Date</th>
                            <th style={thStyle}>Client</th>
                            <th style={thStyle}>Invoice</th>
                            <th style={thStyle}>Method</th>
                            <th style={thStyle}>Notes</th>
                            <th style={{ ...thStyle, textAlign: "right" }}>Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {payments.map((payment) => (
                            <tr key={payment.id} style={{ borderBottom: "1px solid #e2e2e2" }}>
                                <td style={{ ...tdStyle, fontFamily: "'IBM Plex Mono', monospace", whiteSpace: "nowrap" }}>
                                    {format(new Date(payment.date), "MMM d, yyyy")}
                                </td>
                                <td style={tdStyle}>{getClientName(payment.clientId)}</td>
                                <td style={{ ...tdStyle, fontFamily: "'IBM Plex Mono', monospace" }}>
                                    {getInvoiceNumber(payment.invoiceId) || "—"}
                                </td>
                                <td style={tdStyle}>{payment.method}</td>
                                <td style={{ ...tdStyle, color: "#555555" }}>{payment.notes || "—"}</td>
                                <td style={{
                                    ...tdStyle,
                                    textAlign: "right",
                                    fontFamily: "'IBM Plex Mono', monospace",
                                    fontWeight: 700,
                                    whiteSpace: "nowrap",
                                    color: payment.amount < 0 ? "#b91c1c" : "#15803d",
                                }}>
                                    {payment.amount < 0 ? "-" : "+"}{formatCurrency(Math.abs(payment.amount))}
                                </td>
                            </tr>
                        ))}
                        {payments.length === 0 && (
                            <tr>
                                <td colSpan={6} style={{ ...tdStyle, textAlign: "center", color: "#777777", padding: "18px 6px" }}>
                                    No payments match the selected filters.
                                </td>
                            </tr>
                        )}
                    </tbody>
                    <tfoot>
                        <tr style={{ borderTop: "2px solid #111111" }}>
                            <td colSpan={5} style={{ ...tdStyle, textAlign: "right", fontWeight: 700 }}>Total Received</td>
                            <td style={{
                                ...tdStyle,
                                textAlign: "right",
                                fontFamily: "'IBM Plex Mono', monospace",
                                fontWeight: 700,
                                fontSize: "13px",
                                whiteSpace: "nowrap",
                            }}>
                                {formatCurrency(total)}
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        );
    },
);

const thStyle: React.CSSProperties = {
    textAlign: "left",
    padding: "6px",
    fontSize: "9px",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    borderBottom: "1px solid #cccccc",
};

const tdStyle: React.CSSProperties = {
    padding: "5px 6px",
    verticalAlign: "top",
};
