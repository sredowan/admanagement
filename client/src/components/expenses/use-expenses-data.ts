import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
    expenseFormSchema,
    accountFormSchema,
    insertTransferSchema,
    type Account,
    type Expense,
    type Transfer,
    type Client,
} from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const emptyExpenseForm = () => ({
    date: new Date().toISOString().split("T")[0],
    amount: "0",
    category: "",
    description: "",
    accountId: "",
    spendingType: "Agency",
    linkedClientId: "",
});

export interface EditAccountData {
    name: string;
    type: string;
    balance: string;
}

export function useExpensesData() {
    const { toast } = useToast();

    const [editingAccount, setEditingAccount] = useState<Account | null>(null);
    const [editAccountData, setEditAccountData] = useState<EditAccountData>({
        name: "",
        type: "Financial Statement",
        balance: "",
    });
    const [transferDialogOpen, setTransferDialogOpen] = useState(false);

    const { data: accounts, isLoading: loadingAccounts } = useQuery<Account[]>({
        queryKey: ["/api/accounts"],
    });
    const { data: expenses, isLoading: loadingExpenses } = useQuery<Expense[]>({
        queryKey: ["/api/expenses"],
    });
    const { data: transfers, isLoading: loadingTransfers } = useQuery<Transfer[]>({
        queryKey: ["/api/transfers"],
    });
    const { data: clients } = useQuery<Client[]>({
        queryKey: ["/api/clients"],
    });

    const form = useForm({
        resolver: zodResolver(expenseFormSchema),
        defaultValues: emptyExpenseForm(),
    });

    const accountForm = useForm({
        resolver: zodResolver(accountFormSchema),
        defaultValues: {
            name: "",
            type: "Financial Statement",
            balance: "0",
            isDefault: false,
        },
    });

    const transferForm = useForm({
        resolver: zodResolver(insertTransferSchema),
        defaultValues: {
            fromAccountId: "",
            toAccountId: "",
            amount: 0,
            date: new Date().toISOString().split("T")[0],
            notes: "",
        },
    });

    const createExpenseMutation = useMutation({
        mutationFn: async (data: any) => apiRequest("POST", "/api/expenses", data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
            queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
            toast({ title: "Expense recorded successfully" });
            form.reset(emptyExpenseForm());
        },
    });

    const createAccountMutation = useMutation({
        mutationFn: async (data: any) =>
            apiRequest("POST", "/api/accounts", { ...data, balance: Number(data.balance) }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
            toast({ title: "Account created" });
            accountForm.reset();
        },
    });

    const deleteExpenseMutation = useMutation({
        mutationFn: async (id: string) => apiRequest("DELETE", `/api/expenses/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
            queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
            toast({ title: "Expense deleted" });
        },
    });

    const updateExpenseMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: any }) =>
            apiRequest("PUT", `/api/expenses/${id}`, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
            queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
            toast({ title: "Expense updated successfully" });
        },
    });

    const deleteAccountMutation = useMutation({
        mutationFn: async (id: string) => apiRequest("DELETE", `/api/accounts/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
            toast({ title: "Account deleted" });
        },
    });

    const updateAccountMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: any }) =>
            apiRequest("PATCH", `/api/accounts/${id}`, { ...data, balance: Number(data.balance) }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
            toast({ title: "Account updated successfully" });
            setEditingAccount(null);
        },
    });

    const createTransferMutation = useMutation({
        mutationFn: async (data: any) => apiRequest("POST", "/api/transfers", data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["/api/transfers"] });
            queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
            toast({ title: "Transfer completed successfully" });
            transferForm.reset();
            setTransferDialogOpen(false);
        },
    });

    const openEditDialog = (account: Account) => {
        setEditingAccount(account);
        setEditAccountData({
            name: account.name,
            type: account.type,
            balance: String(account.balance || 0),
        });
    };

    return {
        accounts, expenses, transfers, clients,
        loadingAccounts, loadingExpenses, loadingTransfers,
        form, accountForm, transferForm,
        createExpenseMutation, updateExpenseMutation, createAccountMutation, deleteExpenseMutation,
        deleteAccountMutation, updateAccountMutation, createTransferMutation,
        editingAccount, setEditingAccount,
        editAccountData, setEditAccountData,
        transferDialogOpen, setTransferDialogOpen,
        openEditDialog,
    };
}
