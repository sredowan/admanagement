import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, TrendingDown, Calendar, BarChart3, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/currency";
import type { ExpenseAnalytics } from "./use-expense-analytics";

interface Props {
    totalBalance: number;
    accountCount: number;
    analytics: ExpenseAnalytics | null;
}

export function ExpenseSummaryCards({ totalBalance, accountCount, analytics }: Props) {
    const percentChange = analytics?.percentChange || 0;

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border-blue-200 dark:border-blue-800">
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-blue-700 dark:text-blue-400 flex items-center gap-2">
                        <Wallet className="h-4 w-4" /> Total Balance
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-blue-700 dark:text-blue-300 font-mono">
                        {formatCurrency(totalBalance)}
                    </div>
                    <p className="text-xs text-blue-600/70 dark:text-blue-400/70 mt-1">
                        Across {accountCount} accounts
                    </p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <TrendingDown className="h-4 w-4" /> Period Expenses
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-red-600 font-mono">
                        -{formatCurrency(analytics?.totalExpenses || 0)}
                    </div>
                    <div className="flex items-center gap-1 mt-1">
                        {percentChange > 0 ? (
                            <ArrowUpRight className="h-3 w-3 text-red-500" />
                        ) : percentChange < 0 ? (
                            <ArrowDownRight className="h-3 w-3 text-green-500" />
                        ) : null}
                        <span className={cn("text-xs", percentChange > 0 ? "text-red-500" : "text-green-500")}>
                            {Math.abs(percentChange).toFixed(1)}% vs last month
                        </span>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <Calendar className="h-4 w-4" /> Daily Average
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold font-mono">
                        {formatCurrency(analytics?.dailyAverage || 0)}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                        {analytics?.expenseCount || 0} transactions
                    </p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <BarChart3 className="h-4 w-4" /> Top Category
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {analytics?.topCategory ? (
                        <>
                            <div className="text-2xl font-bold">{analytics.topCategory[0]}</div>
                            <p className="text-xs text-muted-foreground mt-1">
                                {formatCurrency(analytics.topCategory[1])}
                                ({((analytics.topCategory[1] / (analytics.totalExpenses || 1)) * 100).toFixed(0)}% of total)
                            </p>
                        </>
                    ) : (
                        <div className="text-muted-foreground">No data</div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
