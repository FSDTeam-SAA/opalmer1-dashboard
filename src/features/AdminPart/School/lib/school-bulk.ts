import type { CreateSchoolPayload } from "../types/school.types";

export const schoolColumns = [
  "name",
  "code",
  "email",
  "phone",
  "address",
  "city",
  "state",
  "country",
  "postalCode",
  "establishedYear",
] as const;

/**
 * Pick the field delimiter from the header line. Google Sheets always exports
 * commas, but Excel in some locales saves ";" and copy-pastes produce tabs.
 */
function detectDelimiter(source: string): string {
  let quoted = false;
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  for (const c of source) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && (c === "\n" || c === "\r")) break;
    else if (!quoted && c in counts) counts[c]++;
  }
  if (counts[","] > 0) return ",";
  if (counts[";"] > 0 && counts[";"] >= counts["\t"]) return ";";
  if (counts["\t"] > 0) return "\t";
  return ",";
}

// CSV supports quoted commas, escaped quotes and multiline fields.
// A leading UTF-8 BOM is stripped and fully empty rows (e.g. the ",,,,"
// rows Google Sheets exports below the data) are skipped.
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(source);
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') {
      if (quoted && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (quoted) {
        quoted = false;
        if (
          source[i + 1] &&
          ![delimiter, "\r", "\n"].includes(source[i + 1])
        )
          throw new Error("Invalid CSV quoting.");
      } else {
        if (cell.trim()) throw new Error("Invalid CSV quoting.");
        cell = "";
        quoted = true;
      }
    } else if (c === delimiter && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
      if (c === "\r" && source[i + 1] === "\n") i++;
    } else cell += c;
  }
  if (quoted) throw new Error("Unclosed quote in CSV file.");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

/** "Student ID", "student_id", " studentId " → "studentid". */
export function normalizeCsvHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_\-]+/g, "");
}

/**
 * Map raw CSV headers to canonical column keys.
 * `aliases` maps canonical key → accepted spellings (any case/spacing).
 * Returns one entry per raw column: the canonical key, or null when the
 * column is blank or not recognised.
 */
export function mapCsvHeaders(
  headers: string[],
  aliases: Record<string, string[]>,
): { keys: (string | null)[]; unknown: string[]; duplicates: string[] } {
  const lookup = new Map<string, string>();
  for (const [key, names] of Object.entries(aliases))
    for (const name of [key, ...names])
      lookup.set(normalizeCsvHeader(name), key);
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  const unknown: string[] = [];
  const keys = headers.map((raw) => {
    const normalized = normalizeCsvHeader(raw);
    if (!normalized) return null;
    const key = lookup.get(normalized);
    if (!key) {
      unknown.push(raw.trim());
      return null;
    }
    if (seen.has(key)) duplicates.add(key);
    seen.add(key);
    return key;
  });
  return { keys, unknown, duplicates: [...duplicates] };
}

/**
 * Turn one CSV data row into a field record using the mapped header keys.
 * Short rows are padded with blanks; extra trailing cells are allowed only
 * when they are empty.
 */
export function csvRowToFields(
  keys: (string | null)[],
  values: string[],
): Record<string, string> | null {
  if (values.slice(keys.length).some(Boolean)) return null;
  const fields: Record<string, string> = {};
  keys.forEach((key, i) => {
    if (key) fields[key] = values[i] ?? "";
  });
  return fields;
}

const schoolAliases: Record<string, string[]> = {
  name: ["school name"],
  code: ["school code"],
  email: ["e-mail"],
  phone: ["phone number", "mobile"],
  address: [],
  city: [],
  state: [],
  country: [],
  postalCode: ["postal code", "zip", "zip code", "postcode"],
  establishedYear: ["established", "established year", "year established"],
};

function formatHeaders(headers: string[]): string {
  const shown = headers.map((h) => h.trim()).filter(Boolean);
  return shown.length ? shown.join(", ") : "(none)";
}

export function parseSchoolCsv(text: string): CreateSchoolPayload[] {
  const rows = parseCsvRows(text);
  const headers = rows.shift() ?? [];
  const { keys, unknown, duplicates } = mapCsvHeaders(headers, schoolAliases);
  if (!keys.includes("name"))
    throw new Error(
      `CSV must include a "name" column. Found headers: ${formatHeaders(headers)}.`,
    );
  if (duplicates.length)
    throw new Error(
      `Invalid or duplicate column: ${duplicates.join(", ")}. Use the CSV template.`,
    );
  if (unknown.length)
    throw new Error(
      `Invalid or duplicate column: unknown column(s) ${unknown.join(", ")}. Allowed: ${schoolColumns.join(", ")}.`,
    );
  if (!rows.length || rows.length > 500)
    throw new Error("Upload between 1 and 500 schools at a time.");
  const names = new Set<string>(),
    codes = new Set<string>();
  return rows.map((values, index) => {
    const fail = (message: string): never => {
      throw new Error(`Row ${index + 2}: ${message}`);
    };
    const fields =
      csvRowToFields(keys, values) ??
      fail("Column count does not match the header.");
    if (!fields.name) fail("School name is required.");
    if (names.has(fields.name.toLowerCase()))
      fail("Duplicate school name in file.");
    names.add(fields.name.toLowerCase());
    if (fields.code) {
      if (codes.has(fields.code.toLowerCase()))
        fail("Duplicate school code in file.");
      codes.add(fields.code.toLowerCase());
    }
    if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))
      fail("Invalid email address.");
    if (
      fields.establishedYear &&
      (!/^\d{4}$/.test(fields.establishedYear) ||
        Number(fields.establishedYear) < 1800)
    )
      fail("Invalid establishment year (minimum 1800).");
    return {
      ...Object.fromEntries(
        Object.entries(fields).filter(
          ([key, value]) => value && key !== "establishedYear",
        ),
      ),
      name: fields.name,
      establishedYear: fields.establishedYear
        ? Number(fields.establishedYear)
        : undefined,
    };
  });
}

export function schoolError(error: unknown): string {
  const response = (error as { response?: { data?: { message?: string } } })
    ?.response;
  return (
    response?.data?.message ||
    (error instanceof Error ? error.message : "Request failed")
  );
}

export async function runSchoolBatch<T>(
  items: T[],
  action: (item: T) => Promise<unknown>,
  onProgress?: (done: number) => void,
) {
  const succeeded: T[] = [],
    failed: { item: T; error: string; status?: number }[] = [];
  for (const item of items) {
    try {
      await action(item);
      succeeded.push(item);
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      failed.push(
        status === undefined
          ? { item, error: schoolError(error) }
          : { item, error: schoolError(error), status },
      );
    }
    onProgress?.(succeeded.length + failed.length);
  }
  return { succeeded, failed };
}
