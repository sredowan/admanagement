import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "@/lib/date";
import { formatCurrency } from "@/lib/currency";
import type { Account, Transfer } from "@shared/schema";

interface Props {
    transfers: Transfer[] | undefined;
    accounts: Account[] | undefined;
}

export function TransferHistoryTable({ transfers, accounts }: Props) {
    const accountName = (id: string) => accounts?.find(a => a.id === id)?.name || "Unknown";

    return (
        <Card>
            <CardHeader>
                <CardTitle>Transfer History</CardTitle>
                <CardDescription>Recent account-to-account transfers</CardDescription>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>From</TableHead>
                            <TableHead>To</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead className="text-right">Amount</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {transfers?.map((transfer) => (
                            <TableRow key={transfer.id}>
                                <TableCell className="font-mono text-xs">
                                    {format(new Date(transfer.date), "MMM d, yyyy")}
                                </TableCell>
                                <TableCell>{accountName(transfer.fromAccountId)}</TableCell>
                                <TableCell>{accountName(transfer.toAccountId)}</TableCell>
                                <TableCell className="text-muted-foreground text-sm">{transfer.notes || "-"}</TableCell>
                                <TableCell className="text-right font-mono font-bold">
                                    {formatCurrency(transfer.amount)}
                                </TableCell>
                            </TableRow>
                        ))}
                        {(!transfers || transfers.length === 0) && (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                                    No transfers recorded yet
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}
