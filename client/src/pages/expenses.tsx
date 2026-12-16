import { useState, useMemo } from "react";
import { Link } from "wouter";
import {
    startOfMonth,
    endOfMonth,
    subMonths,
    startOfYear,
    endOfYear,
    startOfQuarter,
    endOfQuarter,
} from "date-fns";
import {
    Plus,
    Receipt,
    Tag,
    ArrowRightLeft,
    Search,
    Filter,
    RotateCcw,
    Edit,
    Trash2,
    Building2,
    CreditCard,
    DollarSign,
    PieChart,
    Layers,
    User,
    ArrowUpRight,
    ArrowDownLeft,
    CheckCircle2,
    Calendar as CalendarIcon,
    Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { format } from "@/lib/date";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

import { useExpensesData } from "@/components/expenses/use-expenses-data";
import { useExpenseCategories } from "@/components/expenses/use-expense-categories";
import { ManageCategoriesDialog } from "@/components/expenses/manage-categories-dialog";
import { ExpenseDialog } from "@/components/expenses/expense-dialog";
import { TransferDialog } from "@/components/expenses/transfer-dialog";
import {
    getCategoryIcon,
    getCategoryColor,
    getAccountIcon,
} from "@/components/expenses/constants";
import type { Expense } from "@shared/schema";

export default function ExpensesPage() {
    // Date Filters
    const [dateFrom, setDateFrom] = useState(format(startOfMonth(new Date()), "yyyy-MM-dd"));
    const [dateTo, setDateTo] = useState(format(endOfMonth(new Date()), "yyyy-MM-dd"));
    const [activePreset, setActivePreset] = useState<string>("this-month");

    // Attribute Filters
    const [selectedCategory, setSelectedCategory] = useState<string>("all");
    const [selectedAccount, setSelectedAccount] = useState<string>("all");
    const [selectedSpendingType, setSelectedSpendingType] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState("");

    // Dialog States
    const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
    const [expenseToEdit, setExpenseToEdit] = useState<Expense | null>(null);
    const [categoriesDialogOpen, setCategoriesDialogOpen] = useState(false);

    // Data Hooks
    const {
        accounts,
        expenses = [],
        clients = [],
        transferForm,
        transferDialogOpen,
        setTransferDialogOpen,
        createExpenseMutation,
        updateExpenseMutation,
        deleteExpenseMutation,
    } = useExpensesData();

    const {
        categories,
        customCategories,
        addCategory,
        deleteCategory,
        isAdding: isAddingCategory,
        isDeleting: isDeletingCategory,
    } = useExpenseCategories(expenses);

    // Date Range Presets Helper
    const handlePreset = (preset: "this-month" | "last-month" | "this-quarter" | "this-year" | "all") => {
        setActivePreset(preset);
        const now = new Date();
        if (preset === "all") {
            setDateFrom("");
            setDateTo("");
        } else if (preset === "this-month") {
            setDateFrom(format(startOfMonth(now), "yyyy-MM-dd"));
            setDateTo(format(endOfMonth(now), "yyyy-MM-dd"));
        } else if (preset === "last-month") {
            const prev = subMonths(now, 1);
            setDateFrom(format(startOfMonth(prev), "yyyy-MM-dd"));
            setDateTo(format(endOfMonth(prev), "yyyy-MM-dd"));
        } else if (preset === "this-quarter") {
            setDateFrom(format(startOfQuarter(now), "yyyy-MM-dd"));
            setDateTo(format(endOfQuarter(now), "yyyy-MM-dd"));
        } else if (preset === "this-year") {
            setDateFrom(format(startOfYear(now), "yyyy-MM-dd"));
            setDateTo(format(endOfYear(now), "yyyy-MM-dd"));
        }
    };

    // Filtered Expenses
    const filteredExpenses = useMemo(() => {
        return expenses.filter((e) => {
            // Date Filter
            if (dateFrom && e.date < dateFrom) return false;
            if (dateTo && e.date > dateTo) return false;

            // Category Filter
            if (selectedCategory !== "all" && e.category !== selectedCategory) return false;

            // Account Filter
            if (selectedAccount !== "all" && e.accountId !== selectedAccount) return false;

            // Spending Type Filter
            if (selectedSpendingType !== "all" && e.spendingType !== selectedSpendingType) return false;

            // Search Query Filter
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const descMatch = (e.description || "").toLowerCase().includes(q);
                const catMatch = (e.category || "").toLowerCase().includes(q);
                const clientMatch = e.linkedClientId
                    ? (clients.find((c) => c.id === e.linkedClientId)?.companyName || "").toLowerCase().includes(q)
                    : false;
                const accountMatch = (accounts?.find((a) => a.id === e.accountId)?.name || "").toLowerCase().includes(q);

                if (!descMatch && !catMatch && !clientMatch && !accountMatch) {
                    return false;
                }
            }

            return true;
        });
    }, [expenses, dateFrom, dateTo, selectedCategory, selectedAccount, selectedSpendingType, searchQuery, clients, accounts]);

    // Financial Metrics & Analytics
    const metrics = useMemo(() => {
        const total = filteredExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
        const agencyTotal = filteredExpenses
            .filter((e) => e.spendingType === "Agency")
            .reduce((sum, e) => sum + Number(e.amount || 0), 0);
        const clientTotal = filteredExpenses
            .filter((e) => e.spendingType === "Client")
            .reduce((sum, e) => sum + Number(e.amount || 0), 0);

        // Group by category
        const catMap: Record<string, { amount: number; count: number }> = {};
        filteredExpenses.forEach((e) => {
            const cat = e.category || "Misc";
            if (!catMap[cat]) catMap[cat] = { amount: 0, count: 0 };
            catMap[cat].amount += Number(e.amount || 0);
            catMap[cat].count += 1;
        });

        // Sorted categories by spend
        const sortedCategories = Object.entries(catMap)
            .map(([name, data]) => ({
                name,
                amount: data.amount,
                count: data.count,
                percentage: total > 0 ? (data.amount / total) * 100 : 0,
            }))
            .sort((a, b) => b.amount - a.amount);

        const topCat = sortedCategories[0] || null;

        // Current calendar month spend (independent of filter)
        const currentMonthStr = format(new Date(), "yyyy-MM");
        const thisMonthSpend = expenses
            .filter((e) => e.date.startsWith(currentMonthStr))
            .reduce((sum, e) => sum + Number(e.amount || 0), 0);

        return {
            total,
            agencyTotal,
            clientTotal,
            sortedCategories,
            topCat,
            thisMonthSpend,
            count: filteredExpenses.length,
        };
    }, [filteredExpenses, expenses]);

    // Handle Delete
    const handleDeleteExpense = (expense: Expense) => {
        if (
            confirm(
                `Are you sure you want to delete this expense of ${formatCurrency(expense.amount)} (${expense.category})? The deducted balance will be restored to its account.`
            )
        ) {
            deleteExpenseMutation.mutate(expense.id);
        }
    };

    // Handle Edit
    const handleEditClick = (expense: Expense) => {
        setExpenseToEdit(expense);
        setExpenseDialogOpen(true);
    };

    // Handle Form Submit (Add or Edit)
    const handleExpenseSubmit = async (data: {
        date: string;
        amount: number;
        category: string;
        description: string;
        accountId: string;
        spendingType: "Agency" | "Client";
        linkedClientId: string | null;
    }) => {
        if (expenseToEdit) {
            await updateExpenseMutation.mutateAsync({
                id: expenseToEdit.id,
                data,
            });
        } else {
            await createExpenseMutation.mutateAsync(data);
        }
    };

    const hasActiveFilters =
        selectedCategory !== "all" ||
        selectedAccount !== "all" ||
        selectedSpendingType !== "all" ||
        searchQuery.trim() !== "" ||
        !dateFrom ||
        !dateTo;

    const resetFilters = () => {
        setSelectedCategory("all");
        setSelectedAccount("all");
        setSelectedSpendingType("all");
        setSearchQuery("");
        handlePreset("this-month");
    };

    return (
        <div className="p-4 sm:p-6 pb-24 md:pb-6 space-y-4 sm:space-y-6">
            {/* Top Header & Action Controls */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-3xl font-bold tracking-tight" data-testid="text-expenses-title">
                            Expenses
                        </h1>
                        <Badge variant="outline" className="text-xs">
                            Operations & Overhead
                        </Badge>
                    </div>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Track, categorize, and monitor agency and client expenditures
                    </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                    <Link href="/accounting">
                        <Button
                            variant="outline"
                            data-testid="button-view-bank-accounts"
                        >
                            <Wallet className="mr-2 h-4 w-4" />
                            Bank Accounts
                        </Button>
                    </Link>

                    <Button
                        variant="outline"
                        onClick={() => setCategoriesDialogOpen(true)}
                        data-testid="button-manage-categories"
                    >
                        <Tag className="mr-2 h-4 w-4" />
                        Manage Categories
                    </Button>

                    <Button
                        variant="outline"
                        onClick={() => setTransferDialogOpen(true)}
                        data-testid="button-transfer-money"
                    >
                        <ArrowRightLeft className="mr-2 h-4 w-4" />
                        Transfer Money
                    </Button>

                    <Button
                        onClick={() => {
                            setExpenseToEdit(null);
                            setExpenseDialogOpen(true);
                        }}
                        data-testid="button-add-expense"
                    >
                        <Plus className="mr-2 h-4 w-4" />
                        Record Expense
                    </Button>
                </div>
            </div>

            {/* Executive KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Period Spend */}
                <Card className="border-l-4 border-l-rose-500">
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Period Spending
                        </CardTitle>
                        <div className="h-8 w-8 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                            <Receipt className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
                            {formatCurrency(metrics.total)}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            {metrics.count} {metrics.count === 1 ? "expense" : "expenses"} in filtered period
                        </p>
                    </CardContent>
                </Card>

                {/* This Month Spending */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            This Month's Spending
                        </CardTitle>
                        <div className="h-8 w-8 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                            <CalendarIcon className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold font-mono">
                            {formatCurrency(metrics.thisMonthSpend)}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Calendar month ({format(new Date(), "MMMM yyyy")})
                        </p>
                    </CardContent>
                </Card>

                {/* Top Spending Category */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Top Category
                        </CardTitle>
                        <div className="h-8 w-8 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                            <PieChart className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        {metrics.topCat ? (
                            <>
                                <div className="text-2xl font-bold truncate">
                                    {metrics.topCat.name}
                                </div>
                                <p className="text-xs text-muted-foreground mt-1 font-mono">
                                    {formatCurrency(metrics.topCat.amount)} ({metrics.topCat.percentage.toFixed(1)}% of total)
                                </p>
                            </>
                        ) : (
                            <>
                                <div className="text-2xl font-bold text-muted-foreground">-</div>
                                <p className="text-xs text-muted-foreground mt-1">No expenses in period</p>
                            </>
                        )}
                    </CardContent>
                </Card>

                {/* Agency vs Client Overhead */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Cost Classification
                        </CardTitle>
                        <div className="h-8 w-8 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                            <Layers className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between text-xs font-mono font-semibold">
                            <span className="text-muted-foreground">Agency: {formatCurrency(metrics.agencyTotal)}</span>
                            <span className="text-primary">Client: {formatCurrency(metrics.clientTotal)}</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2 mt-2 overflow-hidden flex">
                            <div
                                className="bg-muted-foreground/60 h-full transition-all"
                                style={{
                                    width: `${metrics.total > 0 ? (metrics.agencyTotal / metrics.total) * 100 : 50}%`,
                                }}
                                title="Agency Overhead"
                            />
                            <div
                                className="bg-primary h-full transition-all"
                                style={{
                                    width: `${metrics.total > 0 ? (metrics.clientTotal / metrics.total) * 100 : 50}%`,
                                }}
                                title="Client Rebillable"
                            />
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1.5 flex justify-between">
                            <span>Overhead: {metrics.total > 0 ? ((metrics.agencyTotal / metrics.total) * 100).toFixed(0) : 0}%</span>
                            <span>Rebillable: {metrics.total > 0 ? ((metrics.clientTotal / metrics.total) * 100).toFixed(0) : 0}%</span>
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Category Breakdown & Distribution Bar */}
            {metrics.sortedCategories.length > 0 && (
                <Card>
                    <CardHeader className="p-4 pb-2">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-sm font-semibold flex items-center gap-2">
                                <Tag className="h-4 w-4 text-primary" />
                                Category Distribution (Click to filter)
                            </CardTitle>
                            {selectedCategory !== "all" && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 text-xs text-muted-foreground"
                                    onClick={() => setSelectedCategory("all")}
                                >
                                    Clear Category Filter
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="p-4 pt-1 space-y-3">
                        {/* Visual Segment Bar */}
                        <div className="w-full bg-muted h-3 rounded-full overflow-hidden flex">
                            {metrics.sortedCategories.map((cat, i) => (
                                <div
                                    key={cat.name}
                                    style={{ width: `${Math.max(cat.percentage, 1)}%` }}
                                    className={cn(
                                        "h-full transition-all border-r border-background/20 last:border-r-0 cursor-pointer",
                                        getCategoryColor(cat.name).split(" ")[0].replace("/10", "/80")
                                    )}
                                    title={`${cat.name}: ${formatCurrency(cat.amount)} (${cat.percentage.toFixed(1)}%)`}
                                    onClick={() =>
                                        setSelectedCategory(selectedCategory === cat.name ? "all" : cat.name)
                                    }
                                />
                            ))}
                        </div>

                        {/* Interactive Category Chips */}
                        <div className="flex items-center gap-2 flex-wrap pt-1">
                            {metrics.sortedCategories.map((cat) => {
                                const Icon = getCategoryIcon(cat.name);
                                const isSelected = selectedCategory === cat.name;

                                return (
                                    <button
                                        key={cat.name}
                                        type="button"
                                        onClick={() =>
                                            setSelectedCategory(isSelected ? "all" : cat.name)
                                        }
                                        className={cn(
                                            "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-all cursor-pointer",
                                            isSelected
                                                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                                                : "bg-background/80 hover:bg-muted text-foreground border-border"
                                        )}
                                    >
                                        <Icon className="h-3 w-3 shrink-0" />
                                        <span>{cat.name}</span>
                                        <span className="font-mono text-[11px] opacity-80">
                                            {formatCurrency(cat.amount)}
                                        </span>
                                        <span className="text-[10px] opacity-70">
                                            ({cat.percentage.toFixed(0)}%)
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Multi-Dimensional Filter Toolbar */}
            <Card>
                <CardContent className="p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                        {/* Search Input */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Search
                            </label>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                <Input
                                    placeholder="Search description, vendor..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-8 h-9 text-xs"
                                    data-testid="input-search-expenses"
                                />
                            </div>
                        </div>

                        {/* Category Filter Dropdown */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Filter by Category
                            </label>
                            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                                <SelectTrigger className="h-9 text-xs" data-testid="select-filter-category">
                                    <SelectValue placeholder="All Categories" />
                                </SelectTrigger>
                                <SelectContent className="max-h-60">
                                    <SelectItem value="all">All Categories ({categories.length})</SelectItem>
                                    {categories.map((cat) => {
                                        const count = expenses.filter((e) => e.category === cat).length;
                                        return (
                                            <SelectItem key={cat} value={cat}>
                                                {cat} {count > 0 ? `(${count})` : ""}
                                            </SelectItem>
                                        );
                                    })}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Account Filter */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Paid From Account
                            </label>
                            <Select value={selectedAccount} onValueChange={setSelectedAccount}>
                                <SelectTrigger className="h-9 text-xs" data-testid="select-filter-account">
                                    <SelectValue placeholder="All Accounts" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Accounts ({accounts?.length || 0})</SelectItem>
                                    {accounts?.map((acc) => (
                                        <SelectItem key={acc.id} value={acc.id}>
                                            {acc.name} ({acc.type})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Spending Type Filter */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Spending Type
                            </label>
                            <Select value={selectedSpendingType} onValueChange={setSelectedSpendingType}>
                                <SelectTrigger className="h-9 text-xs" data-testid="select-filter-type">
                                    <SelectValue placeholder="All Types" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Spending Types</SelectItem>
                                    <SelectItem value="Agency">Agency Overhead</SelectItem>
                                    <SelectItem value="Client">Client Rebillable</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Date Presets and Pickers */}
                    <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs text-muted-foreground mr-1">Period:</span>
                            <Button
                                variant={activePreset === "this-month" ? "secondary" : "ghost"}
                                size="sm"
                                className="h-7 text-xs px-2.5"
                                onClick={() => handlePreset("this-month")}
                            >
                                This Month
                            </Button>
                            <Button
                                variant={activePreset === "last-month" ? "secondary" : "ghost"}
                                size="sm"
                                className="h-7 text-xs px-2.5"
                                onClick={() => handlePreset("last-month")}
                            >
                                Last Month
                            </Button>
                            <Button
                                variant={activePreset === "this-quarter" ? "secondary" : "ghost"}
                                size="sm"
                                className="h-7 text-xs px-2.5"
                                onClick={() => handlePreset("this-quarter")}
                            >
                                This Quarter
                            </Button>
                            <Button
                                variant={activePreset === "this-year" ? "secondary" : "ghost"}
                                size="sm"
                                className="h-7 text-xs px-2.5"
                                onClick={() => handlePreset("this-year")}
                            >
                                This Year
                            </Button>
                            <Button
                                variant={activePreset === "all" ? "secondary" : "ghost"}
                                size="sm"
                                className="h-7 text-xs px-2.5"
                                onClick={() => handlePreset("all")}
                            >
                                All Time
                            </Button>
                        </div>

                        <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1.5">
                                <span className="text-xs text-muted-foreground">From:</span>
                                <Input
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => {
                                        setDateFrom(e.target.value);
                                        setActivePreset("custom");
                                    }}
                                    className="h-7 w-32 text-xs"
                                />
                                <span className="text-xs text-muted-foreground">To:</span>
                                <Input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => {
                                        setDateTo(e.target.value);
                                        setActivePreset("custom");
                                    }}
                                    className="h-7 w-32 text-xs"
                                />
                            </div>

                            {hasActiveFilters && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 text-xs text-muted-foreground hover:text-foreground"
                                    onClick={resetFilters}
                                >
                                    <RotateCcw className="h-3 w-3 mr-1" />
                                    Reset
                                </Button>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Professional Detailed Expenses Data Table */}
            <Card>
                <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
                    <div>
                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                            <Receipt className="h-4 w-4 text-primary" />
                            Expense Ledger
                        </CardTitle>
                        <CardDescription className="text-xs mt-0.5">
                            Showing {filteredExpenses.length} of {expenses.length} recorded expenditures
                        </CardDescription>
                    </div>

                    <div className="text-right">
                        <span className="text-xs text-muted-foreground">Filtered Total:</span>
                        <div className="text-lg font-mono font-bold text-rose-600 dark:text-rose-400">
                            {formatCurrency(metrics.total)}
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/40 hover:bg-muted/40">
                                    <TableHead className="w-[120px]">Date</TableHead>
                                    <TableHead>Description / Vendor</TableHead>
                                    <TableHead className="w-[180px]">Category</TableHead>
                                    <TableHead className="w-[160px]">Account / Source</TableHead>
                                    <TableHead className="w-[140px]">Type</TableHead>
                                    <TableHead className="text-right w-[140px]">Amount</TableHead>
                                    <TableHead className="text-right w-[100px]">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredExpenses.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                                            <Receipt className="h-8 w-8 mx-auto mb-2 opacity-40" />
                                            <p className="text-sm font-medium">No expenses match your active filters.</p>
                                            <p className="text-xs mt-1">Try resetting the filters or record a new expense.</p>
                                            {hasActiveFilters && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={resetFilters}
                                                    className="mt-3 text-xs"
                                                >
                                                    Reset All Filters
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredExpenses.map((expense) => {
                                        const Icon = getCategoryIcon(expense.category);
                                        const colorClass = getCategoryColor(expense.category);
                                        const account = accounts?.find((a) => a.id === expense.accountId);
                                        const linkedClient = expense.linkedClientId
                                            ? clients.find((c) => c.id === expense.linkedClientId)
                                            : null;

                                        return (
                                            <TableRow key={expense.id} className="hover:bg-muted/30">
                                                {/* Date */}
                                                <TableCell className="font-mono text-xs">
                                                    {format(new Date(expense.date), "MMM d, yyyy")}
                                                </TableCell>

                                                {/* Description */}
                                                <TableCell>
                                                    <div className="font-medium text-sm">
                                                        {expense.description || expense.category}
                                                    </div>
                                                    {linkedClient && (
                                                        <div className="text-xs text-primary font-medium flex items-center gap-1 mt-0.5">
                                                            <User className="h-3 w-3" />
                                                            {linkedClient.companyName}
                                                        </div>
                                                    )}
                                                </TableCell>

                                                {/* Category */}
                                                <TableCell>
                                                    <Badge
                                                        variant="outline"
                                                        className={cn(
                                                            "capitalize text-xs font-semibold flex items-center gap-1.5 w-fit",
                                                            colorClass
                                                        )}
                                                    >
                                                        <Icon className="h-3.5 w-3.5 shrink-0" />
                                                        <span>{expense.category}</span>
                                                    </Badge>
                                                </TableCell>

                                                {/* Account / Source */}
                                                <TableCell>
                                                    <div className="text-xs font-medium">
                                                        {account ? account.name : "Unknown Account"}
                                                    </div>
                                                    <div className="text-[10px] text-muted-foreground">
                                                        {account ? account.type : "Direct"}
                                                    </div>
                                                </TableCell>

                                                {/* Spending Type */}
                                                <TableCell>
                                                    <Badge
                                                        variant={expense.spendingType === "Client" ? "secondary" : "outline"}
                                                        className="text-[11px] font-medium"
                                                    >
                                                        {expense.spendingType === "Client" ? "Client Rebillable" : "Agency Cost"}
                                                    </Badge>
                                                </TableCell>

                                                {/* Amount */}
                                                <TableCell className="text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                                                    {formatCurrency(Number(expense.amount || 0))}
                                                </TableCell>

                                                {/* Actions */}
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                                            onClick={() => handleEditClick(expense)}
                                                            title="Edit Expense"
                                                            aria-label={`Edit expense ${expense.id}`}
                                                        >
                                                            <Edit className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                                            onClick={() => handleDeleteExpense(expense)}
                                                            title="Delete Expense"
                                                            aria-label={`Delete expense ${expense.id}`}
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Table Footer Summary Row */}
                    {filteredExpenses.length > 0 && (
                        <div className="p-3 bg-muted/20 border-t flex items-center justify-between text-xs font-semibold px-4">
                            <span className="text-muted-foreground">
                                Total Filtered ({filteredExpenses.length} transactions):
                            </span>
                            <span className="font-mono text-base text-rose-600 dark:text-rose-400 font-bold">
                                {formatCurrency(metrics.total)}
                            </span>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Record / Edit Expense Modal Dialog */}
            <ExpenseDialog
                open={expenseDialogOpen}
                onOpenChange={setExpenseDialogOpen}
                categories={categories}
                accounts={accounts}
                clients={clients}
                expenseToEdit={expenseToEdit}
                onSubmit={handleExpenseSubmit}
                onAddCategory={addCategory}
                isSubmitting={createExpenseMutation.isPending || updateExpenseMutation.isPending}
            />

            {/* Manage Categories Modal Dialog */}
            <ManageCategoriesDialog
                open={categoriesDialogOpen}
                onOpenChange={setCategoriesDialogOpen}
                categories={categories}
                customCategories={customCategories}
                expenses={expenses}
                onAddCategory={addCategory}
                onDeleteCategory={deleteCategory}
                isAdding={isAddingCategory}
                isDeleting={isDeletingCategory}
            />

            {/* Money Transfer Modal Dialog */}
            <TransferDialog
                open={transferDialogOpen}
                onOpenChange={setTransferDialogOpen}
                form={transferForm}
                accounts={accounts}
                onSubmit={(data) => useExpensesData().createTransferMutation.mutate(data)}
                isPending={useExpensesData().createTransferMutation.isPending}
            />
        </div>
    );
}
