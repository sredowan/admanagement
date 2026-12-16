import { useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { DEFAULT_EXPENSE_CATEGORIES } from "./constants";
import type { Expense } from "@shared/schema";

export function useExpenseCategories(expenses?: Expense[]) {
    const { toast } = useToast();

    // Query global settings
    const { data: settings, isLoading: loadingSettings } = useQuery<{ id: string; key: string; value: string }[]>({
        queryKey: ["/api/settings"],
    });

    // Parse custom categories from settings
    const customCategories = useMemo<string[]>(() => {
        if (!settings) return [];
        const entry = settings.find((s) => s.key === "expense_categories");
        if (!entry || !entry.value) return [];
        try {
            const parsed = JSON.parse(entry.value);
            return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === "string" && c.trim().length > 0) : [];
        } catch {
            return [];
        }
    }, [settings]);

    // Categories detected from active expense records
    const usedCategories = useMemo<string[]>(() => {
        if (!expenses) return [];
        const set = new Set<string>();
        expenses.forEach((e) => {
            if (e.category && e.category.trim()) {
                set.add(e.category.trim());
            }
        });
        return Array.from(set);
    }, [expenses]);

    // Combined, deduplicated list of all available categories
    const categories = useMemo<string[]>(() => {
        const set = new Set<string>();
        // 1. Add standard defaults
        DEFAULT_EXPENSE_CATEGORIES.forEach((c) => set.add(c));
        // 2. Add saved custom categories
        customCategories.forEach((c) => set.add(c));
        // 3. Add any categories present in historical expense data
        usedCategories.forEach((c) => set.add(c));

        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [customCategories, usedCategories]);

    // Mutation to add a new category
    const addCategoryMutation = useMutation({
        mutationFn: async (newCategory: string) => {
            const trimmed = newCategory.trim();
            if (!trimmed) throw new Error("Category name cannot be empty");

            // Check if already exists in categories
            if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
                return trimmed;
            }

            const updatedCustom = Array.from(new Set([...customCategories, trimmed]));
            await apiRequest("POST", "/api/settings", {
                expense_categories: JSON.stringify(updatedCustom),
            });
            return trimmed;
        },
        onSuccess: (catName) => {
            queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
            toast({
                title: "Category Added",
                description: `"${catName}" has been added to expense categories.`,
            });
        },
        onError: (err: any) => {
            toast({
                title: "Failed to Add Category",
                description: err?.message || "Could not save category.",
                variant: "destructive",
            });
        },
    });

    // Mutation to delete a custom category
    const deleteCategoryMutation = useMutation({
        mutationFn: async (categoryToDelete: string) => {
            const updatedCustom = customCategories.filter((c) => c !== categoryToDelete);
            await apiRequest("POST", "/api/settings", {
                expense_categories: JSON.stringify(updatedCustom),
            });
            return categoryToDelete;
        },
        onSuccess: (catName) => {
            queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
            toast({
                title: "Category Removed",
                description: `"${catName}" has been removed from custom categories.`,
            });
        },
        onError: (err: any) => {
            toast({
                title: "Failed to Remove Category",
                description: err?.message || "Could not remove category.",
                variant: "destructive",
            });
        },
    });

    return {
        categories,
        customCategories,
        isLoading: loadingSettings,
        addCategory: (name: string) => addCategoryMutation.mutateAsync(name),
        deleteCategory: (name: string) => deleteCategoryMutation.mutateAsync(name),
        isAdding: addCategoryMutation.isPending,
        isDeleting: deleteCategoryMutation.isPending,
    };
}
