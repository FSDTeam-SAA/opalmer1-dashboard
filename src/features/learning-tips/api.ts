import { isAxiosError } from "axios";
import { api } from "@/lib/api";

/** Files that can be attached: PDF, photos/screenshots and Word documents. */
export const RESOURCE_FILE_ACCEPT = ".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx";
export const RESOURCE_FILE_EXTENSIONS = [
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "heic",
  "doc",
  "docx",
];
export const MAX_RESOURCE_FILES = 10;

export type ResourceFile = {
  url: string;
  downloadUrl?: string;
  public_id?: string;
  filename?: string;
  mimeType?: string;
};
export type ResourceLink = {
  url: string;
  title?: string;
  kind?: "youtube" | "link";
};

export type LearningTip = {
  _id: string;
  title: string;
  description?: string;
  tipDate?: string;
  created_at?: string;
  imageUrl?: string;
  img?: string[];
  schoolId: string;
  administratorId?: string;
  authorType?: string;
  links?: ResourceLink[];
  files?: ResourceFile[];
};

export type HomeworkHelpPost = {
  _id: string;
  title: string;
  description?: string;
  date?: string;
  createdAt?: string;
  url?: string;
  links?: ResourceLink[];
  files?: ResourceFile[];
  classId?: { _id: string; name?: string } | null;
  schoolWide?: boolean;
  homework?: { _id: string; title: string } | null;
  canEdit?: boolean;
};

/** What the add/edit form collects (both sections share it). */
export type ResourceFormValues = {
  date: string; // YYYY-MM-DD
  title: string;
  text: string;
  links: { url: string; title: string }[];
  files: File[];
  removeFiles?: string[];
  schoolId?: string;
};

export const isYoutube = (url: string) => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host === "youtu.be" ||
      host === "youtube.com" ||
      host.endsWith(".youtube.com") ||
      host.endsWith("youtube-nocookie.com")
    );
  } catch {
    return false;
  }
};

/** Adds https:// when missing; null when it is not a web link. */
export function normalizeLink(raw: string): string | null {
  let text = raw.trim();
  if (!text) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `https://${text}`;
  try {
    const url = new URL(text);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes("."))
      return null;
    return url.toString();
  } catch {
    return null;
  }
}

export const todayInput = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/** US date (MM/DD/YYYY) for display. */
export function formatUsDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  });
}

/** Multipart body; `dateField` is tipDate (Learning Tips) or resourceDate (Homework Help). */
export function buildResourceForm(
  values: ResourceFormValues,
  dateField: "tipDate" | "resourceDate",
) {
  const form = new FormData();
  form.append("title", values.title.trim());
  form.append("description", values.text.trim());
  // Noon local time keeps the chosen day in every US time zone.
  const [year, month, day] = values.date.split("-").map(Number);
  if (year && month && day)
    form.append(dateField, new Date(year, month - 1, day, 12).toISOString());
  form.append(
    "links",
    JSON.stringify(
      values.links
        .filter((link) => link.url.trim())
        .map((link) => ({ url: link.url.trim(), title: link.title.trim() })),
    ),
  );
  if (values.removeFiles?.length)
    form.append("removeFiles", JSON.stringify(values.removeFiles));
  if (values.schoolId) form.append("schoolId", values.schoolId);
  for (const file of values.files) form.append("files", file);
  return form;
}

export function resourceError(error: unknown) {
  if (isAxiosError(error))
    return String(
      error.response?.data?.message || "Unable to save. Please try again.",
    );
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

const list = <T>(body: { data?: unknown }): T[] => {
  const data = body?.data as unknown;
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object" && Array.isArray((data as { tips?: T[] }).tips))
    return (data as { tips: T[] }).tips;
  return [];
};

export const resourcesApi = {
  async mySchoolId(): Promise<string | null> {
    const { data } = await api.get("/users/me");
    const school = data?.data?.schoolId;
    return (school && typeof school === "object" ? school._id : school) ?? null;
  },
  async learningTips(schoolId: string): Promise<LearningTip[]> {
    const { data } = await api.get("/learning-tips/by-school", {
      params: { schoolId },
    });
    return list<LearningTip>(data);
  },
  async createLearningTip(values: ResourceFormValues) {
    const { data } = await api.post(
      "/learning-tips",
      buildResourceForm(values, "tipDate"),
    );
    return data?.data as LearningTip;
  },
  async updateLearningTip(id: string, values: ResourceFormValues) {
    const { data } = await api.patch(
      `/learning-tips/${id}`,
      buildResourceForm({ ...values, schoolId: undefined }, "tipDate"),
    );
    return data?.data as LearningTip;
  },
  async deleteLearningTip(id: string) {
    await api.delete(`/learning-tips/${id}`);
  },
  async homeworkHelp(schoolId?: string): Promise<HomeworkHelpPost[]> {
    const { data } = await api.get("/feed/homework-help/manage", {
      params: schoolId ? { schoolId } : {},
    });
    return list<HomeworkHelpPost>(data);
  },
  async createHomeworkHelp(values: ResourceFormValues) {
    const { data } = await api.post(
      "/feed/homework-help",
      buildResourceForm(values, "resourceDate"),
    );
    return data?.data as HomeworkHelpPost;
  },
  async updateHomeworkHelp(id: string, values: ResourceFormValues) {
    const { data } = await api.patch(
      `/feed/homework-help/${id}`,
      buildResourceForm({ ...values, schoolId: undefined }, "resourceDate"),
    );
    return data?.data as HomeworkHelpPost;
  },
  async deleteHomeworkHelp(id: string) {
    await api.delete(`/feed/homework-help/${id}`);
  },
};
