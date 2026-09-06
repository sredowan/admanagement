import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trash2 } from "lucide-react";
import { format } from "@/lib/date";
import { formatCurrency } from "@/lib/currency";
import type { Account, Client } from "@shared/schema";
import type { ExpenseAnalytics } from "./use-expense-analytics";

interface Props {
    analytics: ExpenseAnalytics | null;
    accounts: Account[] | undefined;
    clients: Client[] | undefined;
    onDelete: (id: string) => void;
}

const COLUMN_COUNT = 7;

export function ExpenseHistoryTable({ analytics, accounts, clients, onDelete }: Props) {
    const rows = analytics?.filteredExpenses
        ? [...analytics.filteredExpenses].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        )
        : [];

    return (
        <Card>
            <CardHeader>
                <CardTitle>Expense History</CardTitle>
                <CardDescription>
                    All expenses in selected period ({analytics?.expenseCount || 0} transactions)
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead>Account</TableHead>
                            <TableHead className="text-right">Amount</TableHead>
                            <TableHead></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map((expense) => {
                            const account = accounts?.find(a => a.id === expense.accountId);
                            return (
                                <TableRow key={expense.id}>
                                    <TableCell className="font-mono text-sm">
                                        {format(new Date(expense.date), "MMM d, yyyy")}
                                    </TableCell>
                                    <TableCell>
                                        {expense.spendingType === "Client" ? (
                                            <div className="flex flex-col">
                                                <Badge variant="secondary" className="w-fit">Client</Badge>
                                                <span className="text-[10px] text-muted-foreground truncate max-w-[100px]">
                                                    {clients?.find(c => c.id === expense.linkedClientId)?.companyName || "Unknown Client"}
                                                </span>
                                            </div>
                                        ) : (
                                            <Badge variant="outline">Agency</Badge>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{expense.category}</Badge>
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">{expense.description || "-"}</TableCell>
                                    <TableCell>{account?.name || "-"}</TableCell>
                                    <TableCell className="text-right font-mono font-bold text-red-600">
                                        -{formatCurrency(expense.amount)}
                                    </TableCell>
                                    <TableCell>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            aria-label="Delete expense"
                                            onClick={() => onDelete(expense.id)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                        {rows.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={COLUMN_COUNT} className="text-center py-8 text-muted-foreground">
                                    No expenses in this period
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}
