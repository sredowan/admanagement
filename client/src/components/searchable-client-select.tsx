import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Check, ChevronsUpDown, Search, X, ArrowDownWideNarrow } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/currency";
import type { Client } from "@shared/schema";
import type { ClientDueSummary } from "@/lib/invoice-dues";

export interface SearchableClientSelectProps {
  clients?: Client[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  includeAllOption?: boolean;
  allOptionLabel?: string;
  allOptionValue?: string;
  duesMap?: Map<string, ClientDueSummary>;
  defaultSortByDue?: boolean;
  className?: string;
  disabled?: boolean;
  id?: string;
  "data-testid"?: string;
}

export function SearchableClientSelect({
  clients = [],
  value,
  onValueChange,
  placeholder = "Select a client",
  includeAllOption = false,
  allOptionLabel = "All Clients",
  allOptionValue = "all",
  duesMap,
  defaultSortByDue = false,
  className,
  disabled = false,
  id,
  "data-testid": dataTestId,
}: SearchableClientSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [sortByDue, setSortByDue] = useState(defaultSortByDue);
  const [onlyWithDue, setOnlyWithDue] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedLabel = useMemo(() => {
    if (includeAllOption && value === allOptionValue) {
      return allOptionLabel;
    }
    if (!value) return "";
    const found = clients.find((c) => c.id === value);
    return found?.companyName || "";
  }, [clients, value, includeAllOption, allOptionValue, allOptionLabel]);

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = clients.filter((c) => {
      if (onlyWithDue && duesMap) {
        const due = duesMap.get(c.id)?.due || 0;
        if (due <= 0.009) return false;
      }
      if (!q) return true;
      return (
        c.companyName.toLowerCase().includes(q) ||
        (c.contactPerson && c.contactPerson.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
      );
    });

    if (sortByDue && duesMap) {
      list = [...list].sort((a, b) => {
        const dueDiff = (duesMap.get(b.id)?.due || 0) - (duesMap.get(a.id)?.due || 0);
        if (Math.abs(dueDiff) > 0.009) return dueDiff;
        return a.companyName.localeCompare(b.companyName);
      });
    } else {
      list = [...list].sort((a, b) => a.companyName.localeCompare(b.companyName));
    }

    return list;
  }, [clients, query, sortByDue, onlyWithDue, duesMap]);

  const handleSelect = (nextVal: string) => {
    onValueChange(nextVal);
    setOpen(false);
    setQuery("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setQuery("");
        } else {
          setTimeout(() => inputRef.current?.focus(), 30);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          data-testid={dataTestId}
          className={cn(
            "w-full justify-between font-normal text-left px-3",
            !selectedLabel && "text-muted-foreground",
            className
          )}
        >
          <span className="truncate">{selectedLabel || placeholder}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[300px] sm:w-[340px] p-0"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <div className="p-2 border-b space-y-2">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (filteredClients.length > 0) {
                      handleSelect(filteredClients[0].id);
                    } else if (includeAllOption && !query.trim()) {
                      handleSelect(allOptionValue);
                    }
                  }
                }}
                placeholder="Search client..."
                className="h-8 pl-8 pr-7 text-xs"
                data-testid="input-client-dropdown-search"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear client search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="h-8 w-8 shrink-0"
              title="Search clients"
              onClick={() => inputRef.current?.focus()}
            >
              <Search className="h-3.5 w-3.5" />
            </Button>
          </div>

          {duesMap && (
            <div className="flex items-center gap-1 flex-wrap">
              <Button
                type="button"
                variant={sortByDue ? "default" : "outline"}
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => setSortByDue((v) => !v)}
              >
                <ArrowDownWideNarrow className="h-3 w-3 mr-1" />
                Most Lifetime Due
              </Button>
              <Button
                type="button"
                variant={onlyWithDue ? "default" : "outline"}
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => setOnlyWithDue((v) => !v)}
              >
                Has Due Only
              </Button>
            </div>
          )}
        </div>

        <div
          className="max-h-[260px] overflow-y-auto p-1"
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          {includeAllOption && (!query.trim() || allOptionLabel.toLowerCase().includes(query.trim().toLowerCase())) && (
            <button
              type="button"
              onClick={() => handleSelect(allOptionValue)}
              className={cn(
                "w-full flex items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm text-left hover:bg-accent hover:text-accent-foreground transition-colors",
                value === allOptionValue && "bg-accent/60 font-medium"
              )}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Check
                  className={cn(
                    "h-4 w-4 shrink-0",
                    value === allOptionValue ? "opacity-100 text-primary" : "opacity-0"
                  )}
                />
                <span className="truncate">{allOptionLabel}</span>
              </div>
            </button>
          )}

          {filteredClients.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No matching clients found
            </div>
          ) : (
            filteredClients.map((client) => {
              const isSelected = value === client.id;
              const due = duesMap?.get(client.id)?.due || 0;
              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => handleSelect(client.id)}
                  className={cn(
                    "w-full flex items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm text-left hover:bg-accent hover:text-accent-foreground transition-colors",
                    isSelected && "bg-accent/60 font-medium"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Check
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isSelected ? "opacity-100 text-primary" : "opacity-0"
                      )}
                    />
                    <div className="min-w-0">
                      <div className="truncate">{client.companyName}</div>
                      {client.contactPerson && (
                        <div className="text-[11px] text-muted-foreground truncate">
                          {client.contactPerson}
                        </div>
                      )}
                    </div>
                  </div>
                  {duesMap && (
                    <span
                      className={cn(
                        "text-xs font-mono shrink-0",
                        due > 0.009
                          ? "text-rose-600 dark:text-rose-400 font-semibold"
                          : "text-muted-foreground"
                      )}
                    >
                      {formatCurrency(due)}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
