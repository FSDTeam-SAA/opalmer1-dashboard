export type LessonDocument = {
  public_id: string;
  url: string;
};

export type LessonStudent = {
  _id: string;
  username: string;
  role: string;
  type: string;
};

export type LessonTeacher = {
  _id: string;
  username: string;
  role: string;
  type: string;
};

export type LessonClass = {
  _id: string;
  grade: number;
  subject: string;
};

export type LessonData = {
  _id: string;
  studentId: LessonStudent;
  teacherId: LessonTeacher;
  classId: LessonClass;
  title: string;
  objective: string;
  note: string;
  /** Daily Lesson fields (newer lessons). */
  standard?: string;
  summary?: string;
  lessonDate?: string;
  document: LessonDocument;
  isArchived: boolean;
  created_at: string;
  updated_at: string;
};

export type LessonResponse = {
  success: boolean;
  message: string;
  data: LessonData[];
};

export type SingleLessonResponse = {
  success: boolean;
  message: string;
  data: LessonData;
};

/** Lesson date, falling back to when the lesson was created. */
export const lessonDisplayDate = (lesson: Pick<LessonData, "lessonDate" | "created_at">) =>
  lesson.lessonDate || lesson.created_at || "";

/** Lesson summary, falling back to the legacy note. */
export const lessonDisplaySummary = (lesson: Pick<LessonData, "summary" | "note">) =>
  (lesson.summary || "").trim() || (lesson.note || "").trim();
