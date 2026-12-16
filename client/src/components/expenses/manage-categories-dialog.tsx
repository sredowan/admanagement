import { useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Tag, Check, AlertCircle } from "lucide-react";
import { getCategoryIcon, getCategoryColor, DEFAULT_EXPENSE_CATEGORIES } from "./constants";
import type { Expense } from "@shared/schema";

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    categories: string[];
    customCategories: string[];
    expenses?: Expense[];
    onAddCategory: (name: string) => Promise<any>;
    onDeleteCategory: (name: string) => Promise<any>;
    isAdding: boolean;
    isDeleting: boolean;
}

export function ManageCategoriesDialog({
    open,
    onOpenChange,
    categories,
    customCategories,
    expenses = [],
    onAddCategory,
    onDeleteCategory,
    isAdding,
    isDeleting,
}: Props) {
    const [newCatName, setNewCatName] = useState("");
    const [error, setError] = useState<string | null>(null);

    // Compute usage counts for each category
    const categoryUsage = categories.reduce<Record<string, number>>((acc, cat) => {
        acc[cat] = expenses.filter((e) => e.category === cat).length;
        return acc;
    }, {});

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        const trimmed = newCatName.trim();
        if (!trimmed) {
            setError("Category name cannot be empty.");
            return;
        }
        if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
            setError("A category with this name already exists.");
            return;
        }

        try {
            await onAddCategory(trimmed);
            setNewCatName("");
        } catch (err: any) {
            setError(err?.message || "Failed to add category.");
        }
    };

    const handleDelete = async (catName: string) => {
        const count = categoryUsage[catName] || 0;
        if (count > 0) {
            if (
                !confirm(
                    `"${catName}" is currently assigned to ${count} expense(s). Are you sure you want to remove it from the custom list? (Historical expenses will keep this category name).`
                )
            ) {
                return;
            }
        }
        await onDeleteCategory(catName);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md max-h-[85vh] flex flex-col p-6">
                <DialogHeader className="space-y-1">
                    <DialogTitle className="text-xl flex items-center gap-2">
                        <Tag className="h-5 w-5 text-primary" />
                        Manage Expense Categories
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                        Create custom categories or review existing standard categories for your agency.
                    </DialogDescription>
                </DialogHeader>

                {/* Add Category Form */}
                <form onSubmit={handleAdd} className="space-y-2 pt-2">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Add New Category
                    </label>
                    <div className="flex items-center gap-2">
                        <Input
                            placeholder="e.g. Legal Fees, Cloud Hosting, Coffee..."
                            value={newCatName}
                            onChange={(e) => {
                                setNewCatName(e.target.value);
                                setError(null);
                            }}
                            className="flex-1"
                            maxLength={50}
                        />
                        <Button type="submit" disabled={isAdding || !newCatName.trim()} size="sm">
                            <Plus className="h-4 w-4 mr-1" />
                            {isAdding ? "Adding..." : "Add"}
                        </Button>
                    </div>
                    {error && (
                        <p className="text-xs text-destructive flex items-center gap-1 mt-1">
                            <AlertCircle className="h-3 w-3" />
                            {error}
                        </p>
                    )}
                </form>

                {/* Categories List */}
                <div className="flex-1 overflow-y-auto space-y-2 mt-4 pr-1">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">
                        All Available Categories ({categories.length})
                    </label>

                    <div className="divide-y divide-border rounded-lg border bg-card">
                        {categories.map((cat) => {
                            const Icon = getCategoryIcon(cat);
                            const colorClass = getCategoryColor(cat);
                            const count = categoryUsage[cat] || 0;
                            const isCustom = customCategories.includes(cat);
                            const isStandard = (DEFAULT_EXPENSE_CATEGORIES as readonly string[]).includes(cat);

                            return (
                                <div
                                    key={cat}
                                    className="p-3 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`p-1.5 rounded-md border shrink-0 ${colorClass}`}>
                                            <Icon className="h-4 w-4" />
                                        </div>
                                        <div className="truncate">
                                            <div className="text-sm font-medium leading-none truncate">
                                                {cat}
                                            </div>
                                            <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1.5 flex-wrap">
                                                <span>{count} {count === 1 ? "expense" : "expenses"}</span>
                                                <span>•</span>
                                                <span className="text-[10px]">
                                                    {isCustom ? "Custom" : isStandard ? "Standard" : "Historical"}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        {isCustom ? (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                                onClick={() => handleDelete(cat)}
                                                disabled={isDeleting}
                                                title="Delete custom category"
                                                aria-label={`Delete custom category ${cat}`}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        ) : (
                                            <Badge variant="secondary" className="text-[10px] py-0 px-2 font-normal">
                                                Built-in
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="pt-3 border-t flex justify-end">
                    <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                        Done
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
