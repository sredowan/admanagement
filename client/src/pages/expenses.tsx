import { useState } from "react";
import { startOfMonth, endOfMonth } from "date-fns";
import { ArrowRightLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "@/lib/date";

import { useExpensesData } from "@/components/expenses/use-expenses-data";
import { useExpenseAnalytics, useTotalBalance, type DateFilter } from "@/components/expenses/use-expense-analytics";
import { ExpenseSummaryCards } from "@/components/expenses/expense-summary-cards";
import { AccountBalanceCards } from "@/components/expenses/account-balance-cards";
import { ExpenseBreakdown } from "@/components/expenses/expense-breakdown";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { RecentExpensesList } from "@/components/expenses/recent-expenses-list";
import { ExpenseHistoryTable } from "@/components/expenses/expense-history-table";
import { TransferHistoryTable } from "@/components/expenses/transfer-history-table";
import { AccountForm } from "@/components/expenses/account-form";
import { TransferDialog } from "@/components/expenses/transfer-dialog";
import { EditAccountDialog } from "@/components/expenses/edit-account-dialog";

export default function ExpensesPage() {
    const [dateFilter, setDateFilter] = useState<DateFilter>({
        start: format(startOfMonth(new Date()), "yyyy-MM-dd"),
        end: format(endOfMonth(new Date()), "yyyy-MM-dd"),
    });

    const {
        accounts, expenses, transfers, clients,
        form, accountForm, transferForm,
        createExpenseMutation, createAccountMutation, deleteExpenseMutation,
        deleteAccountMutation, updateAccountMutation, createTransferMutation,
        editingAccount, setEditingAccount,
        editAccountData, setEditAccountData,
        transferDialogOpen, setTransferDialogOpen,
        openEditDialog,
    } = useExpensesData();

    const analytics = useExpenseAnalytics(expenses, dateFilter);
    const totalBalance = useTotalBalance(accounts);

    const handleDeleteAccount = (id: string) => {
        if (confirm("Delete this account?")) deleteAccountMutation.mutate(id);
    };

    const handleSaveAccount = () => {
        if (editingAccount) {
            updateAccountMutation.mutate({ id: editingAccount.id, data: editAccountData });
        }
    };

    return (
        <div className="p-6 space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Accounting</h1>
                    <p className="text-muted-foreground">Comprehensive overview of agency financials and accounts</p>
                </div>
                <div className="flex flex-wrap gap-2 items-end print:hidden">
                    <Button variant="outline" onClick={() => setTransferDialogOpen(true)}>
                        <ArrowRightLeft className="mr-2 h-4 w-4" />
                        Transfer Money
                    </Button>
                    <div className="space-y-1">
                        <label className="text-xs font-medium">From</label>
                        <Input
                            type="date"
                            value={dateFilter.start}
                            onChange={(e) => setDateFilter(prev => ({ ...prev, start: e.target.value }))}
                            className="w-[140px]"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-xs font-medium">To</label>
                        <Input
                            type="date"
                            value={dateFilter.end}
                            onChange={(e) => setDateFilter(prev => ({ ...prev, end: e.target.value }))}
                            className="w-[140px]"
                        />
                    </div>
                </div>
            </div>

            <ExpenseSummaryCards
                totalBalance={totalBalance}
                accountCount={accounts?.length || 0}
                analytics={analytics}
            />

            <AccountBalanceCards
                accounts={accounts}
                onEdit={openEditDialog}
                onDelete={handleDeleteAccount}
            />

            <ExpenseBreakdown analytics={analytics} />

            <Tabs defaultValue="expenses" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="expenses">Record Expense</TabsTrigger>
                    <TabsTrigger value="history">Expense History</TabsTrigger>
                    <TabsTrigger value="transfers">Transfer History</TabsTrigger>
                    <TabsTrigger value="accounts">Manage Accounts</TabsTrigger>
                </TabsList>

                <TabsContent value="expenses" className="space-y-4">
                    <div className="grid gap-4 lg:grid-cols-3">
                        <ExpenseForm
                            form={form}
                            accounts={accounts}
                            clients={clients}
                            onSubmit={(data) => createExpenseMutation.mutate(data)}
                            isPending={createExpenseMutation.isPending}
                        />
                        <RecentExpensesList
                            expenses={expenses}
                            onDelete={(id) => deleteExpenseMutation.mutate(id)}
                        />
                    </div>
                </TabsContent>

                <TabsContent value="history">
                    <ExpenseHistoryTable
                        analytics={analytics}
                        accounts={accounts}
                        clients={clients}
                        onDelete={(id) => deleteExpenseMutation.mutate(id)}
                    />
                </TabsContent>

                <TabsContent value="transfers">
                    <TransferHistoryTable transfers={transfers} accounts={accounts} />
                </TabsContent>

                <TabsContent value="accounts">
                    <AccountForm
                        form={accountForm}
                        onSubmit={(data) => createAccountMutation.mutate(data)}
                        isPending={createAccountMutation.isPending}
                    />
                </TabsContent>
            </Tabs>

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
        </div>
    );
}
