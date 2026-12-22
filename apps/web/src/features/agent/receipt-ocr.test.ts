import { describe, expect, it } from "vitest";
import {
  inferCategory,
  parseReceiptOrNoteText,
  parseRupiahAmount,
} from "./receipt-ocr";

describe("parseRupiahAmount", () => {
  it("parses Indonesian formatted rupiah values", () => {
    expect(parseRupiahAmount("TOTAL Rp 185.000")).toBe("185000");
    expect(parseRupiahAmount("Rp1.250.000")).toBe("1250000");
    expect(parseRupiahAmount("142,500")).toBe("142500");
  });

  it("parses shorthand k, rb, and jt values", () => {
    expect(parseRupiahAmount("spent 85k on groceries")).toBe("85000");
    expect(parseRupiahAmount("kopi 32rb")).toBe("32000");
    expect(parseRupiahAmount("gaji 6.5jt")).toBe("6500000");
  });

  it("returns null when no positive rupiah amount is present", () => {
    expect(parseRupiahAmount("review meeting agenda")).toBeNull();
    expect(parseRupiahAmount("Rp 0")).toBeNull();
  });
});

describe("inferCategory", () => {
  it("maps Indonesian and English keywords cleanly", () => {
    expect(inferCategory("Beras & sayur", "expense")).toBe("Groceries");
    expect(inferCategory("PLN electricity token", "expense")).toBe("Utilities");
    expect(inferCategory("Freelance retainer", "income")).toBe("Income");
  });
});

describe("parseReceiptOrNoteText", () => {
  it("extracts the final receipt total instead of cash paid or change", () => {
    const receipt = `SUPERMARKET HARMONI
Tanggal: 2026-12-20
Beras 5kg          Rp 78.000
Minyak Goreng 2L   Rp 36.000
SUBTOTAL           Rp 114.000
TOTAL              Rp 185.000
TUNAI              Rp 200.000
KEMBALIAN          Rp 15.000`;

    const parsed = parseReceiptOrNoteText(receipt, "2026-12-22", "auto");
    expect(parsed.detectedMode).toBe("receipt");
    expect(parsed.transactions).toHaveLength(1);
    expect(parsed.transactions[0]).toMatchObject({
      kind: "expense",
      amount: "185000",
      label: "SUPERMARKET HARMONI",
      category: "Groceries",
      date: "2026-12-20",
      source: "ocr",
    });
  });

  it("extracts multiple entries and non-money bullets from meeting notes", () => {
    const note = `Weekly meeting notes:
- Expense: Kids swim class Rp 150.000
- Income: Sold old stroller Rp 450.000
- Nadia goal: meal prep on Sunday night`;

    const parsed = parseReceiptOrNoteText(note, "2026-12-22", "note");
    expect(parsed.detectedMode).toBe("note");
    expect(parsed.transactions).toHaveLength(2);
    expect(parsed.transactions[0]).toMatchObject({
      kind: "expense",
      amount: "150000",
      category: "Kids",
    });
    expect(parsed.transactions[1]).toMatchObject({
      kind: "income",
      amount: "450000",
      category: "Income",
    });
    expect(parsed.noteBullets).toContain(
      "Nadia goal: meal prep on Sunday night",
    );
  });
});
