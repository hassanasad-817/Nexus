export function formatCurrency(amount: number, currency?: string | null): string {
  const code = isValidCurrencyCode(currency)
    ? (currency as string)
    : inferCurrencyFromLocale() ?? "USD";

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `$ ${amount.toLocaleString()}`;
  }
}

export function formatCurrencyCompact(
  amount: number,
  currency?: string | null,
): string {
  if (amount >= 1_000_000) {
    return `${formatCurrency(amount / 1_000_000, currency)}M`;
  }
  if (amount >= 1_000) {
    return `${formatCurrency(amount / 1_000, currency)}K`;
  }
  return formatCurrency(amount, currency);
}

function isValidCurrencyCode(code?: string | null): boolean {
  if (!code || code.length !== 3) return false;
  return /^[A-Z]{3}$/.test(code);
}

function inferCurrencyFromLocale(): string | null {
  try {
    const options = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "USD",
    }).resolvedOptions();
    return options.currency ?? null;
  } catch {
    return null;
  }
}

