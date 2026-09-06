// Shared currency formatting.
//
// Previously each page defined its own formatCurrency inside the component
// body, which meant the formatter was rebuilt on every render and one page
// (reports) silently disagreed with the other nine about decimal places.
//
// To show decimals everywhere, change maximumFractionDigits here once.
const currencyFormatter = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}
