import { useMemo } from "react";
import { isWithinInterval, parseISO, subMonths } from "date-fns";
import type { Account, Expense } from "@shared/schema";

export interface DateFilter {
    start: string;
    end: string;
}

export interface ExpenseAnalytics {
    totalExpenses: number;
    prevTotalExpenses: number;
    percentChange: number;
    categoryBreakdown: Record<string, number>;
    topCategory: [string, number] | undefined;
    chartData: { name: string; amount: number; percent: number }[];
    dailyAverage: number;
    expenseCount: number;
    filteredExpenses: Expense[];
}

export function useExpenseAnalytics(
    expenses: Expense[] | undefined,
    dateFilter: DateFilter,
): ExpenseAnalytics | null {
    return useMemo(() => {
        if (!expenses) return null;

        const isDateMatch = (dateStr: string) => {
            try {
                return isWithinInterval(parseISO(dateStr), {
                    start: parseISO(dateFilter.start),
                    end: parseISO(dateFilter.end),
                });
            } catch { return false; }
        };

        // Current period expenses
        const currentPeriodExpenses = expenses.filter(e => isDateMatch(e.date));
        const totalExpenses = currentPeriodExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

        // Previous period for comparison
        const prevStart = subMonths(parseISO(dateFilter.start), 1);
        const prevEnd = subMonths(parseISO(dateFilter.end), 1);
        const prevPeriodExpenses = expenses.filter(e => {
            try {
                return isWithinInterval(parseISO(e.date), { start: prevStart, end: prevEnd });
            } catch { return false; }
        });
        const prevTotalExpenses = prevPeriodExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

        const percentChange = prevTotalExpenses > 0
            ? ((totalExpenses - prevTotalExpenses) / prevTotalExpenses) * 100
            : 0;

        const categoryBreakdown: Record<string, number> = {};
        currentPeriodExpenses.forEach(e => {
            categoryBreakdown[e.category] = (categoryBreakdown[e.category] || 0) + Number(e.amount);
        });

        const topCategory = Object.entries(categoryBreakdown)
            .sort((a, b) => b[1] - a[1])[0];

        const chartData = Object.entries(categoryBreakdown).map(([name, value]) => ({
            name,
            amount: value,
            percent: totalExpenses > 0 ? (value / totalExpenses) * 100 : 0,
        }));

        const daysDiff = Math.max(1, Math.ceil(
            (parseISO(dateFilter.end).getTime() - parseISO(dateFilter.start).getTime()) / (1000 * 60 * 60 * 24)
        ));
        const dailyAverage = totalExpenses / daysDiff;

        return {
            totalExpenses,
            prevTotalExpenses,
            percentChange,
            categoryBreakdown,
            topCategory,
            chartData,
            dailyAverage,
            expenseCount: currentPeriodExpenses.length,
            filteredExpenses: currentPeriodExpenses,
        };
    }, [expenses, dateFilter]);
}

export function useTotalBalance(accounts: Account[] | undefined): number {
    return useMemo(
        () => accounts?.reduce((sum, acc) => sum + (acc.balance || 0), 0) || 0,
        [accounts],
    );
}
