import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Wallet, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/currency";
import { getAccountIcon } from "./constants";
import type { Account } from "@shared/schema";

interface Props {
    accounts: Account[] | undefined;
    onEdit: (account: Account) => void;
    onDelete: (id: string) => void;
}

export function AccountBalanceCards({ accounts, onEdit, onDelete }: Props) {
    return (
        <div>
            <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Wallet className="h-5 w-5" /> Accounts
            </h2>
            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
                {accounts?.map((account) => {
                    const IconComponent = getAccountIcon(account.type);
                    return (
                        <Card key={account.id} className="hover:shadow-md transition-shadow">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <div className="flex items-center gap-2">
                                    <div className={cn(
                                        "h-8 w-8 rounded-full flex items-center justify-center",
                                        (account.type === "Bank" || account.type === "Financial Statement") ? "bg-blue-100 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400" :
                                            account.type === "Mobile" ? "bg-pink-100 text-pink-600 dark:bg-pink-950/40 dark:text-pink-400" :
                                                "bg-green-100 text-green-600 dark:bg-green-950/40 dark:text-green-400"
                                    )}>
                                        <IconComponent className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-sm font-medium">{account.name}</CardTitle>
                                        <p className="text-xs text-muted-foreground">
                                            {account.type === "Financial Statement" ? "Bank Account" : account.type === "Mobile" ? "Mobile Banking" : account.type}
                                        </p>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className={cn(
                                    "text-xl font-bold font-mono",
                                    (account.balance || 0) >= 0 ? "text-green-600" : "text-red-600"
                                )}>
                                    {formatCurrency(account.balance || 0)}
                                </div>
                                <div className="flex gap-2 mt-2">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 text-xs px-2"
                                        onClick={() => onEdit(account)}
                                    >
                                        <Pencil className="h-3 w-3 mr-1" /> Edit
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 text-xs text-red-500 hover:text-red-600 px-2"
                                        onClick={() => onDelete(account.id)}
                                    >
                                        <Trash2 className="h-3 w-3 mr-1" /> Delete
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
                {(!accounts || accounts.length === 0) && (
                    <Card className="border-dashed">
                        <CardContent className="flex items-center justify-center py-8 text-muted-foreground">
                            No accounts yet. Create one below.
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}
