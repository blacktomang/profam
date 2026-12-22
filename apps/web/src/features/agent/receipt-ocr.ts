import { calendarDate } from "../ledger/jakarta-week";
import type { ImageAttachment, TransactionDraft } from "./agent-types";

export type ParsedOcrResult = {
  detectedMode: "receipt" | "note";
  rawText: string;
  transactions: TransactionDraft[];
  noteBullets: string[];
  method: "vision_llm" | "browser_text_detector" | "text_parser";
  warning?: string;
};

const categoryRules: [RegExp, string][] = [
  [
    /market|grocer|supermarket|indomaret|alfamart|beras|sayur|telur|minyak|buah|sembako|roti|susu/i,
    "Groceries",
  ],
  [
    /warung|resto|cafe|kopi|coffee|dinner|lunch|makan|soto|bakso|ayam|pizza|mie|drink/i,
    "Dining",
  ],
  [
    /pln|listrik|electric|water|pdam|wifi|internet|pulsa|token|gas|bpjs|rent|sewa/i,
    "Utilities",
  ],
  [/school|sekolah|book|buku|kid|anak|tuition|spp|swim|stationery/i, "Kids"],
  [
    /grab|gojek|taxi|fuel|bensin|pertamina|toll|tol|parkir|transport|train|kereta/i,
    "Transport",
  ],
  [
    /apotek|pharmacy|clinic|dokter|doctor|obat|hospital|health|vitamin/i,
    "Health",
  ],
  [
    /salary|gaji|retainer|freelance|bonus|income|pemasukan|sold|jual/i,
    "Income",
  ],
];

export function inferCategory(
  text: string,
  kind: "income" | "expense",
): string {
  if (kind === "income") return "Income";
  for (const [pattern, category] of categoryRules) {
    if (pattern.test(text)) return category;
  }
  return "Household";
}

/**
 * Parses common Indonesian & English whole-rupiah formats into positive integer strings.
 * Examples: "Rp 185.000" -> "185000", "85k" -> "85000", "1.25jt" -> "1250000", "142,500" -> "142500".
 */
export function parseRupiahAmount(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase();
  const shortMatch = cleaned.match(
    /(\d+(?:[.,]\d+)?)\s*(jt|juta|m|rb|ribu|k)\b/i,
  );
  if (shortMatch?.[1] && shortMatch[2]) {
    const base = Number(shortMatch[1].replace(",", "."));
    const unit = shortMatch[2].toLowerCase();
    const multiplier =
      unit === "jt" || unit === "juta" || unit === "m" ? 1_000_000 : 1_000;
    const value = Math.round(base * multiplier);
    if (Number.isSafeInteger(value) && value > 0) return String(value);
  }

  const numericMatch = cleaned.match(/(\d{1,3}(?:[.,]\d{3})+|\d{4,16})/);
  if (numericMatch?.[1]) {
    const digits = numericMatch[1].replace(/[.,]/g, "");
    const value = Number(digits);
    if (Number.isSafeInteger(value) && value > 0) return String(value);
  }

  const smallMatch = cleaned.match(/\brp\.?\s*(\d{1,3})\b/i);
  if (smallMatch?.[1]) {
    const value = Number(smallMatch[1]);
    if (Number.isSafeInteger(value) && value > 0) return String(value);
  }

  return null;
}

