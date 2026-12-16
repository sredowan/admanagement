import { useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { InvoiceWithDetails } from "@shared/schema";

export interface InvoiceAdditionalItemType {
  value: string;
  label: string;
  costMode: "zero" | "match";
  defaultAmount?: number;
  builtIn?: boolean;
}

export const BUILTIN_INVOICE_ITEM_TYPES: InvoiceAdditionalItemType[] = [
  { value: "Salary", label: "Salary", costMode: "zero", builtIn: true },
  { value: "Adjustment", label: "Adjustment", costMode: "match", builtIn: true },
  { value: "PreviousDue", label: "Previous Due", costMode: "zero", builtIn: true },
  { value: "Misc", label: "Misc", costMode: "match", builtIn: true },
];

export const SUGGESTED_INVOICE_ITEM_TYPES: { name: string; costMode: "zero" | "match" }[] = [
  { name: "Service Charge", costMode: "zero" },
  { name: "Graphic Design", costMode: "zero" },
  { name: "Video Editing", costMode: "zero" },
  { name: "Web Development", costMode: "zero" },
  { name: "SEO Service", costMode: "zero" },
  { name: "Content Writing", costMode: "zero" },
  { name: "Hosting & Domain", costMode: "match" },
  { name: "Software / Tool", costMode: "match" },
];

export function useInvoiceItemTypes(invoices?: InvoiceWithDetails[]) {
  const { toast } = useToast();

  const { data: settings, isLoading } = useQuery<{ key: string; value: string }[]>({
    queryKey: ["/api/settings"],
  });

  const customTypes = useMemo<InvoiceAdditionalItemType[]>(() => {
    if (!settings) return [];
    const entry = settings.find((s) => s.key === "invoice_item_types");
    if (!entry?.value) return [];
    try {
      const parsed = JSON.parse(entry.value);
      if (!Array.isArray(parsed)) return [];
      const result: InvoiceAdditionalItemType[] = [];
      for (const raw of parsed) {
        if (typeof raw === "string" && raw.trim()) {
          const name = raw.trim();
          result.push({ value: name, label: name, costMode: "zero" });
        } else if (raw && typeof raw === "object" && typeof raw.value === "string" && raw.value.trim()) {
          const name = raw.value.trim();
          result.push({
            value: name,
            label: (typeof raw.label === "string" && raw.label.trim()) || name,
            costMode: raw.costMode === "match" ? "match" : "zero",
            defaultAmount:
              typeof raw.defaultAmount === "number" && Number.isFinite(raw.defaultAmount) && raw.defaultAmount > 0
                ? raw.defaultAmount
                : undefined,
          });
        }
      }
      return result;
    } catch {
      return [];
    }
  }, [settings]);

  const itemTypesList = useMemo<InvoiceAdditionalItemType[]>(() => {
    const map = new Map<string, InvoiceAdditionalItemType>();
    for (const b of BUILTIN_INVOICE_ITEM_TYPES) {
      map.set(b.value.toLowerCase(), b);
    }
    for (const c of customTypes) {
      if (!map.has(c.value.toLowerCase())) {
        map.set(c.value.toLowerCase(), c);
      }
    }
    // Include any historical itemType found on existing invoices (excluding AdCost)
    for (const inv of invoices || []) {
      for (const item of inv.items || []) {
        const t = item.itemType?.trim();
        if (t && t !== "AdCost" && !map.has(t.toLowerCase())) {
          map.set(t.toLowerCase(), {
            value: t,
            label: t,
            costMode: "zero",
          });
        }
      }
    }
    return Array.from(map.values());
  }, [customTypes, invoices]);

  const addItemTypeMutation = useMutation({
    mutationFn: async (input: {
      name: string;
      costMode?: "zero" | "match";
      defaultAmount?: number;
    }) => {
      const trimmed = input.name.trim();
      if (!trimmed) throw new Error("Item type name cannot be empty");
      if (trimmed.length > 48) throw new Error("Item type name must be 48 characters or less");
      if (trimmed.toLowerCase() === "adcost") throw new Error("AdCost is reserved for ad spend items");

      const existing = itemTypesList.find((t) => t.value.toLowerCase() === trimmed.toLowerCase());
      if (existing) {
        return existing;
      }

      const newEntry: InvoiceAdditionalItemType = {
        value: trimmed,
        label: trimmed,
        costMode: input.costMode === "match" ? "match" : "zero",
        defaultAmount:
          input.defaultAmount && Number.isFinite(input.defaultAmount) && input.defaultAmount > 0
            ? input.defaultAmount
            : undefined,
      };

      const nextCustom = [...customTypes, newEntry];
      await apiRequest("POST", "/api/settings", {
        invoice_item_types: JSON.stringify(nextCustom),
      });
      return newEntry;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Additional Item Type Added",
        description: `"${created.label}" is now available on invoices.`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Failed to Add Item Type",
        description: err?.message || "Could not save item type.",
        variant: "destructive",
      });
    },
  });

  const deleteItemTypeMutation = useMutation({
    mutationFn: async (valueToDelete: string) => {
      const nextCustom = customTypes.filter(
        (c) => c.value.toLowerCase() !== valueToDelete.toLowerCase()
      );
      await apiRequest("POST", "/api/settings", {
        invoice_item_types: JSON.stringify(nextCustom),
      });
      return valueToDelete;
    },
    onSuccess: (deleted) => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Item Type Removed",
        description: `"${deleted}" was removed from custom item types.`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Failed to Remove Item Type",
        description: err?.message || "Could not remove item type.",
        variant: "destructive",
      });
    },
  });

  const getTypeMeta = (value: string): InvoiceAdditionalItemType | undefined =>
    itemTypesList.find((t) => t.value === value);

  return {
    itemTypesList,
    customTypes,
    isLoading,
    getTypeMeta,
    addItemType: (input: { name: string; costMode?: "zero" | "match"; defaultAmount?: number }) =>
      addItemTypeMutation.mutateAsync(input),
    deleteItemType: (value: string) => deleteItemTypeMutation.mutateAsync(value),
    isAdding: addItemTypeMutation.isPending,
    isDeleting: deleteItemTypeMutation.isPending,
  };
}
