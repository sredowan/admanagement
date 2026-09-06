import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "@/lib/date";
import { formatCurrency } from "@/lib/currency";
import { getCategoryIcon, getCategoryColor } from "./constants";
import type { Expense } from "@shared/schema";

interface Props {
    expenses: Expense[] | undefined;
    onDelete: (id: string) => void;
}

export function RecentExpensesList({ expenses, onDelete }: Props) {
    const recent = expenses
        ? [...expenses]
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .slice(0, 10)
        : [];

    return (
        <Card className="lg:col-span-2">
            <CardHeader>
                <CardTitle>Recent Expenses</CardTitle>
                <CardDescription>Last 10 transactions</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-3">
                    {recent.map((expense) => {
                        const IconComponent = getCategoryIcon(expense.category);
                        const colorClass = getCategoryColor(expense.category);
                        return (
                            <div key={expense.id} className="flex items-center justify-between py-2 border-b last:border-0">
                                <div className="flex items-center gap-3">
                                    <div className={cn("h-10 w-10 rounded flex items-center justify-center", colorClass)}>
                                        <IconComponent className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <p className="font-medium">{expense.category}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {format(new Date(expense.date), "MMM d, yyyy")} {expense.description && `• ${expense.description}`}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="font-bold text-red-600 font-mono">-{formatCurrency(expense.amount)}</span>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        aria-label="Delete expense"
                                        onClick={() => onDelete(expense.id)}
                                    >
                                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-red-500" />
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                    {recent.length === 0 && (
                        <p className="text-center text-muted-foreground py-8">No expenses recorded yet</p>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
