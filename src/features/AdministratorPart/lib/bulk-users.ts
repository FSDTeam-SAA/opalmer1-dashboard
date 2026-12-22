import {
  csvRowToFields,
  mapCsvHeaders,
  parseCsvRows,
} from "@/features/AdminPart/School/lib/school-bulk";
import type { BulkUserPayload, SchoolUserType } from "../api/bulk-users.api";

export const REQUIRED_USER_COLUMNS = ["username", "Id", "password"] as const;

export function userCsvColumns(type: SchoolUserType) {
  return [
    "username",
    "Id",
    "password",
    "email",
    "phoneNumber",
    ...(type === "parent" ? [] : ["gradeLevel", "age", "gender"]),
  ];
}

/**
 * Accepted header spellings per canonical column. Matching ignores case,
 * surrounding spaces, inner spaces, underscores and hyphens, so
 * "Student ID", "student_id" and "STUDENTID" are all the same header.
 */
const USER_COLUMN_ALIASES: Record<string, string[]> = {
  username: [
    "name",
    "full name",
    "student name",
    "teacher name",
    "parent name",
    "user name",
  ],
  Id: [
    "id",
    "student id",
    "teacher id",
    "parent id",
    "user id",
    "school id",
    "login id",
  ],
  password: ["pass"],
  email: ["e-mail", "email address"],
  phoneNumber: ["phone", "phone number", "mobile", "mobile number"],
  gradeLevel: ["grade", "grade level"],
  age: [],
  gender: ["sex"],
};

const COLUMN_LABELS: Record<string, string> = {
  username: "username (name)",
  Id: "Id",
  password: "password",
};

function formatHeaders(headers: string[]): string {
  const shown = headers.map((h) => h.trim()).filter(Boolean);
  return shown.length ? shown.join(", ") : "(none)";
}

/** "6", "6th", "Grade 6", "grade-6" → "6"; anything else stays as-is. */
function normalizeGrade(value: string): string {
  const match = /^(?:grade)?\s*[-:]?\s*(\d+)\s*(?:st|nd|rd|th)?$/i.exec(
    value.trim(),
  );
  return match ? match[1] : value;
}

function normalizeGender(value: string): string {
  const v = value.trim().toLowerCase();
  if (v === "m") return "male";
  if (v === "f") return "female";
  return v;
}

export function parseUserCsv(
  text: string,
  type: SchoolUserType,
): BulkUserPayload[] {
  const rows = parseCsvRows(text);
  const headers = rows.shift() ?? [];
  const allowed = userCsvColumns(type);
  const aliases = Object.fromEntries(
    Object.entries(USER_COLUMN_ALIASES).filter(([key]) =>
      allowed.includes(key),
    ),
  );
  // Columns that are not part of this template (e.g. "Notes", or grade on a
  // parent sheet) are ignored instead of failing the whole upload.
  const { keys, duplicates } = mapCsvHeaders(headers, aliases);

  const missing = REQUIRED_USER_COLUMNS.filter((c) => !keys.includes(c));
  if (missing.length)
    throw new Error(
      `CSV is missing required column${missing.length > 1 ? "s" : ""}: ${missing
        .map((c) => COLUMN_LABELS[c])
        .join(", ")}. Found headers: ${formatHeaders(headers)}.`,
    );
  if (duplicates.length)
    throw new Error(
      `Invalid or duplicate columns: ${duplicates.join(", ")} appears more than once. Found headers: ${formatHeaders(headers)}.`,
    );
  if (!rows.length || rows.length > 500)
    throw new Error("Upload between 1 and 500 users at a time.");

  const ids = new Set<string>();
  return rows.map((values, index) => {
    const fail = (message: string): never => {
      throw new Error(`Row ${index + 2}: ${message}`);
    };
    const fields =
      csvRowToFields(keys, values) ??
      fail("Column count does not match header.");
    const missingValues = REQUIRED_USER_COLUMNS.filter((c) => !fields[c]);
    if (missingValues.length)
      fail(
        `Name, ID and password are required (missing ${missingValues.join(", ")}).`,
      );
    if (ids.has(fields.Id.toLowerCase())) fail("Duplicate ID in file.");
    ids.add(fields.Id.toLowerCase());
    if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))
      fail("Invalid email address.");
    if (fields.gender) fields.gender = normalizeGender(fields.gender);
    if (fields.gender && !["male", "female", "other"].includes(fields.gender))
      fail("Gender must be male, female or other.");
    if (fields.gradeLevel) fields.gradeLevel = normalizeGrade(fields.gradeLevel);
    for (const [key, min, max] of [
      ["gradeLevel", 1, 12],
      ["age", 1, 120],
    ] as const) {
      if (
        fields[key] &&
        (!/^\d+$/.test(fields[key]) ||
          Number(fields[key]) < min ||
          Number(fields[key]) > max)
      )
        fail(`${key} must be between ${min} and ${max}.`);
    }
    return {
      username: fields.username,
      Id: fields.Id,
      password: fields.password,
      email: fields.email || undefined,
      phoneNumber: fields.phoneNumber || undefined,
      gradeLevel: fields.gradeLevel ? Number(fields.gradeLevel) : undefined,
      age: fields.age ? Number(fields.age) : undefined,
      gender: (fields.gender as BulkUserPayload["gender"]) || undefined,
    };
  });
}
