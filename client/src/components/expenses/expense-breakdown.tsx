import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from "recharts";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/currency";
import { getCategoryIcon, getCategoryColor } from "./constants";
import type { ExpenseAnalytics } from "./use-expense-analytics";

interface Props {
    analytics: ExpenseAnalytics | null;
}

export function ExpenseBreakdown({ analytics }: Props) {
    const hasData = !!analytics?.chartData && analytics.chartData.length > 0;

    return (
        <div className="grid gap-6 lg:grid-cols-2">
            <Card>
                <CardHeader>
                    <CardTitle>Expense by Category</CardTitle>
                    <CardDescription>Breakdown of expenses in selected period</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        {analytics?.chartData.map((cat) => {
                            const IconComponent = getCategoryIcon(cat.name);
                            const colorClass = getCategoryColor(cat.name);
                            return (
                                <div key={cat.name} className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className={cn("h-8 w-8 rounded flex items-center justify-center", colorClass)}>
                                                <IconComponent className="h-4 w-4" />
                                            </div>
                                            <span className="font-medium">{cat.name}</span>
                                        </div>
                                        <div className="text-right">
                                            <span className="font-mono font-bold">{formatCurrency(cat.amount)}</span>
                                            <span className="text-xs text-muted-foreground ml-2">({cat.percent.toFixed(0)}%)</span>
                                        </div>
                                    </div>
                                    <Progress value={cat.percent} className="h-2" />
                                </div>
                            );
                        })}
                        {!hasData && (
                            <div className="text-center py-8 text-muted-foreground">
                                No expenses in this period
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Expense Distribution</CardTitle>
                    <CardDescription>Visual breakdown by category</CardDescription>
                </CardHeader>
                <CardContent className="h-[300px]">
                    {hasData ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={analytics!.chartData} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis type="number" tickFormatter={(val) => formatCurrency(val)} />
                                <YAxis type="category" dataKey="name" width={80} />
                                <Tooltip formatter={(value) => formatCurrency(value as number)} />
                                <Bar dataKey="amount" fill="hsl(var(--chart-5))" radius={[0, 4, 4, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="h-full flex items-center justify-center text-muted-foreground">
                            No data to display
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
