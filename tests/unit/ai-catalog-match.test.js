/**
 * Unit tests cho bộ khớp danh mục tiếng Việt của Trợ lý AI / Zalo:
 *  - src/lib/aiCatalogMatch.ts
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizeVietnameseText,
  stripVietnameseDiacritics,
  matchCatalogItem,
} = require("../../src/lib/aiCatalogMatch.ts");

test("normalizeVietnameseText và stripVietnameseDiacritics xử lý chuẩn NFC, NFD và đ/Đ", () => {
  assert.equal(normalizeVietnameseText("  Vơ\u0303   Lo\u0300ng  "), "vỡ lòng");
  assert.equal(stripVietnameseDiacritics("  Vơ\u0303   lòng  Đệm  Hát "), "vo long dem hat");
  assert.equal(stripVietnameseDiacritics("ĐẶNG THỊ MAI"), "dang thi mai");
});

test("matchCatalogItem khớp chính xác NFC, chữ hoa tiếng Việt, NFD và không dấu", () => {
  const levels = [
    { id: "lvl-1", label: "Grade 1" },
    { id: "lvl-vl", label: "Vỡ lòng" },
    { id: "lvl-cb", label: "Cơ bản" },
  ];

  assert.equal(matchCatalogItem(levels, "Vỡ lòng")?.id, "lvl-vl");
  assert.equal(matchCatalogItem(levels, "VỠ LÒNG")?.id, "lvl-vl");
  assert.equal(matchCatalogItem(levels, "Vơ\u0303 lo\u0300ng")?.id, "lvl-vl");
  assert.equal(matchCatalogItem(levels, "vo long")?.id, "lvl-vl");
  assert.equal(matchCatalogItem(levels, "co ban")?.id, "lvl-cb");
  assert.equal(matchCatalogItem(levels, "")?.id, undefined);
});

test("matchCatalogItem trả về null khi không khớp (tuyệt đối không gán nhầm 'Vỡ lòng' thành 'Grade 1')", () => {
  const seededLevels = [
    { id: "lvl-school-default-1", label: "Grade 1" },
    { id: "lvl-school-default-2", label: "Grade 2" },
  ];

  assert.equal(matchCatalogItem(seededLevels, "Vỡ lòng"), null);
  assert.equal(matchCatalogItem(seededLevels, "vo long"), null);
});

test("matchCatalogItem kiểm tra đúng ranh giới từ và chữ số (Grade 1 không khớp Grade 10)", () => {
  assert.equal(matchCatalogItem([{ id: "10", label: "Grade 10" }], "Grade 1"), null);

  const mixed = [
    { id: "10", label: "Grade 10" },
    { id: "1", label: "Grade 1" },
  ];
  assert.equal(matchCatalogItem(mixed, "Grade 1")?.id, "1");

  const students = [
    { id: "s1", label: "Châu Nghiệp Phát" },
    { id: "s2", label: "Nguyễn Minh Khang" },
  ];
  assert.equal(matchCatalogItem(students, "chau nghiep phat")?.id, "s1");
  assert.equal(matchCatalogItem(students, "Minh Khang")?.id, "s2");
});
