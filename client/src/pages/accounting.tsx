import { useState, useMemo } from "react";
import { Link } from "wouter";
import {
    Wallet,
    Building2,
    Smartphone,
    Banknote,
    ArrowRightLeft,
    Plus,
    Pencil,
    Trash2,
    Search,
    RotateCcw,
    Layers,
    CheckCircle2,
    TrendingUp,
    CreditCard,
    DollarSign,
    Receipt,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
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

import { formatCurrency } from "@/lib/currency";
import { format } from "@/lib/date";
import { cn } from "@/lib/utils";
import { useExpensesData } from "@/components/expenses/use-expenses-data";
import { getAccountIcon } from "@/components/expenses/constants";
import { TransferDialog } from "@/components/expenses/transfer-dialog";
import { EditAccountDialog } from "@/components/expenses/edit-account-dialog";
import { AccountForm } from "@/components/expenses/account-form";
import type { Account, Transfer } from "@shared/schema";

export function getAccountTypeLabel(type: string): string {
    if (type === "Financial Statement" || type === "Bank") return "Bank Account";
    if (type === "Mobile") return "Mobile Banking";
    if (type === "Cash") return "Cash";
    return type;
}

export function getAccountBadgeColor(type: string): string {
    if (type === "Financial Statement" || type === "Bank") {
        return "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30";
    }
    if (type === "Mobile") {
        return "bg-pink-500/10 text-pink-700 dark:text-pink-300 border-pink-500/30";
    }
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
}

export function getAccountIconBg(type: string): string {
    if (type === "Financial Statement" || type === "Bank") {
        return "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400";
    }
    if (type === "Mobile") {
        return "bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400";
    }
    return "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400";
}

export default function AccountingPage() {
    const [selectedTab, setSelectedTab] = useState<string>("accounts");
    const [accountTypeFilter, setAccountTypeFilter] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [addAccountDialogOpen, setAddAccountDialogOpen] = useState(false);

    const {
        accounts = [],
        transfers = [],
        accountForm,
        transferForm,
        createAccountMutation,
        deleteAccountMutation,
        updateAccountMutation,
        createTransferMutation,
        editingAccount,
        setEditingAccount,
        editAccountData,
        setEditAccountData,
        transferDialogOpen,
        setTransferDialogOpen,
        openEditDialog,
    } = useExpensesData();

    // Summary Metrics
    const metrics = useMemo(() => {
        const totalBalance = accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);
        
        const bankAccounts = accounts.filter(
            (a) => a.type === "Financial Statement" || a.type === "Bank"
        );
        const bankBalance = bankAccounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);

        const mobileAccounts = accounts.filter((a) => a.type === "Mobile");
        const mobileBalance = mobileAccounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);

        const cashAccounts = accounts.filter((a) => a.type === "Cash");
        const cashBalance = cashAccounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);

        const totalTransfersAmount = transfers.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

        return {
            totalBalance,
            bankBalance,
            bankCount: bankAccounts.length,
            mobileBalance,
            mobileCount: mobileAccounts.length,
            cashBalance,
            cashCount: cashAccounts.length,
            totalAccounts: accounts.length,
            totalTransfersCount: transfers.length,
            totalTransfersAmount,
        };
    }, [accounts, transfers]);

    // Filtered Accounts
    const filteredAccounts = useMemo(() => {
        return accounts.filter((acc) => {
            if (accountTypeFilter !== "all") {
                if (accountTypeFilter === "Bank") {
                    if (acc.type !== "Financial Statement" && acc.type !== "Bank") return false;
                } else if (acc.type !== accountTypeFilter) {
                    return false;
                }
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const nameMatch = acc.name.toLowerCase().includes(q);
                const typeMatch = getAccountTypeLabel(acc.type).toLowerCase().includes(q);
                if (!nameMatch && !typeMatch) return false;
            }

            return true;
        });
    }, [accounts, accountTypeFilter, searchQuery]);

    // Handle Delete Account
    const handleDeleteAccount = (id: string, name: string) => {
        if (confirm(`Are you sure you want to delete the account "${name}"? Existing transactions and transfers associated with this account may be affected.`)) {
            deleteAccountMutation.mutate(id);
        }
    };

    // Handle Save Account Changes
    const handleSaveAccount = () => {
        if (editingAccount) {
            updateAccountMutation.mutate({ id: editingAccount.id, data: editAccountData });
        }
    };

    // Quick Transfer from a specific account
    const handleTransferFrom = (accountId: string) => {
        transferForm.setValue("fromAccountId", accountId);
        // Find first different account as default toAccountId
        const otherAccount = accounts.find((a) => a.id !== accountId);
        if (otherAccount) {
            transferForm.setValue("toAccountId", otherAccount.id);
        }
        setTransferDialogOpen(true);
    };

    // Handle Submit from the Add Account Dialog
    const handleAddAccountSubmit = async (data: any) => {
        await createAccountMutation.mutateAsync(data);
        setAddAccountDialogOpen(false);
    };

    return (
        <div className="p-4 sm:p-6 pb-24 md:pb-6 space-y-4 sm:space-y-6">
            {/* Top Header & Actions */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-3xl font-bold tracking-tight" data-testid="text-accounting-title">
                            Accounting & Bank Accounts
                        </h1>
                        <Badge variant="outline" className="text-xs">
                            Treasury & Liquidity
                        </Badge>
                    </div>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Manage agency bank accounts, mobile financial services (bKash/Nagad), cash reserves, and fund transfers
                    </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                    <Link href="/expenses">
                        <Button
                            variant="outline"
                            data-testid="button-view-expenses"
                        >
                            <Receipt className="mr-2 h-4 w-4" />
                            Expenses & Overhead
                        </Button>
                    </Link>

                    <Button
                        variant="outline"
                        onClick={() => setTransferDialogOpen(true)}
                        data-testid="button-transfer-money"
                    >
                        <ArrowRightLeft className="mr-2 h-4 w-4" />
                        Transfer Money
                    </Button>

                    <Button
                        onClick={() => setAddAccountDialogOpen(true)}
                        data-testid="button-add-account"
                    >
                        <Plus className="mr-2 h-4 w-4" />
                        Add New Account
                    </Button>
                </div>
            </div>

            {/* KPI Financial Overview Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Liquidity */}
                <Card className="border-l-4 border-l-primary">
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Total Net Balance
                        </CardTitle>
                        <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                            <Wallet className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div
                            className={cn(
                                "text-2xl font-bold font-mono",
                                metrics.totalBalance >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                            )}
                        >
                            {formatCurrency(metrics.totalBalance)}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Across all {metrics.totalAccounts} active {metrics.totalAccounts === 1 ? "account" : "accounts"}
                        </p>
                    </CardContent>
                </Card>

                {/* Bank Accounts */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Bank Accounts
                        </CardTitle>
                        <div className="h-8 w-8 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                            <Building2 className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold font-mono">
                            {formatCurrency(metrics.bankBalance)}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            {metrics.bankCount} {metrics.bankCount === 1 ? "bank account" : "bank accounts"}
                        </p>
                    </CardContent>
                </Card>

                {/* Mobile Banking */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Mobile Money (bKash/Nagad)
                        </CardTitle>
                        <div className="h-8 w-8 rounded-full bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center">
                            <Smartphone className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold font-mono">
                            {formatCurrency(metrics.mobileBalance)}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            {metrics.mobileCount} {metrics.mobileCount === 1 ? "mobile wallet" : "mobile wallets"}
                        </p>
                    </CardContent>
                </Card>

                {/* Cash in Hand */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Cash in Hand
                        </CardTitle>
                        <div className="h-8 w-8 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <Banknote className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold font-mono">
                            {formatCurrency(metrics.cashBalance)}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            {metrics.cashCount} {metrics.cashCount === 1 ? "cash reserve" : "cash reserves"}
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Navigation Tabs */}
            <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-4 border-b pb-2">
                    <TabsList>
                        <TabsTrigger value="accounts" className="gap-2">
                            <Wallet className="h-4 w-4" />
                            Accounts & Balances ({accounts.length})
                        </TabsTrigger>
                        <TabsTrigger value="transfers" className="gap-2">
                            <ArrowRightLeft className="h-4 w-4" />
                            Transfer History ({transfers.length})
                        </TabsTrigger>
                        <TabsTrigger value="new-account" className="gap-2">
                            <Plus className="h-4 w-4" />
                            Add Account
                        </TabsTrigger>
                    </TabsList>
                </div>

                {/* Tab 1: Accounts & Balances */}
                <TabsContent value="accounts" className="space-y-4">
                    {/* Search and Filters Bar */}
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2 flex-1 max-w-sm">
                            <div className="relative w-full">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                <Input
                                    placeholder="Search account name..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-8 h-9 text-xs"
                                />
                            </div>
                            {searchQuery && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setSearchQuery("")}
                                    className="h-9 px-2 text-xs"
                                >
                                    Clear
                                </Button>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs text-muted-foreground mr-1">Type:</span>
                            <Button
                                variant={accountTypeFilter === "all" ? "secondary" : "outline"}
                                size="sm"
                                className="h-8 text-xs px-2.5"
                                onClick={() => setAccountTypeFilter("all")}
                            >
                                All ({accounts.length})
                            </Button>
                            <Button
                                variant={accountTypeFilter === "Bank" ? "secondary" : "outline"}
                                size="sm"
                                className="h-8 text-xs px-2.5"
                                onClick={() => setAccountTypeFilter("Bank")}
                            >
                                Bank ({metrics.bankCount})
                            </Button>
                            <Button
                                variant={accountTypeFilter === "Mobile" ? "secondary" : "outline"}
                                size="sm"
                                className="h-8 text-xs px-2.5"
                                onClick={() => setAccountTypeFilter("Mobile")}
                            >
                                Mobile ({metrics.mobileCount})
                            </Button>
                            <Button
                                variant={accountTypeFilter === "Cash" ? "secondary" : "outline"}
                                size="sm"
                                className="h-8 text-xs px-2.5"
                                onClick={() => setAccountTypeFilter("Cash")}
                            >
                                Cash ({metrics.cashCount})
                            </Button>
                        </div>
                    </div>

                    {/* Account Cards Grid */}
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {filteredAccounts.map((account) => {
                            const IconComponent = getAccountIcon(account.type);
                            const iconBg = getAccountIconBg(account.type);
                            const badgeColor = getAccountBadgeColor(account.type);
                            const typeLabel = getAccountTypeLabel(account.type);
                            const balance = Number(account.balance || 0);

                            return (
                                <Card
                                    key={account.id}
                                    className="hover:shadow-md transition-all border group relative flex flex-col justify-between"
                                >
                                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
                                        <div className="flex items-center gap-3">
                                            <div
                                                className={cn(
                                                    "h-10 w-10 rounded-lg flex items-center justify-center shadow-xs shrink-0",
                                                    iconBg
                                                )}
                                            >
                                                <IconComponent className="h-5 w-5" />
                                            </div>
                                            <div>
                                                <CardTitle className="text-base font-semibold">
                                                    {account.name}
                                                </CardTitle>
                                                <Badge
                                                    variant="outline"
                                                    className={cn("text-[11px] font-medium mt-1", badgeColor)}
                                                >
                                                    {typeLabel}
                                                </Badge>
                                            </div>
                                        </div>
                                    </CardHeader>

                                    <CardContent className="space-y-4">
                                        <div>
                                            <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                                                Current Balance
                                            </span>
                                            <div
                                                className={cn(
                                                    "text-2xl font-bold font-mono tracking-tight mt-0.5",
                                                    balance >= 0
                                                        ? "text-green-600 dark:text-green-400"
                                                        : "text-red-600 dark:text-red-400"
                                                )}
                                            >
                                                {formatCurrency(balance)}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-2 border-t text-xs">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="h-7 text-xs px-2.5"
                                                onClick={() => handleTransferFrom(account.id)}
                                            >
                                                <ArrowRightLeft className="h-3 w-3 mr-1 text-primary" />
                                                Transfer
                                            </Button>

                                            <div className="flex items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 text-xs px-2"
                                                    onClick={() => openEditDialog(account)}
                                                >
                                                    <Pencil className="h-3 w-3 mr-1" />
                                                    Edit
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 px-2"
                                                    onClick={() => handleDeleteAccount(account.id, account.name)}
                                                >
                                                    <Trash2 className="h-3 w-3 mr-1" />
                                                    Delete
                                                </Button>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}

                        {/* Interactive Add Account Card */}
                        <Card
                            className="border-dashed flex flex-col items-center justify-center p-6 text-center hover:bg-muted/40 transition-colors cursor-pointer min-h-[180px]"
                            onClick={() => setAddAccountDialogOpen(true)}
                        >
                            <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-2">
                                <Plus className="h-5 w-5" />
                            </div>
                            <h3 className="font-semibold text-sm">Add New Account</h3>
                            <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">
                                Register a bank account, bKash/Nagad wallet, or cash drawer
                            </p>
                        </Card>
                    </div>

                    {filteredAccounts.length === 0 && (
                        <Card className="p-8 text-center">
                            <Wallet className="h-8 w-8 mx-auto mb-2 opacity-40 text-muted-foreground" />
                            <p className="text-sm font-medium">No accounts found matching your filter.</p>
                            <Button
                                variant="outline"
                                size="sm"
                                className="mt-3 text-xs"
                                onClick={() => {
                                    setAccountTypeFilter("all");
                                    setSearchQuery("");
                                }}
                            >
                                Reset Filters
                            </Button>
                        </Card>
                    )}
                </TabsContent>

                {/* Tab 2: Transfer History */}
                <TabsContent value="transfers" className="space-y-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                            <div>
                                <CardTitle className="text-base font-semibold flex items-center gap-2">
                                    <ArrowRightLeft className="h-4 w-4 text-primary" />
                                    Inter-Account Transfers
                                </CardTitle>
                                <CardDescription className="text-xs mt-0.5">
                                    History of money moved between your agency's financial accounts
                                </CardDescription>
                            </div>

                            <Button
                                size="sm"
                                onClick={() => setTransferDialogOpen(true)}
                                className="text-xs"
                            >
                                <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5" />
                                New Transfer
                            </Button>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="w-[130px]">Date</TableHead>
                                            <TableHead>From Account</TableHead>
                                            <TableHead>To Account</TableHead>
                                            <TableHead>Notes / Reference</TableHead>
                                            <TableHead className="text-right w-[160px]">Amount</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {transfers.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                                                    <ArrowRightLeft className="h-8 w-8 mx-auto mb-2 opacity-40" />
                                                    <p className="text-sm font-medium">No transfer history recorded yet.</p>
                                                    <p className="text-xs mt-1">Use the "Transfer Money" button to move funds between accounts.</p>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setTransferDialogOpen(true)}
                                                        className="mt-3 text-xs"
                                                    >
                                                        Make a Transfer
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            transfers.map((transfer) => {
                                                const fromAcc = accounts.find((a) => a.id === transfer.fromAccountId);
                                                const toAcc = accounts.find((a) => a.id === transfer.toAccountId);

                                                return (
                                                    <TableRow key={transfer.id} className="hover:bg-muted/30">
                                                        <TableCell className="font-mono text-xs">
                                                            {format(new Date(transfer.date), "MMM d, yyyy")}
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="font-medium text-sm">
                                                                {fromAcc ? fromAcc.name : "Unknown Account"}
                                                            </div>
                                                            <div className="text-[11px] text-muted-foreground">
                                                                {fromAcc ? getAccountTypeLabel(fromAcc.type) : "-"}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="font-medium text-sm">
                                                                {toAcc ? toAcc.name : "Unknown Account"}
                                                            </div>
                                                            <div className="text-[11px] text-muted-foreground">
                                                                {toAcc ? getAccountTypeLabel(toAcc.type) : "-"}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="text-muted-foreground text-xs">
                                                            {transfer.notes || "-"}
                                                        </TableCell>
                                                        <TableCell className="text-right font-mono font-bold text-sm">
                                                            {formatCurrency(Number(transfer.amount))}
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Tab 3: Quick Add Account Form */}
                <TabsContent value="new-account" className="space-y-4">
                    <div className="max-w-xl">
                        <AccountForm
                            form={accountForm}
                            onSubmit={(data) => {
                                createAccountMutation.mutate(data);
                                setSelectedTab("accounts");
                            }}
                            isPending={createAccountMutation.isPending}
                        />
                    </div>
                </TabsContent>
            </Tabs>

            {/* Dialogs */}
            <TransferDialog
                open={transferDialogOpen}
                onOpenChange={setTransferDialogOpen}
                form={transferForm}
                accounts={accounts}
                onSubmit={(data) => createTransferMutation.mutate(data)}
                isPending={createTransferMutation.isPending}
            />

            <EditAccountDialog
                account={editingAccount}
                data={editAccountData}
                onDataChange={setEditAccountData}
                onClose={() => setEditingAccount(null)}
                onSave={handleSaveAccount}
                isPending={updateAccountMutation.isPending}
            />

            {/* Modal Add Account Dialog */}
            <Dialog open={addAccountDialogOpen} onOpenChange={setAddAccountDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add New Account</DialogTitle>
                        <DialogDescription>
                            Create a new financial account or money source
                        </DialogDescription>
                    </DialogHeader>
                    <Form {...accountForm}>
                        <form onSubmit={accountForm.handleSubmit(handleAddAccountSubmit)} className="space-y-4">
                            <FormField
                                control={accountForm.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Account Name</FormLabel>
                                        <FormControl>
                                            <Input placeholder="e.g. City Bank, bKash Merchant, Cash Drawer" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={accountForm.control}
                                name="type"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Account Type</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select type" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="Financial Statement">Bank Account (Financial Statement)</SelectItem>
                                                <SelectItem value="Mobile">Mobile Banking (bKash/Nagad)</SelectItem>
                                                <SelectItem value="Cash">Cash in Hand</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={accountForm.control}
                                name="balance"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Initial Balance</FormLabel>
                                        <FormControl>
                                            <Input type="number" step="any" placeholder="0" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setAddAccountDialogOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={createAccountMutation.isPending}>
                                    {createAccountMutation.isPending ? "Creating..." : "Create Account"}
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
