import { useState, useEffect } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Receipt, Plus, Tag, Check, AlertCircle } from "lucide-react";
import { format } from "@/lib/date";
import { formatCurrency } from "@/lib/currency";
import { SearchableClientSelect } from "@/components/searchable-client-select";
import { getCategoryIcon, getCategoryColor } from "./constants";
import type { Account, Client, Expense } from "@shared/schema";

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    categories: string[];
    accounts: Account[] | undefined;
    clients: Client[] | undefined;
    expenseToEdit?: Expense | null;
    onSubmit: (data: {
        date: string;
        amount: number;
        category: string;
        description: string;
        accountId: string;
        spendingType: "Agency" | "Client";
        linkedClientId: string | null;
    }) => Promise<any>;
    onAddCategory: (name: string) => Promise<any>;
    isSubmitting: boolean;
}

export function ExpenseDialog({
    open,
    onOpenChange,
    categories,
    accounts,
    clients,
    expenseToEdit,
    onSubmit,
    onAddCategory,
    isSubmitting,
}: Props) {
    const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [amount, setAmount] = useState("");
    const [category, setCategory] = useState(categories[0] || "Rent");
    const [description, setDescription] = useState("");
    const [accountId, setAccountId] = useState("");
    const [spendingType, setSpendingType] = useState<"Agency" | "Client">("Agency");
    const [linkedClientId, setLinkedClientId] = useState<string>("");

    // Inline quick category creation
    const [isCreatingCategory, setIsCreatingCategory] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState("");
    const [categoryError, setCategoryError] = useState<string | null>(null);

    // Form errors
    const [formError, setFormError] = useState<string | null>(null);

    // Reset or populate on open/edit
    useEffect(() => {
        if (open) {
            setFormError(null);
            setIsCreatingCategory(false);
            setNewCategoryName("");
            setCategoryError(null);

            if (expenseToEdit) {
                setDate(expenseToEdit.date);
                setAmount(String(expenseToEdit.amount));
                setCategory(expenseToEdit.category);
                setDescription(expenseToEdit.description || "");
                setAccountId(expenseToEdit.accountId);
                setSpendingType(expenseToEdit.spendingType === "Client" ? "Client" : "Agency");
                setLinkedClientId(expenseToEdit.linkedClientId || "");
            } else {
                setDate(format(new Date(), "yyyy-MM-dd"));
                setAmount("");
                setCategory(categories[0] || "Misc");
                setDescription("");
                // Default to first account or default account
                const defAccount = accounts?.find((a) => a.isDefault) || accounts?.[0];
                setAccountId(defAccount ? defAccount.id : "");
                setSpendingType("Agency");
                setLinkedClientId("");
            }
        }
    }, [open, expenseToEdit, accounts, categories]);

    const handleQuickAddCategory = async () => {
        const trimmed = newCategoryName.trim();
        if (!trimmed) {
            setCategoryError("Enter a category name");
            return;
        }
        if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
            setCategory(trimmed);
            setIsCreatingCategory(false);
            setNewCategoryName("");
            return;
        }

        try {
            await onAddCategory(trimmed);
            setCategory(trimmed);
            setIsCreatingCategory(false);
            setNewCategoryName("");
            setCategoryError(null);
        } catch (err: any) {
            setCategoryError(err?.message || "Failed to create category");
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);

        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            setFormError("Please enter a valid expense amount greater than 0");
            return;
        }
        if (!accountId) {
            setFormError("Please select a payment account/source");
            return;
        }
        if (!category) {
            setFormError("Please select an expense category");
            return;
        }
        if (spendingType === "Client" && !linkedClientId) {
            setFormError("Please select the client this expense is for");
            return;
        }

        try {
            await onSubmit({
                date,
                amount: numAmount,
                category,
                description: description.trim(),
                accountId,
                spendingType,
                linkedClientId: spendingType === "Client" ? linkedClientId : null,
            });
            onOpenChange(false);
        } catch (err: any) {
            setFormError(err?.message || "Failed to save expense");
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto p-6">
                <DialogHeader>
                    <DialogTitle className="text-xl flex items-center gap-2">
                        <Receipt className="h-5 w-5 text-primary" />
                        {expenseToEdit ? "Edit Expense" : "Record Expense"}
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                        {expenseToEdit
                            ? "Update the details of this expense transaction."
                            : "Add a new company or client expenditure to your accounts."}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                    {formError && (
                        <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-md flex items-center gap-2 text-destructive text-xs">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>{formError}</span>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                        {/* Date */}
                        <div className="space-y-1.5">
                            <Label htmlFor="exp-date" className="text-xs font-semibold">
                                Date *
                            </Label>
                            <Input
                                id="exp-date"
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                required
                            />
                        </div>

                        {/* Amount */}
                        <div className="space-y-1.5">
                            <Label htmlFor="exp-amount" className="text-xs font-semibold">
                                Amount (৳) *
                            </Label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-semibold">
                                    ৳
                                </span>
                                <Input
                                    id="exp-amount"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    placeholder="0.00"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    className="pl-8 font-mono font-semibold"
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    {/* Category with Inline Add Option */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="exp-cat" className="text-xs font-semibold">
                                Category *
                            </Label>
                            {!isCreatingCategory ? (
                                <button
                                    type="button"
                                    onClick={() => setIsCreatingCategory(true)}
                                    className="text-[11px] text-primary hover:underline flex items-center gap-1 font-medium"
                                >
                                    <Plus className="h-3 w-3" />
                                    New Category
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsCreatingCategory(false);
                                        setCategoryError(null);
                                    }}
                                    className="text-[11px] text-muted-foreground hover:underline font-medium"
                                >
                                    Cancel
                                </button>
                            )}
                        </div>

                        {isCreatingCategory ? (
                            <div className="space-y-1.5 p-2.5 rounded-lg border bg-muted/40">
                                <div className="flex items-center gap-1.5">
                                    <Input
                                        placeholder="Category name (e.g. Hosting, Bonus)"
                                        value={newCategoryName}
                                        onChange={(e) => {
                                            setNewCategoryName(e.target.value);
                                            setCategoryError(null);
                                        }}
                                        className="h-8 text-xs flex-1"
                                        autoFocus
                                    />
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="h-8 text-xs px-2.5"
                                        onClick={handleQuickAddCategory}
                                    >
                                        Save
                                    </Button>
                                </div>
                                {categoryError && (
                                    <p className="text-[11px] text-destructive">{categoryError}</p>
                                )}
                            </div>
                        ) : (
                            <Select value={category} onValueChange={setCategory}>
                                <SelectTrigger id="exp-cat" className="w-full">
                                    <SelectValue placeholder="Select category" />
                                </SelectTrigger>
                                <SelectContent className="max-h-60">
                                    {categories.map((cat) => {
                                        const Icon = getCategoryIcon(cat);
                                        const colorClass = getCategoryColor(cat);
                                        return (
                                            <SelectItem key={cat} value={cat}>
                                                <div className="flex items-center gap-2">
                                                    <span className={`p-1 rounded-sm border ${colorClass}`}>
                                                        <Icon className="h-3 w-3" />
                                                    </span>
                                                    <span>{cat}</span>
                                                </div>
                                            </SelectItem>
                                        );
                                    })}
                                </SelectContent>
                            </Select>
                        )}
                    </div>

                    {/* Paid From Account */}
                    <div className="space-y-1.5">
                        <Label htmlFor="exp-account" className="text-xs font-semibold">
                            Paid From Account *
                        </Label>
                        <Select value={accountId} onValueChange={setAccountId}>
                            <SelectTrigger id="exp-account">
                                <SelectValue placeholder="Select account/payment source" />
                            </SelectTrigger>
                            <SelectContent>
                                {accounts?.map((acc) => (
                                    <SelectItem key={acc.id} value={acc.id}>
                                        <div className="flex items-center justify-between gap-4 w-full">
                                            <span>{acc.name} ({acc.type})</span>
                                            <span className="font-mono text-xs text-muted-foreground">
                                                {formatCurrency(Number(acc.balance || 0))}
                                            </span>
                                        </div>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Spending Type */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="exp-type" className="text-xs font-semibold">
                                Spending Type
                            </Label>
                            <Select
                                value={spendingType}
                                onValueChange={(val: "Agency" | "Client") => setSpendingType(val)}
                            >
                                <SelectTrigger id="exp-type">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Agency">Agency Overhead</SelectItem>
                                    <SelectItem value="Client">Client Rebillable</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {spendingType === "Client" && (
                            <div className="space-y-1.5">
                                <Label htmlFor="exp-client" className="text-xs font-semibold">
                                    Linked Client *
                                </Label>
                                <SearchableClientSelect
                                    id="exp-client"
                                    clients={clients}
                                    value={linkedClientId}
                                    onValueChange={setLinkedClientId}
                                    placeholder="Select client"
                                />
                            </div>
                        )}
                    </div>

                    {/* Description / Notes */}
                    <div className="space-y-1.5">
                        <Label htmlFor="exp-desc" className="text-xs font-semibold">
                            Description / Memo
                        </Label>
                        <Input
                            id="exp-desc"
                            placeholder="e.g. Office electricity bill, Canva annual subscription"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                    </div>

                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting
                                ? "Saving..."
                                : expenseToEdit
                                ? "Update Expense"
                                : "Record Expense"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
