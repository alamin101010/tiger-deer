const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toLocaleDigits(value: string | number, lang: string): string {
  if (!lang.startsWith("bn")) return String(value);
  return String(value).replace(/\d/g, (d) => BN_DIGITS[parseInt(d, 10)]);
}

export function formatNumber(value: number, lang: string, decimals = 0): string {
  const formatted = decimals > 0 ? value.toFixed(decimals) : String(value);
  return toLocaleDigits(formatted, lang);
}
