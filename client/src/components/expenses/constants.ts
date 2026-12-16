import {
    Building2,
    Smartphone,
    Banknote,
    PiggyBank,
    FileText,
    TrendingDown,
    TrendingUp,
    Wallet,
    Laptop,
    Megaphone,
    Package,
    Globe,
    Wrench,
    Coffee,
    Shield,
    Receipt,
    type LucideIcon,
} from "lucide-react";

export const DEFAULT_EXPENSE_CATEGORIES = [
    "Rent",
    "Salary",
    "Utility",
    "Food",
    "Transport",
    "Software & SaaS",
    "Marketing & Ads",
    "Office Supplies",
    "Domain & Hosting",
    "Maintenance",
    "Entertainment",
    "Misc",
] as const;

// Backward compatibility export
export const EXPENSE_CATEGORIES = DEFAULT_EXPENSE_CATEGORIES;

// Account types as stored in the database (see shared/schema.ts accounts.type).
export const ACCOUNT_TYPES = ["Financial Statement", "Mobile", "Cash"] as const;

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
    Rent: Building2,
    Salary: Banknote,
    Utility: TrendingDown,
    Food: PiggyBank,
    Transport: TrendingUp,
    "Software & SaaS": Laptop,
    "Marketing & Ads": Megaphone,
    "Office Supplies": Package,
    "Domain & Hosting": Globe,
    Maintenance: Wrench,
    Entertainment: Coffee,
    Misc: FileText,
};

export const CATEGORY_COLORS: Record<string, string> = {
    Rent: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30",
    Salary: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30",
    Utility: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
    Food: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    Transport: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
    "Software & SaaS": "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    "Marketing & Ads": "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30",
    "Office Supplies": "bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/30",
    "Domain & Hosting": "bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30",
    Maintenance: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-300 border-yellow-500/30",
    Entertainment: "bg-pink-500/10 text-pink-700 dark:text-pink-300 border-pink-500/30",
    Misc: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/30",
};

export const FALLBACK_CATEGORY_COLOR = "bg-muted text-muted-foreground border-border";

const DYNAMIC_PALETTES = [
    "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30",
    "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
    "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30",
    "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
    "bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30",
    "bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30",
];

export function getCategoryIcon(category: string): LucideIcon {
    if (CATEGORY_ICONS[category]) return CATEGORY_ICONS[category];
    const lower = category.toLowerCase();
    if (lower.includes("rent") || lower.includes("office")) return Building2;
    if (lower.includes("salary") || lower.includes("bonus") || lower.includes("wages")) return Banknote;
    if (lower.includes("soft") || lower.includes("saas") || lower.includes("tool") || lower.includes("app")) return Laptop;
    if (lower.includes("ad") || lower.includes("market") || lower.includes("promo")) return Megaphone;
    if (lower.includes("food") || lower.includes("lunch") || lower.includes("coffee")) return Coffee;
    if (lower.includes("travel") || lower.includes("ride") || lower.includes("uber")) return TrendingUp;
    if (lower.includes("server") || lower.includes("host") || lower.includes("domain")) return Globe;
    if (lower.includes("legal") || lower.includes("tax") || lower.includes("audit")) return Shield;
    return Receipt;
}

export function getCategoryColor(category: string): string {
    if (CATEGORY_COLORS[category]) return CATEGORY_COLORS[category];
    // Deterministic hash for custom categories
    let hash = 0;
    for (let i = 0; i < category.length; i++) {
        hash = (hash << 5) - hash + category.charCodeAt(i);
        hash |= 0;
    }
    const idx = Math.abs(hash) % DYNAMIC_PALETTES.length;
    return DYNAMIC_PALETTES[idx];
}

export function getAccountIcon(type: string): LucideIcon {
    switch (type) {
        case "Financial Statement": return Building2;
        case "Mobile": return Smartphone;
        case "Cash": return Banknote;
        default: return Wallet;
    }
}
