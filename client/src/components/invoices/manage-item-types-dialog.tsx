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
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Tag, AlertCircle, Sparkles } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import {
  SUGGESTED_INVOICE_ITEM_TYPES,
  type InvoiceAdditionalItemType,
} from "@/lib/invoice-item-types";

interface ManageItemTypesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemTypesList: InvoiceAdditionalItemType[];
  customTypes: InvoiceAdditionalItemType[];
  onAddItemType: (input: {
    name: string;
    costMode?: "zero" | "match";
    defaultAmount?: number;
  }) => Promise<InvoiceAdditionalItemType>;
  onDeleteItemType: (value: string) => Promise<string>;
  onSelectCreated?: (created: InvoiceAdditionalItemType) => void;
  isAdding: boolean;
  isDeleting: boolean;
}

export function ManageItemTypesDialog({
  open,
  onOpenChange,
  itemTypesList,
  customTypes,
  onAddItemType,
  onDeleteItemType,
  onSelectCreated,
  isAdding,
  isDeleting,
}: ManageItemTypesDialogProps) {
  const [name, setName] = useState("");
  const [costMode, setCostMode] = useState<"zero" | "match">("zero");
  const [defaultAmount, setDefaultAmount] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const unusedSuggestions = SUGGESTED_INVOICE_ITEM_TYPES.filter(
    (s) => !itemTypesList.some((t) => t.value.toLowerCase() === s.name.toLowerCase())
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter an item type name.");
      return;
    }
    if (itemTypesList.some((t) => t.value.toLowerCase() === trimmed.toLowerCase())) {
      setError("An item type with this name already exists.");
      return;
    }

    try {
      const amt = parseFloat(defaultAmount);
      const created = await onAddItemType({
        name: trimmed,
        costMode,
        defaultAmount: Number.isFinite(amt) && amt > 0 ? amt : undefined,
      });
      setName("");
      setDefaultAmount("");
      if (onSelectCreated) {
        onSelectCreated(created);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to add item type.");
    }
  };

  const handleQuickAdd = async (suggestion: { name: string; costMode: "zero" | "match" }) => {
    setError(null);
    try {
      const created = await onAddItemType(suggestion);
      if (onSelectCreated) {
        onSelectCreated(created);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to add item type.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[88vh] flex flex-col p-6">
        <DialogHeader className="space-y-1">
          <DialogTitle className="text-xl flex items-center gap-2">
            <Tag className="h-5 w-5 text-primary" />
            Manage Invoice Additional Item Types
          </DialogTitle>
          <DialogDescription className="text-xs">
            Add custom line-item types (e.g. Service Charge, Graphic Design, Video Editing, Hosting) to use in Additional Items on any invoice.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreate} className="space-y-3 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-invoice-item-type" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              New Item Type Name *
            </Label>
            <Input
              id="new-invoice-item-type"
              placeholder="e.g. Graphic Design, Service Charge, SEO..."
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              maxLength={48}
              data-testid="input-new-invoice-item-type"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Default Our Cost Behavior</Label>
              <Select value={costMode} onValueChange={(v) => setCostMode(v as "zero" | "match")}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="zero">Agency Service (Our Cost = ৳0)</SelectItem>
                  <SelectItem value="match">Pass-through (Our Cost = Bill)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-item-default-amount" className="text-xs font-medium">
                Default Price (Optional)
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">
                  ৳
                </span>
                <Input
                  id="new-item-default-amount"
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="0"
                  value={defaultAmount}
                  onChange={(e) => setDefaultAmount(e.target.value)}
                  className="h-9 pl-7 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={isAdding || !name.trim()}
              data-testid="button-add-invoice-item-type"
            >
              <Plus className="h-4 w-4 mr-1" />
              {isAdding ? "Adding..." : "Add Item Type"}
            </Button>
          </div>

          {error && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5" />
              {error}
            </p>
          )}
        </form>

        {unusedSuggestions.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Quick Add Suggestions:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {unusedSuggestions.map((s) => (
                <Button
                  key={s.name}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isAdding}
                  onClick={() => handleQuickAdd(s)}
                  className="h-7 text-xs px-2.5"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  {s.name}
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-2 mt-3 pr-1">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Available Item Types ({itemTypesList.length})
          </Label>
          <div className="divide-y rounded-lg border bg-card">
            {itemTypesList.map((t) => {
              const isCustom = customTypes.some((c) => c.value.toLowerCase() === t.value.toLowerCase());
              return (
                <div
                  key={t.value}
                  className="p-2.5 px-3 flex items-center justify-between gap-3 hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{t.label}</div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-2 flex-wrap">
                      <span>
                        {t.costMode === "zero" ? "Our Cost: ৳0 by default" : "Our Cost matches billed"}
                      </span>
                      {t.defaultAmount ? (
                        <>
                          <span>•</span>
                          <span className="font-mono">Default: {formatCurrency(t.defaultAmount)}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isCustom ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        disabled={isDeleting}
                        onClick={() => onDeleteItemType(t.value)}
                        title={`Remove ${t.label}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Badge variant="secondary" className="text-[10px] font-normal">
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
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
