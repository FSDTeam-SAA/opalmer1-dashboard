import { isAxiosError } from "axios";
import { api } from "@/lib/api";

export type PageMeta = { page: number; limit: number; total: number; totalPages: number };
export type PurgeCount = { key: string; label: string; count: number };
export type ManagedClass = {
  _id: string;
  grade: number;
  subject: string;
  section: string;
  schedule: string;
  period?: number | string | null;
  studentCount: number;
  teacher: { _id: string; name: string; Id: string; email: string } | null;
  school: { _id: string; name: string } | null;
};
type Person = { _id: string; name: string; Id: string; email: string };
export type ClassDetail = ManagedClass & {
  counts: { assignments: number; assessments: number; lessons: number };
  students: (Person & { enrollmentId: string; gradeLevel: number | null; state: string; parents: (Person & { phone: string })[] })[];
};
export type PlatformUser = Person & { type: string; state: string; school: string };
export type ServiceStatus = { key: string; label: string; ok: boolean; message: string; affects: string };

export const RESET_OPTIONS = [
  { key: "assignments", label: "Assignments & homework", note: "With their submissions and grades" },
  { key: "assessments", label: "Assessments", note: "With their questions and results" },
  { key: "grades", label: "Submissions & grades only", note: "Keeps the assignments and assessments" },
  { key: "messages", label: "Messages", note: "Conversations and call history" },
  { key: "announcements", label: "Announcements", note: "" },
  { key: "activity", label: "Activity", note: "Attendance, behavior and notifications" },
  { key: "classes", label: "All classes", note: "With everything inside them" },
  { key: "students", label: "Student accounts", note: "With their records" },
  { key: "parents", label: "Parent accounts", note: "With their conversations" },
  { key: "teachers", label: "Teacher accounts", note: "With their classes and conversations" },
] as const;

export const gradeLabel = (grade: number) => (grade === 0 ? "Kindergarten" : `Grade ${grade}`);
export const totalOf = (rows: PurgeCount[]) => rows.reduce((sum, row) => sum + row.count, 0);
export function errorText(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (isAxiosError(error)) return String(error.response?.data?.message || fallback);
  return error instanceof Error ? error.message : fallback;
}
const clean = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value !== undefined));

export const platformApi = {
  async classes(filters: { q?: string; grade?: string; schoolId?: string }, page: number, limit: number) {
    const { data } = await api.get("/class-admin", { params: clean({ ...filters, page, limit }) });
    return { rows: data.data as ManagedClass[], meta: data.meta as PageMeta };
  },
  async classDetail(id: string) {
    return (await api.get(`/class-admin/${id}`)).data.data as ClassDetail;
  },
  updateClass: (id: string, body: Record<string, unknown>) => api.patch(`/class-admin/${id}`, body),
  removeStudent: (enrollmentId: string) => api.delete(`/student-assign-to-class/${enrollmentId}`),
  addStudent: (classId: string, studentId: string) => api.post("/student-assign-to-class", { classId, studentId }),
  previewClasses: async (ids: string[]) => (await api.post("/class-admin/delete-preview", { ids })).data.data as PurgeCount[],
  deleteClasses: (ids: string[], confirm: string) => api.post("/class-admin/delete", { ids, confirm }),
  async users(filters: { q?: string; type?: string; schoolId?: string }, page: number, limit: number) {
    const { data } = await api.get("/platform/users", { params: clean({ ...filters, page, limit }) });
    return { rows: data.data as PlatformUser[], meta: data.meta as PageMeta };
  },
  previewUsers: async (ids: string[]) => (await api.post("/platform/users/delete-preview", { ids })).data.data as PurgeCount[],
  deleteUsers: (ids: string[], confirm: string) => api.post("/platform/users/delete", { ids, confirm }),
  previewReset: async (scopes: string[], schoolId: string) =>
    (await api.post("/platform/reset/preview", clean({ scopes, schoolId }))).data.data as PurgeCount[],
  reset: async (scopes: string[], schoolId: string, confirm: string, password: string) =>
    (await api.post("/platform/reset", clean({ scopes, schoolId, confirm, password }))).data.data as PurgeCount[],
  status: async () => (await api.get("/platform/status")).data.data as ServiceStatus[],
  /** Teachers of the same school, and same-grade students not yet in the class. */
  classOptions: async (id: string) =>
    (await api.get(`/class-admin/${id}/options`)).data.data as Record<"teachers" | "students", { _id: string; name: string; Id: string }[]>,
};
