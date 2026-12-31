import { api } from "@/lib/api";
import type { PageMeta } from "@/features/platform/api";
import type { ResourceFile, ResourceLink } from "@/features/learning-tips/api";

export const SUBJECTS = { math: "Math", science: "Science", social_studies: "Social Studies", ela: "ELA / Reading" } as const;
export const TYPES = {
  video: "Video", worksheet: "Worksheet", passage: "Reading passage", tutorial: "Tutorial", activity: "Interactive activity",
  game: "Game", practice: "Practice", assessment: "Practice assessment", guide: "Parent guide", exemplar: "Exemplar", link: "Website",
  lesson_plan: "Lesson plan", rubric: "Rubric", anchor_chart: "Anchor chart", presentation: "Presentation", strategy: "Teaching strategy",
} as const;
export const FRAMEWORKS = { teks: "TEKS", ccss: "CCSS", ngss: "NGSS", c3: "C3" } as const;
const FRAMEWORK_SUBJECTS: Record<string, string[]> = { ccss: ["math", "ela"], ngss: ["science"], c3: ["social_studies"] };
export const subjectsFor = (framework: string) => Object.entries(SUBJECTS).filter(([key]) => !FRAMEWORK_SUBJECTS[framework] || FRAMEWORK_SUBJECTS[framework].includes(key));
export const EXEMPLAR_KINDS = {
  teacher: "Teacher Exemplar", step_by_step: "Step-by-Step", annotated: "Annotated Exemplar", video: "Video Exemplar", student: "Student Exemplar", error_analysis: "Error Analysis",
} as const;
export const EXEMPLAR_LEVELS = { below: "Below expectations", approaching: "Approaching expectations", meets: "Meets expectations", exceeds: "Exceeds expectations" } as const;
/** "Student Support & Differentiation": the four sections and what each one holds. */
export const SUPPORTS = { eb: "EB Supports", sped: "SPED Supports", differentiation: "Differentiation", intervention: "Progress & Intervention" } as const;
export const SUPPORT_ITEMS: Record<keyof typeof SUPPORTS, Record<string, string>> = {
  eb: { vocabulary: "Academic vocabulary", sentence_stems: "Sentence stems", bilingual: "Bilingual resources", proficiency_scaffolds: "Language proficiency scaffolds", oral_language: "Oral language activities" },
  sped: { accommodations: "Accommodations", modifications: "Modifications", specially_designed_instruction: "Specially designed instruction", iep_goals: "IEP goals", assistive_technology: "Assistive technology" },
  differentiation: { scaffolding: "Scaffolding", flexible_grouping: "Flexible grouping", multiple_approaches: "Multiple instructional approaches", universal_design: "Universal Design for Learning", accessible_assignments: "Accessible assignments" },
  intervention: { progress_monitoring: "Progress monitoring", intervention_resources: "Intervention resources", performance_tracking: "Student performance tracking", instructional_adjustments: "Instructional adjustments" },
};
export const LANGUAGE_LEVELS = { pre_production: "Pre-production", beginning: "Beginning", intermediate: "Intermediate", high_intermediate: "High intermediate", advanced: "Advanced" } as const;
export const VISIBILITY = { everyone: "Everyone", school: "The author's school only", private: "Only the author" } as const;
export const LIBRARY_FILE_ACCEPT = ".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.ppt,.pptx";
export const GRADES = ["PK", "K", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
export const AUDIENCE = ["student", "parent", "teacher"];
export const STATUS = { draft: "Draft", pending: "Waiting for approval", published: "Published", rejected: "Not approved" } as const;

export type LibraryQuestion = { question: string; options: string[]; answer?: number; sampleAnswer?: string };
export type LibraryResource = {
  _id: string; title: string; description: string; grades: string[]; subject: keyof typeof SUBJECTS; topic: string; standard: string;
  type: keyof typeof TYPES; language: string; audience: string[]; links: ResourceLink[]; files: ResourceFile[]; body?: string;
  questions?: LibraryQuestion[]; exemplar?: string; provider: string; license: string; featured: boolean; status: keyof typeof STATUS;
  framework?: keyof typeof FRAMEWORKS | ""; objective?: string; exemplarKind?: keyof typeof EXEMPLAR_KINDS | ""; exemplarLevel?: string;
  supports?: (keyof typeof SUPPORTS)[]; supportItems?: string[]; languageLevels?: string[];
  visibility?: keyof typeof VISIBILITY; relatedTo?: string | null;
  reviewNote?: string; mine?: boolean; linkStatus?: "unchecked" | "ok" | "broken" | "unknown"; linkProblems?: string[];
};
export type LibraryFilters = { q: string; subject: string; grade: string; type: string; status: string; linkStatus: string; language: string; framework: string; exemplarKind: string; supports: string };
export type Standard = { framework: string; subject: string; code: string; topic: string; objective: string; verified: boolean };
export type StandardsResult = {
  committed: boolean; total: number; ready: number; created: number; updated: number; failed: number; errors: { row: number; title: string; error: string }[];
};
export type ImportResult = {
  committed: boolean; total: number; ready: number; created: number; failed: number;
  rows: { row: number; title: string; status: "ready" | "created" | "error"; error?: string }[];
};
export type Language = { code: string; name: string };

/** The same one-line-per-question format the CSV uses. */
export const questionsToText = (questions: LibraryQuestion[] = []) =>
  questions.map((item) => item.options.length
    ? [item.question, ...item.options, String.fromCharCode(65 + (item.answer ?? 0))].join(" | ")
    : [item.question, item.sampleAnswer ?? ""].join(" | ")).join("\n");

export const libraryApi = {
  async list(filters: LibraryFilters, page: number, limit: number) {
    const params = Object.fromEntries(Object.entries({ ...filters, page, limit }).filter(([, value]) => value !== ""));
    const { data } = await api.get("/library/manage", { params });
    return { rows: data.data as LibraryResource[], meta: data.meta as PageMeta & { pending?: number; broken?: number } };
  },
  one: async (id: string) => (await api.get(`/library/${id}`)).data.data as LibraryResource,
  async save(id: string | undefined, body: FormData) {
    return (id ? await api.patch(`/library/${id}`, body) : await api.post("/library", body)).data.message as string;
  },
  remove: (id: string) => api.delete(`/library/${id}`),
  bulk: async (ids: string[], action: string, note = "") => (await api.post("/library/bulk", { ids, action, note })).data.message as string,
  template: async () => (await api.get("/library/template", { responseType: "text" })).data as string,
  importCsv: async (csv: string, options: { commit: boolean; publish: boolean; rightsConfirmed: boolean }) =>
    (await api.post("/library/import", { csv, ...options })).data.data as ImportResult,
  standards: async (params: { framework: string; subject: string; q: string }) => (await api.get("/library/standards", { params })).data.data as Standard[],
  exemplars: async (framework: string, subject: string) =>
    (await api.get("/library", { params: { type: "exemplar", subject, limit: 100, ...(framework ? { framework } : {}) } })).data.data as LibraryResource[],
  standardCounts: async () => (await api.get("/library/standards/summary")).data.data as Record<string, number>,
  standardsTemplate: async () => (await api.get("/library/standards/template", { responseType: "text" })).data as string,
  importStandards: async (csv: string, commit: boolean) => (await api.post("/library/standards/import", { csv, commit })).data.data as StandardsResult,
  removeStandards: async (framework: string) => (await api.delete(`/library/standards/${framework}`)).data.message as string,
  /** Checks every link in batches; returns how many are broken. */
  async checkLinks(onProgress: (checked: number, remaining: number) => void) {
    let checked = 0, broken = 0, before: string | undefined;
    for (;;) {
      const { data } = (await api.post("/library/check-links", { before })).data as {
        data: { checked: number; broken: number; remaining: number; before: string };
      };
      checked += data.checked; broken += data.broken; before = data.before;
      onProgress(checked, data.remaining);
      if (!data.checked || !data.remaining) return { checked, broken };
    }
  },
  languages: async () => ((await api.get("/message/languages")).data.data.languages ?? []) as Language[],
};

export const downloadCsv = (text: string, name: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url; link.download = name; link.click();
  URL.revokeObjectURL(url);
};
