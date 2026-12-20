// @vitest-environment node
import { describe, expect, it } from "vitest";
import { formatDisplayCurrency, sumDisplayCurrencyAmounts } from "./currency";

// Rust owns the currency model (`codexbar::currency`); these rates mirror the
// merged snapshot the backend returns so the format tests stay deterministic.
const RATES: Record<string, number> = {
  USD: 1,
  GBP: 0.79,
  EUR: 0.92,
  TRY: 48.5,
  // The twelve 0.67.0 additions (upstream fallback rates, 2026-09-24).
  NZD: 1.761,
  SEK: 9.908,
  NOK: 9.48,
  DKK: 6.554,
  PLN: 3.838,
  BRL: 5.117,
  MXN: 17.47,
  ZAR: 16.36,
  THB: 33.37,
  IDR: 17836,
  VND: 25962,
  UAH: 44.86,
  // Upstream ILS fallback rate (open.er-api.com, 2026-10-19).
  ILS: 3.109,
};

describe("preferred currency display", () => {
  it("converts each added currency through the USD pivot", () => {
    for (const code of ["NZD", "SEK", "NOK", "DKK", "PLN", "BRL", "MXN", "ZAR", "THB", "IDR", "VND", "UAH", "ILS"]) {
      const rate = RATES[code];
      // The rendered string carries the Intl symbol prefix (e.g. "NZ$17.61",
      // "17 618 Rp"), so assert on the exact converted digits.
      const expected = new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: code,
      }).format(10 * rate);
      expect(formatDisplayCurrency(10, "USD", code, RATES)).toBe(expected);
      // 换回美元后精确比较本地金额，兼容小数逗号和后置货币符号。
      expect(formatDisplayCurrency(10 * rate, code, "USD", RATES)).toBe(
        new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(10),
      );
    }
    expect(formatDisplayCurrency(10, "EUR", "SEK", RATES)).toBe(
      new Intl.NumberFormat(undefined, { style: "currency", currency: "SEK" }).format(107.7),
    );
  });

  it("formats zero-decimal currencies without fractional units", () => {
    const vnd = formatDisplayCurrency(0.01, "USD", "VND", RATES);
    expect(vnd).toMatch(/260/);
    expect(vnd).not.toMatch(/[.,]\d{1,2}\D*$/);
    expect(formatDisplayCurrency(1, "USD", "JPY", { ...RATES, JPY: 154 })).toMatch(/154(?![.,]\d)/);
  });

  it("keeps AUTO, credits, unknown units, and missing-rate values in source units", () => {
    expect(formatDisplayCurrency(4.25, "USD", "AUTO", RATES)).toMatch(/4\.25/);
    expect(formatDisplayCurrency(4.25, "Credits", "TRY", RATES)).toBe("4.25 Credits");
    expect(formatDisplayCurrency(10, "USD", "TRY", {}, "$")).toBe("$10.00");
  });

  it("prefers the source symbol when both codes match", () => {
    // 自定义符号与系统默认值不同，英文环境也能检查同币种分支。
    const usd = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });
    const symbol = usd.formatToParts(4.25).find((part) => part.type === "currency")!.value;
    expect(formatDisplayCurrency(4.25, "USD", "USD", RATES, "$")).toBe(usd.format(4.25).replace(symbol, "$"));
    expect(formatDisplayCurrency(4.25, " usd ", "USD", RATES, "USD ")).toBe(usd.format(4.25).replace(symbol, "USD "));
    expect(formatDisplayCurrency(4.25, "USD", "USD", RATES)).toBe(usd.format(4.25));
    // 无小数的货币也要保留负数和千位分隔，换币后不能复用来源符号。
    const jpy = new Intl.NumberFormat(undefined, { style: "currency", currency: "JPY" });
    const yen = jpy.formatToParts(-1234).find((part) => part.type === "currency")!.value;
    expect(formatDisplayCurrency(-1234, "JPY", "JPY", RATES, "JP¥")).toBe(jpy.format(-1234).replace(yen, "JP¥"));
    expect(formatDisplayCurrency(4.25, "USD", "EUR", RATES, "USD ")).toBe(
      new Intl.NumberFormat(undefined, { style: "currency", currency: "EUR" }).format(4.25 * RATES.EUR),
    );
  });

  it("sums only converted overview rows and reports incomplete coverage", () => {
    const result = sumDisplayCurrencyAmounts(
      [
        { amount: 10, currency: "USD" },
        { amount: 10, currency: "EUR" },
        { amount: 5, currency: "Credits" },
      ],
      "TRY",
      RATES,
    );
    expect(result.included).toBe(2);
    expect(result.considered).toBe(3);
    expect(result.total).toBeCloseTo(10 * 48.5 + (10 / 0.92) * 48.5, 8);
  });

  it("sums USD-only rows unchanged under AUTO", () => {
    const result = sumDisplayCurrencyAmounts(
      [
        { amount: 10, currency: "USD" },
        { amount: 10, currency: "EUR" },
      ],
      "AUTO",
      RATES,
    );
    expect(result.included).toBe(1);
    expect(result.total).toBe(10);
  });

  it("sums a row in each added currency into the TRY total", () => {
    const result = sumDisplayCurrencyAmounts(
      [
        { amount: 10, currency: "NZD" },
        { amount: 10, currency: "SEK" },
        { amount: 10, currency: "UAH" },
      ],
      "TRY",
      RATES,
    );
    expect(result.included).toBe(3);
    expect(result.considered).toBe(3);
    const expected = ((10 / 1.761) + (10 / 9.908) + (10 / 44.86)) * 48.5;
    expect(result.total).toBeCloseTo(expected, 6);
  });
});
