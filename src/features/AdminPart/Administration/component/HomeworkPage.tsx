"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import PageHeader from "@/components/sheard/PageHeader";

import { useStudentDetails } from "../hooks/useStudents";
import { matchesSubject } from "../api/subjectScope";
import { useHomework } from "../hooks/useHomework";
import { Skeleton } from "@/components/ui/skeleton";
import { HomeworkData, HomeworkKind } from "../types/homework.types";
import { format } from "date-fns";

/** Rows saved before `kind` existed are assignments. */
export const homeworkKind = (homework: HomeworkData): HomeworkKind =>
  homework.kind === "homework" ? "homework" : "assignment";

const KIND_LABEL: Record<HomeworkKind, string> = {
  assignment: "Assignment",
  homework: "Homework",
};

type KindFilter = "all" | HomeworkKind;

const FILTERS: { value: KindFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "assignment", label: "Assignments" },
  { value: "homework", label: "Homework" },
];

function KindBadge({ kind }: { kind: HomeworkKind }) {
  const colors =
    kind === "homework"
      ? "bg-[#e8f5ee] text-[#2f7d55]"
      : "bg-[#f3e8f8] text-[#871dad]";
  return (
    <span
      data-testid="homework-kind-badge"
      className={`inline-block rounded-full px-3 py-1 text-[13px] font-medium ${colors}`}
    >
      {KIND_LABEL[kind]}
    </span>
  );
}

/* ───── Assignment / Homework Card ───── */
function HomeworkCard({ homework }: { homework: HomeworkData }) {
  const date = homework.assignedDate || homework.created_at;
  const dateStr = date ? format(new Date(date), "MMMM d, yyyy") : "N/A";

  return (
    <div className="rounded-[10px] bg-white px-5 py-5 shadow-[0px_0px_20px_0px_rgba(6,51,54,0.1)]">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[22px] font-medium text-black">{homework.title}</h3>
        <KindBadge kind={homeworkKind(homework)} />
      </div>
      <p className="mt-2 text-[18px] font-light text-[#666]">
        {homework.description || "No description provided."}
      </p>
      {homework.file && homework.file.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {homework.file.map((f) => (
            <a
              key={f._id}
              href={f.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[14px] text-[#871dad] underline"
            >
              View File
            </a>
          ))}
        </div>
      )}
      <div className="my-3 h-[1px] bg-gray-200" />
      <p className="text-[14px] font-light text-[#666]">Assigned: {dateStr}</p>
    </div>
  );
}

const PAGE_TITLE = "Assignments and Homework";

export default function HomeworkPage({
  slug: _slug,
  studentSlug,
  subjectSlug,
}: {
  slug?: string;
  studentSlug: string;
  subjectSlug: string;
}) {
  const [filter, setFilter] = useState<KindFilter>("all");
  const student = useStudentDetails(studentSlug);
  const subject = student.data?.subjects.find((s) =>
    matchesSubject(s, subjectSlug),
  );
  const query = useHomework(studentSlug, subject?.classId);
  const homework = subject ? (query.data ?? []) : [];
  const isLoading = student.isLoading || query.isLoading;
  const isError = student.isError || query.isError;

  const visible = homework.filter(
    (hw) => filter === "all" || homeworkKind(hw) === filter,
  );
  const activeHomework = visible.filter((hw) => !hw.archived);
  const archivedHomework = visible.filter((hw) => hw.archived);
  const noun =
    filter === "all"
      ? "assignments or homework"
      : filter === "homework"
        ? "homework"
        : "assignments";

  if (isLoading) {
    return (
      <div className="space-y-8 pt-10 mt-32">
        <PageHeader title={PAGE_TITLE} />
        <Skeleton className="h-[200px] w-full rounded-[10px]" />
        <div className="grid grid-cols-2 gap-5">
          <Skeleton className="h-[150px] rounded-[10px]" />
          <Skeleton className="h-[150px] rounded-[10px]" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-8 pt-10 mt-32">
        <PageHeader title={PAGE_TITLE} />
        <div className="rounded-[20px] bg-white p-10 text-center shadow-[0px_0px_20px_0px_rgba(0,0,0,0.08)]">
          <p className="text-[18px] font-medium text-[#e64540]">
            Failed to load assignments and homework
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pt-10 mt-32">
      <PageHeader title={PAGE_TITLE} />
      <div role="group" aria-label="Filter by type" className="flex gap-2">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={filter === option.value}
            onClick={() => setFilter(option.value)}
            className={`cursor-pointer rounded-full px-4 py-2 text-[15px] font-medium transition-colors ${
              filter === option.value
                ? "bg-[#871dad] text-white"
                : "bg-white text-[#871dad] shadow-[0px_0px_10px_0px_rgba(0,0,0,0.08)]"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* Active */}
      <div>
        <h2 className="text-[30px] font-semibold text-[#333]">Active</h2>
        <div className="mt-4 grid grid-cols-2 gap-5">
          {activeHomework.map((hw) => (
            <HomeworkCard key={hw._id} homework={hw} />
          ))}
          {activeHomework.length === 0 && (
            <p className="text-gray-500">No active {noun} found.</p>
          )}
        </div>
      </div>

      {/* Archived */}
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-[30px] font-semibold text-[#333]">Archived</h2>
          <button className="cursor-pointer text-[#871dad] hover:text-[#751a99] transition-colors">
            <CalendarDays size={32} />
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-5">
          {archivedHomework.map((hw) => (
            <HomeworkCard key={hw._id} homework={hw} />
          ))}
          {archivedHomework.length === 0 && (
            <p className="text-gray-500">No archived {noun} found.</p>
          )}
        </div>
      </div>
    </div>
  );
}