function extractDate(text: string, fallbackDate: string): string {
  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso?.[1] && calendarDate.safeParse(iso[1]).success) return iso[1];

  const dmy = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (dmy?.[1] && dmy[2] && dmy[3]) {
    const candidate = `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
    if (calendarDate.safeParse(candidate).success) return candidate;
  }
  return fallbackDate;
}

function makeDraftId(prefix: string, index: number) {
  return `${prefix}-${Date.now().toString(36)}-${index}`;
}

/**
 * Pure deterministic parser for receipt text or handwritten meeting notes.
 * Returns validated positive whole-IDR transaction drafts plus non-money bullets.
 */
export function parseReceiptOrNoteText(
  text: string,
  fallbackDate: string,
  requestedMode: "auto" | "receipt" | "note" = "auto",
): Omit<ParsedOcrResult, "method" | "warning"> {
  const normalized = text.trim();
  const lines = normalized
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const date = extractDate(normalized, fallbackDate);
  const looksLikeReceipt =
    requestedMode === "receipt" ||
    (requestedMode === "auto" &&
      /\b(total|subtotal|tunai|cash|kembalian|change|kasir|struk|receipt)\b/i.test(
        normalized,
      ));

  if (looksLikeReceipt) {
    const totalLine = [...lines]
      .reverse()
      .find(
        (line) =>
          /\b(grand\s*total|total\s*belanja|total\s*bayar|total|jumlah|tagihan)\b/i.test(
            line,
          ) && !/\bsubtotal\b/i.test(line),
      );
    const totalAmount = totalLine ? parseRupiahAmount(totalLine) : null;
    const merchant =
      lines.find(
        (line) =>
          !/^(tanggal|date|tgl|no|kasir|struk|receipt|total|subtotal|tunai|kembalian|rp)/i.test(
            line,
          ) &&
          !parseRupiahAmount(line) &&
          line.length >= 3,
      ) ?? "Receipt purchase";

    if (totalAmount) {
      const label = merchant.slice(0, 100);
      return {
        detectedMode: "receipt",
        rawText: normalized,
        transactions: [
          {
            type: "transaction",
            id: makeDraftId("ocr-tx", 0),
            kind: "expense",
            amount: totalAmount,
            label,
            category: inferCategory(normalized, "expense"),
            date,
            source: "ocr",
          },
        ],
        noteBullets: [],
      };
    }
  }

  const transactions: TransactionDraft[] = [];
  const noteBullets: string[] = [];

  lines.forEach((line, index) => {
    const cleaned = line.replace(/^[-*•\d.)]+\s*/, "").trim();
    if (!cleaned) return;
    if (/\b(tunai|kembalian|change|subtotal)\b/i.test(cleaned)) return;

    const amount = parseRupiahAmount(cleaned);
    if (amount) {
      const kind: "income" | "expense" =
        /\b(income|pemasukan|salary|gaji|bonus|refund|sold|jual|received|terima|freelance|retainer)\b/i.test(
          cleaned,
        )
          ? "income"
          : "expense";
      const labelText = cleaned
        .replace(/^(income|expense|pemasukan|pengeluaran)\s*:\s*/i, "")
        .replace(/rp\.?\s*\d[\d.,]*\s*(jt|juta|rb|ribu|k|m)?/gi, "")
        .replace(/\b\d+(?:[.,]\d+)?\s*(jt|juta|rb|ribu|k)\b/gi, "")
        .replace(/\b\d{1,3}(?:[.,]\d{3})+\b/g, "")
        .replace(/\s{2,}/g, " ")
        .replace(/[-:]+$/g, "")
        .trim();

      transactions.push({
        type: "transaction",
        id: makeDraftId("ocr-tx", index),
        kind,
        amount,
        label: (
          labelText || (kind === "income" ? "Income entry" : "Expense entry")
        ).slice(0, 100),
        category: inferCategory(cleaned, kind),
        date: extractDate(cleaned, date),
        source: "ocr",
      });
    } else if (
      !/^(weekly meeting notes?|notes?|catatan|tanggal|date)\s*:?$/i.test(
        cleaned,
      )
    ) {
      noteBullets.push(cleaned);
    }
  });

  return {
    detectedMode:
      requestedMode === "note" || noteBullets.length > 0 ? "note" : "receipt",
    rawText: normalized,
    transactions,
    noteBullets,
  };
}

type BrowserTextDetector = {
  detect: (source: ImageBitmap) => Promise<{ rawValue?: string }[]>;
};

type WindowWithTextDetector = typeof globalThis & {
  TextDetector?: new () => BrowserTextDetector;
};

/**
 * Attempts zero-dependency on-device OCR using the browser TextDetector API
 * (available in supported Chromium builds) when no BYOK Vision LLM key is set.
 */
export async function detectTextInBrowser(
  attachment: ImageAttachment,
): Promise<string | null> {
  if (attachment.rawText?.trim()) {
    return attachment.rawText.trim();
  }
  const detectorCtor = (globalThis as WindowWithTextDetector).TextDetector;
  if (!detectorCtor || typeof createImageBitmap !== "function") {
    return null;
  }
  try {
    const response = await fetch(attachment.dataUrl);
    const blob = await response.blob();
    const bitmap = await createImageBitmap(blob);
    try {
      const detector = new detectorCtor();
      const blocks = await detector.detect(bitmap);
      const text = blocks
        .map((block) => block.rawValue?.trim() ?? "")
        .filter(Boolean)
        .join("\n");
      return text || null;
    } finally {
      bitmap.close?.();
    }
  } catch {
    return null;
  }
}
