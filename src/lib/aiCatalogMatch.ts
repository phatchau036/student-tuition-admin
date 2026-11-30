/**
 * Bộ khớp danh mục hỗ trợ tiếng Việt (NFC, bỏ dấu, biên từ/chữ số) cho Trợ lý AI & Zalo.
 */

export interface CatalogMatchCandidate {
  id: string;
  label: string;
}

export function normalizeVietnameseText(input: string): string {
  return String(input || "")
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("vi");
}

export function stripVietnameseDiacritics(input: string): string {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function isWordOrDigitChar(ch: string): boolean {
  if (!ch) return false;
  return /[\p{L}\p{N}]/u.test(ch);
}

function hasSafeBoundaryMatch(haystack: string, needle: string): boolean {
  if (!haystack || needle.length < 2) return false;
  let searchFrom = 0;
  while (searchFrom <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, searchFrom);
    if (idx === -1) return false;

    const prevChar = idx > 0 ? haystack[idx - 1] : "";
    const nextIdx = idx + needle.length;
    const nextChar = nextIdx < haystack.length ? haystack[nextIdx] : "";

    if (!isWordOrDigitChar(prevChar) && !isWordOrDigitChar(nextChar)) {
      return true;
    }
    searchFrom = idx + 1;
  }
  return false;
}

function pickShortestMatch<T extends CatalogMatchCandidate>(matches: T[]): T | null {
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];
  return [...matches].sort((a, b) => a.label.length - b.label.length)[0];
}

/**
 * Khớp một tên danh mục (Môn học, Trình độ, Lớp, Giáo viên, Học sinh) theo 4 mức ưu tiên:
 * 1. Khớp chính xác sau chuẩn hóa NFC + chữ thường tiếng Việt.
 * 2. Khớp chính xác sau khi bỏ dấu tiếng Việt (VD: "vo long" == "Vỡ lòng").
 * 3. Khớp cụm từ có kiểm tra biên từ/chữ số (không tách số như "Grade 1" != "Grade 10") giữ dấu.
 * 4. Khớp cụm từ có kiểm tra biên từ/chữ số không dấu.
 */
export function matchCatalogItem<T extends CatalogMatchCandidate>(
  items: T[],
  rawQuery: unknown
): T | null {
  if (!Array.isArray(items) || items.length === 0) return null;

  const queryRaw = String(rawQuery || "").trim();
  if (!queryRaw) return null;

  const qNorm = normalizeVietnameseText(queryRaw);
  const qAscii = stripVietnameseDiacritics(queryRaw);
  if (!qNorm || !qAscii) return null;

  const normalized = items.map((item) => ({
    item,
    norm: normalizeVietnameseText(item.label),
    ascii: stripVietnameseDiacritics(item.label),
  }));

  // Priority 1: Exact NFC match
  const p1 = normalized.find((entry) => entry.norm === qNorm);
  if (p1) return p1.item;

  // Priority 2: Exact diacritic-stripped match
  const p2 = normalized.find((entry) => entry.ascii === qAscii);
  if (p2) return p2.item;

  // Priority 3: Word/digit-boundary substring match (with accents)
  const p3 = pickShortestMatch(
    normalized.filter((entry) => hasSafeBoundaryMatch(entry.norm, qNorm)).map((entry) => entry.item)
  );
  if (p3) return p3;

  // Priority 4: Word/digit-boundary substring match (diacritic-stripped)
  const p4 = pickShortestMatch(
    normalized
      .filter((entry) => hasSafeBoundaryMatch(entry.ascii, qAscii))
      .map((entry) => entry.item)
  );
  if (p4) return p4;

  return null;
}
