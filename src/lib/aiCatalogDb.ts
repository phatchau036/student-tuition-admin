import { getDb } from "@/lib/db";
import { matchCatalogItem } from "@/lib/aiCatalogMatch";
import { STRICT_SCHOOL_SCOPE } from "@/lib/aiToolsQuery";

const CATALOG_LOOKUP_SPEC: Record<
  "subject" | "level" | "class" | "teacher" | "package",
  { table: string; nameCol: string; extraWhere: string; orderBy: string }
> = {
  subject: { table: "subjects", nameCol: "name", extraWhere: "", orderBy: "" },
  level: {
    table: "level_surcharges",
    nameCol: "level_name",
    extraWhere: "",
    orderBy: "ORDER BY sort_order ASC",
  },
  class: { table: "classes", nameCol: "name", extraWhere: "", orderBy: "" },
  teacher: { table: "teachers", nameCol: "name", extraWhere: "AND is_active = 1", orderBy: "" },
  package: {
    table: "tuition_packages",
    nameCol: "name",
    extraWhere: "AND COALESCE(is_active, 1) = 1",
    orderBy: "ORDER BY cycle_value ASC",
  },
};

export async function findScopedCatalog(
  kind: keyof typeof CATALOG_LOOKUP_SPEC,
  schoolId: string,
  rawQuery: unknown,
  fallbackFirst: boolean
): Promise<{ id: string; label: string; matchedQuery: boolean } | null> {
  const db = getDb();
  const spec = CATALOG_LOOKUP_SPEC[kind];
  const res = await db.execute({
    sql: `SELECT id, ${spec.nameCol} AS label FROM ${spec.table}
          WHERE ${STRICT_SCHOOL_SCOPE} ${spec.extraWhere} ${spec.orderBy}`,
    args: [schoolId, schoolId],
  });
  const rows = res.rows.map((r) => ({ id: String(r.id), label: String(r.label || "") }));
  const matched = matchCatalogItem(rows, rawQuery);
  if (matched) {
    return { id: matched.id, label: matched.label, matchedQuery: true };
  }
  if (fallbackFirst && rows.length > 0) {
    return { id: rows[0].id, label: rows[0].label, matchedQuery: false };
  }
  return null;
}

export async function findOrCreateLevel(
  schoolId: string,
  rawLevelName: unknown
): Promise<{ id: string; label: string; created: boolean }> {
  const db = getDb();
  const cleanQuery = String(rawLevelName || "").trim();
  const res = await db.execute({
    sql: `SELECT id, level_name AS label, sort_order FROM level_surcharges
          WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY sort_order ASC`,
    args: [schoolId, schoolId],
  });
  const rows = res.rows.map((r) => ({
    id: String(r.id),
    label: String(r.label || ""),
    sortOrder: Number(r.sort_order || 0),
  }));

  if (cleanQuery) {
    const matched = matchCatalogItem(rows, cleanQuery);
    if (matched) {
      return { id: matched.id, label: matched.label, created: false };
    }
    const nextSort = rows.reduce((max, r) => Math.max(max, r.sortOrder), 0) + 1;
    const newLevelId = `lvl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order)
            VALUES (?, ?, ?, 0, 'fixed', ?)`,
      args: [newLevelId, schoolId, cleanQuery, nextSort],
    });
    return { id: newLevelId, label: cleanQuery, created: true };
  }

  if (rows.length > 0) {
    return { id: rows[0].id, label: rows[0].label, created: false };
  }

  const defaultId = `lvl-${Date.now()}-1`;
  await db.execute({
    sql: `INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order)
          VALUES (?, ?, 'Cơ bản', 0, 'fixed', 1)`,
    args: [defaultId, schoolId],
  });
  return { id: defaultId, label: "Cơ bản", created: true };
}

export async function findOrCreateSubject(
  schoolId: string,
  rawSubjectName: unknown
): Promise<{ id: string; label: string; created: boolean } | null> {
  const db = getDb();
  const cleanQuery = String(rawSubjectName || "").trim();
  const res = await db.execute({
    sql: `SELECT id, name AS label FROM subjects WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY created_at ASC`,
    args: [schoolId, schoolId],
  });
  const rows = res.rows.map((r) => ({ id: String(r.id), label: String(r.label || "") }));

  if (cleanQuery) {
    const matched = matchCatalogItem(rows, cleanQuery);
    if (matched) {
      return { id: matched.id, label: matched.label, created: false };
    }
    const newSubId = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO subjects (id, school_id, name, description, color, is_active)
            VALUES (?, ?, ?, 'Tự động tạo qua Trợ lý AI/Zalo', 'indigo', 1)`,
      args: [newSubId, schoolId, cleanQuery],
    });
    return { id: newSubId, label: cleanQuery, created: true };
  }

  return rows.length > 0 ? { id: rows[0].id, label: rows[0].label, created: false } : null;
}
