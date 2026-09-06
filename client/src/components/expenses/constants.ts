import {
    Building2,
    Smartphone,
    Banknote,
    PiggyBank,
    FileText,
    TrendingDown,
    TrendingUp,
    Wallet,
    type LucideIcon,
} from "lucide-react";

export const EXPENSE_CATEGORIES = ["Rent", "Salary", "Utility", "Food", "Transport", "Misc"] as const;

// Account types as stored in the database (see shared/schema.ts accounts.type).
export const ACCOUNT_TYPES = ["Financial Statement", "Mobile", "Cash"] as const;

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
    Rent: Building2,
    Salary: Banknote,
    Utility: TrendingDown,
    Food: PiggyBank,
    Transport: TrendingUp,
    Misc: FileText,
};

export const CATEGORY_COLORS: Record<string, string> = {
    Rent: "bg-purple-100 text-purple-600",
    Salary: "bg-blue-100 text-blue-600",
    Utility: "bg-amber-100 text-amber-600",
    Food: "bg-green-100 text-green-600",
    Transport: "bg-cyan-100 text-cyan-600",
    Misc: "bg-gray-100 text-gray-600",
};

export const FALLBACK_CATEGORY_COLOR = "bg-gray-100 text-gray-600";

export function getCategoryIcon(category: string): LucideIcon {
    return CATEGORY_ICONS[category] || FileText;
}

export function getCategoryColor(category: string): string {
    return CATEGORY_COLORS[category] || FALLBACK_CATEGORY_COLOR;
}

export function getAccountIcon(type: string): LucideIcon {
    switch (type) {
        case "Financial Statement": return Building2;
        case "Mobile": return Smartphone;
        case "Cash": return Banknote;
        default: return Wallet;
    }
}
