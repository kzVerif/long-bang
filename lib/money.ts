/** All money is stored as integer satang (1 baht = 100 satang) to avoid float errors. */

const fmt = new Intl.NumberFormat("th-TH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const fmtShort = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
});

export function formatBaht(satang: number): string {
  return fmt.format(satang / 100);
}

/** Drops ".00" — for chips and compact labels. */
export function formatBahtShort(satang: number): string {
  return fmtShort.format(satang / 100);
}

/** Parses user input like "1,250.5" into satang. Returns null when invalid. */
export function parseBaht(input: string): number | null {
  const cleaned = input.replace(/[,\s฿]/g, "");
  if (cleaned === "") return null;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const satang = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(satang) ? satang : null;
}

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** Keeps a text field to digits, one dot and two decimals; adds thousands separators. */
export function sanitizeAmountInput(raw: string): string {
  let s = raw.replace(/[^\d.]/g, "");
  const dot = s.indexOf(".");
  if (dot !== -1) {
    s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "").slice(0, 2);
  }
  s = s.replace(/^0+(?=\d)/, "");
  if (s.startsWith(".")) s = "0" + s;
  const [whole, frac] = s.split(".");
  const limited = whole.slice(0, 11);
  return frac !== undefined ? `${group(limited)}.${frac}` : group(limited);
}

export function satangToInput(satang: number): string {
  const whole = Math.floor(satang / 100);
  const frac = satang % 100;
  return frac ? `${group(String(whole))}.${String(frac).padStart(2, "0")}` : group(String(whole));
}
