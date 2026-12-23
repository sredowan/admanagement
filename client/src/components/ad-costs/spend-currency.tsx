import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppSettings } from "@/lib/settings";
import { format } from "@/lib/date";
import { cn } from "@/lib/utils";

/**
 * Ad spend can be entered in USD or BDT. It is always stored as BDT
 * (`spend_bdt`); a USD entry is converted with a rate the user can edit,
 * pre-filled with the live market rate.
 */
export type SpendCurrency = "USD" | "BDT";

const CURRENCY_STORAGE_KEY = "adCostSpendCurrency";
const LIVE_RATE_URL = "https://open.er-api.com/v6/latest/USD";

/** USD amount × rate, rounded to paisa. */
export function usdToBdt(usd: number, rate: number): number {
  return Math.round(usd * rate * 100) / 100;
}

/**
 * The currency the user enters spend in. Remembers the last choice across
 * visits; `fixed` (e.g. "BDT" when editing a stored entry) overrides the
 * remembered choice without changing it.
 */
export function useSpendCurrency(fixed?: SpendCurrency) {
  const [currency, setCurrencyState] = useState<SpendCurrency>(() => {
    if (fixed) return fixed;
    try {
      return localStorage.getItem(CURRENCY_STORAGE_KEY) === "BDT" ? "BDT" : "USD";
    } catch {
      return "USD";
    }
  });

  const setCurrency = (next: SpendCurrency) => {
    setCurrencyState(next);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    } catch {
      // Storage unavailable (private mode): the choice just isn't remembered.
    }
  };

  return [currency, setCurrency] as const;
}

type LiveRate = { rate: number; updatedAt: string };

async function fetchLiveUsdBdt(): Promise<LiveRate> {
  const res = await fetch(LIVE_RATE_URL);
  if (!res.ok) throw new Error(`Exchange rate service returned ${res.status}`);
  const json = await res.json();
  const rate = Number(json?.rates?.BDT);
  if (json?.result !== "success" || !Number.isFinite(rate) || rate <= 0) {
    throw new Error("Exchange rate service did not return a USD→BDT rate");
  }
  return { rate, updatedAt: json.time_last_update_utc };
}

export type RateSource = "loading" | "live" | "fallback" | "manual";

/**
 * Editable USD→BDT rate. Follows the live rate until the user types their
 * own; if the live rate can't be fetched, falls back to the Facebook dollar
 * rate from Settings.
 */
export function useUsdBdtRate() {
  const live = useQuery<LiveRate>({
    queryKey: ["live-exchange-rate", "USD", "BDT"],
    queryFn: fetchLiveUsdBdt,
    staleTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const settings = useAppSettings();
  const [manualRate, setManualRate] = useState<string | null>(null);

  const autoRate = live.data
    ? live.data.rate.toFixed(2)
    : live.isError
      ? String(settings.getNumber("defaultFbDollarRate"))
      : "";

  const rateInput = manualRate ?? autoRate;
  const parsed = parseFloat(rateInput);
  const rate = Number.isFinite(parsed) && parsed > 0 ? parsed : null;

  const source: RateSource =
    manualRate !== null ? "manual" : live.data ? "live" : live.isError ? "fallback" : "loading";

  return {
    /** Text shown in the rate box. */
    rateInput,
    /** Usable rate, or null while loading / when the box holds an invalid value. */
    rate,
    source,
    liveRate: live.data?.rate ?? null,
    liveUpdatedAt: live.data?.updatedAt ?? null,
    isFetching: live.isFetching,
    setRateInput: (value: string) => setManualRate(value),
    /** Drop the user's edit and fetch the live rate again. */
    resetToLiveRate: () => {
      setManualRate(null);
      live.refetch();
    },
  };
}

export type UsdBdtRateState = ReturnType<typeof useUsdBdtRate>;

export function SpendCurrencyToggle({
  value,
  onChange,
  className,
}: {
  value: SpendCurrency;
  onChange: (value: SpendCurrency) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Spend currency"
      className={cn("inline-flex rounded-md border bg-muted/40 p-0.5", className)}
    >
      {(["USD", "BDT"] as const).map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className={cn(
            "px-3 py-1 text-xs font-semibold rounded-[5px] transition-colors",
            value === c
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
          data-testid={`toggle-currency-${c.toLowerCase()}`}
        >
          {c === "USD" ? "$ USD" : "৳ BDT"}
        </button>
      ))}
    </div>
  );
}

function rateHint(fx: UsdBdtRateState): string {
  switch (fx.source) {
    case "loading":
      return "Fetching live rate…";
    case "live":
      return fx.liveUpdatedAt
        ? `Live rate · updated ${format(fx.liveUpdatedAt, "MMM d, h:mm a")}`
        : "Live rate";
    case "fallback":
      return "Live rate unavailable · using Settings rate";
    case "manual":
      return fx.liveRate !== null ? `Edited · live rate is ${fx.liveRate.toFixed(2)}` : "Edited";
  }
}

export function UsdBdtRateField({
  fx,
  id = "usd-bdt-rate",
  compact = false,
}: {
  fx: UsdBdtRateState;
  id?: string;
  compact?: boolean;
}) {
  const invalid = fx.source !== "loading" && fx.rate === null;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className={cn(compact && "text-xs font-semibold")}>
        USD → BDT Rate *
      </Label>
      <div className="flex items-center gap-1">
        <Input
          id={id}
          type="number"
          min={0}
          step={0.01}
          inputMode="decimal"
          placeholder={fx.source === "loading" ? "Loading…" : "e.g. 125.50"}
          value={fx.rateInput}
          onChange={(e) => fx.setRateInput(e.target.value)}
          aria-invalid={invalid}
          className={cn("font-mono", compact && "h-9 text-xs")}
          data-testid="input-usd-bdt-rate"
        />
        {(fx.source === "manual" || fx.source === "fallback") && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn("shrink-0", compact ? "h-9 w-9" : "h-10 w-10")}
            onClick={fx.resetToLiveRate}
            disabled={fx.isFetching}
            title="Use live rate"
            aria-label="Use live rate"
          >
            <RefreshCw className={cn("h-4 w-4", fx.isFetching && "animate-spin")} />
          </Button>
        )}
      </div>
      <p
        className={cn(
          "text-[11px]",
          invalid ? "text-destructive" : fx.source === "fallback" ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
        )}
      >
        {invalid ? "Enter a rate above 0" : rateHint(fx)}
      </p>
    </div>
  );
}
