"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import PageHeader from "@/components/sheard/PageHeader";
import ListPagination from "@/components/shared/ListPagination";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fetchSchools } from "@/features/AdminPart/School/api/school.api";
import ConfirmDelete, { field, outline, primary } from "./ConfirmDelete";
import { errorText, gradeLabel, platformApi, type ClassDetail } from "./api";

const classTitle = (cls: { grade: number; subject: string; section: string }) =>
  [cls.subject, gradeLabel(cls.grade), cls.section && `Section ${cls.section}`].filter(Boolean).join(" · ");

function ClassPanel({ id, onClose, onDelete }: { id: string; onClose: () => void; onDelete: () => void }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["class-admin", "detail", id], queryFn: () => platformApi.classDetail(id) });
  const cls = query.data;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>{cls ? classTitle(cls) : "Class"}</DialogTitle>
          <DialogDescription>
            {cls ? `${cls.school?.name ?? "No school"} · ${cls.counts.assignments} assignments · ${cls.counts.assessments} assessments · ${cls.counts.lessons} lessons` : "Class details"}
          </DialogDescription>
        </DialogHeader>
        {query.isPending && <p role="status" className="text-sm text-gray-500">Loading class…</p>}
        {query.isError && <p role="alert" className="text-sm text-red-600">{errorText(query.error)}</p>}
        {cls && <ClassEditor key={cls._id} cls={cls} onChanged={() => queryClient.invalidateQueries({ queryKey: ["class-admin"] })} onDelete={onDelete} />}
      </DialogContent>
    </Dialog>
  );
}

function ClassEditor({ cls, onChanged, onDelete }: { cls: ClassDetail; onChanged: () => void; onDelete: () => void }) {
  const [form, setForm] = useState({
    subject: cls.subject, grade: String(cls.grade), section: cls.section, schedule: cls.schedule, teacherId: cls.teacher?._id ?? "",
  });
  const [studentId, setStudentId] = useState("");
  const [removing, setRemoving] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ error: boolean; text: string } | null>(null);
  const options = useQuery({ queryKey: ["class-admin", "options", cls._id], queryFn: () => platformApi.classOptions(cls._id) });
  const teachers = options.data?.teachers ?? [];
  const candidates = options.data?.students ?? [];
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setNote(null);
    try {
      await work();
      setNote({ error: false, text: done });
      onChanged();
    } catch (error) {
      setNote({ error: true, text: errorText(error) });
    } finally {
      setBusy(false);
    }
  };
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [key]: event.target.value });
  return (
    <div className="space-y-5">
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          const { teacherId, ...rest } = form;
          void run(() => platformApi.updateClass(cls._id, { ...rest, grade: Number(form.grade), ...(teacherId ? { teacherId } : {}) }), "Class saved.");
        }}
      >
        <label className="text-sm font-medium">Subject<input className={`${field} mt-1`} value={form.subject} onChange={set("subject")} required /></label>
        <label className="text-sm font-medium">Grade
          <select className={`${field} mt-1`} value={form.grade} onChange={set("grade")}>
            {Array.from({ length: 13 }, (_, grade) => <option key={grade} value={grade}>{gradeLabel(grade)}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">Section<input className={`${field} mt-1`} value={form.section} onChange={set("section")} /></label>
        <label className="text-sm font-medium">Schedule<input className={`${field} mt-1`} value={form.schedule} onChange={set("schedule")} /></label>
        <label className="text-sm font-medium sm:col-span-2">Teacher
          <select className={`${field} mt-1`} value={form.teacherId} onChange={set("teacherId")}>
            {!cls.teacher && <option value="">No teacher</option>}
            {cls.teacher && !teachers.some((row) => row._id === cls.teacher?._id) && <option value={cls.teacher._id}>{cls.teacher.name} ({cls.teacher.Id})</option>}
            {teachers.map((row) => <option key={row._id} value={row._id}>{row.name} ({row.Id})</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button className={primary} disabled={busy}>Save class</button>
          <button type="button" className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50" onClick={onDelete}>Delete class</button>
        </div>
      </form>
      {note && <p role={note.error ? "alert" : "status"} className={`text-sm ${note.error ? "text-red-600" : "text-green-700"}`}>{note.text}</p>}
      <section>
        <h3 className="font-semibold">Students ({cls.students.length})</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <select aria-label="Student to add" className={`${field} min-w-0 flex-1`} value={studentId} onChange={(event) => setStudentId(event.target.value)}>
            <option value="">{candidates.length ? "Choose a student to add" : `No other ${gradeLabel(cls.grade)} students in this school`}</option>
            {candidates.map((row) => <option key={row._id} value={row._id}>{row.name} ({row.Id})</option>)}
          </select>
          <button className={outline} disabled={!studentId || busy} onClick={() => run(async () => { await platformApi.addStudent(cls._id, studentId); setStudentId(""); }, "Student added.")}>Add</button>
        </div>
        <ul className="mt-3 divide-y rounded-xl border">
          {cls.students.map((student) => (
            <li key={student.enrollmentId} className="flex flex-wrap items-start justify-between gap-3 p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium">{student.name} <span className="text-gray-500">({student.Id})</span></p>
                <p className="break-words text-gray-600">
                  {student.parents.length ? `Parents: ${student.parents.map((parent) => `${parent.name}${parent.email ? ` (${parent.email})` : ""}`).join(", ")}` : "No parent linked"}
                </p>
              </div>
              {removing === student.enrollmentId ? (
                <span className="flex gap-2">
                  <button className="font-semibold text-red-600" disabled={busy} onClick={() => run(async () => { await platformApi.removeStudent(student.enrollmentId); setRemoving(""); }, "Student removed from this class.")}>Confirm remove</button>
                  <button className="text-gray-600" onClick={() => setRemoving("")}>Cancel</button>
                </span>
              ) : (
                <button className="text-red-600 underline" aria-label={`Remove ${student.name}`} onClick={() => setRemoving(student.enrollmentId)}>Remove</button>
              )}
            </li>
          ))}
          {!cls.students.length && <li className="p-3 text-sm text-gray-500">No students in this class.</li>}
        </ul>
      </section>
    </div>
  );
}

export default function ClassesPage() {
  const isAdmin = usePathname().startsWith("/admin/");
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [filters, setFilters] = useState({ q: "", grade: "", schoolId: "" });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState("");
  const [deleting, setDeleting] = useState<string[]>([]);
  const [done, setDone] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((current) => (current.q === text.trim() ? current : { ...current, q: text.trim() }));
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [text]);
  const schools = useQuery({ queryKey: ["school-options"], queryFn: fetchSchools, enabled: isAdmin });
  const query = useQuery({
    queryKey: ["class-admin", "list", filters, page, limit],
    queryFn: () => platformApi.classes(filters, page, limit),
    placeholderData: keepPreviousData,
  });
  const rows = query.data?.rows ?? [];
  const allChosen = rows.length > 0 && rows.every((row) => selected.includes(row._id));
  // A choice never carries over to rows that are no longer on screen.
  const change = (next: Partial<typeof filters>) => { setFilters({ ...filters, ...next }); setPage(1); setSelected([]); };
  return (
    <div className="space-y-4">
      <PageHeader title="Classes" />
      <div className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-3">
        <label className="relative">
          <Search size={16} className="absolute left-3 top-3 text-gray-400" aria-hidden />
          <input className={`${field} pl-9`} aria-label="Search classes" placeholder="Search subject, section or teacher" value={text} onChange={(event) => { setText(event.target.value); setSelected([]); }} />
        </label>
        <select className={field} aria-label="Grade" value={filters.grade} onChange={(event) => change({ grade: event.target.value })}>
          <option value="">All grades</option>
          {Array.from({ length: 13 }, (_, grade) => <option key={grade} value={grade}>{gradeLabel(grade)}</option>)}
        </select>
        {isAdmin && (
          <select className={field} aria-label="School" value={filters.schoolId} onChange={(event) => change({ schoolId: event.target.value })}>
            <option value="">All schools</option>
            {schools.data?.map((school) => <option key={school._id} value={school._id}>{school.name}</option>)}
          </select>
        )}
      </div>
      {done && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{done}</p>}
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        {selected.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
            <span>{selected.length} selected</span>
            <button className="font-semibold text-red-600" onClick={() => setDeleting(selected)}>Delete selected</button>
          </div>
        )}
        {query.isPending && <p role="status" className="p-4 text-sm text-gray-500">Loading classes…</p>}
        {query.isError && <p role="alert" className="p-4 text-sm text-red-600">{errorText(query.error)} <button className="underline" onClick={() => query.refetch()}>Retry</button></p>}
        {query.data && !rows.length && <p className="p-4 text-sm text-gray-500">No classes match.</p>}
        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-gray-500">
                <tr>
                  <th className="p-2"><input type="checkbox" aria-label="Select all on this page" checked={allChosen} onChange={() => setSelected(allChosen ? [] : rows.map((row) => row._id))} /></th>
                  <th className="p-2">Class</th><th className="p-2">Teacher</th>{isAdmin && <th className="p-2">School</th>}<th className="p-2">Students</th><th className="p-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row) => (
                  <tr key={row._id}>
                    <td className="p-2"><input type="checkbox" aria-label={`Select ${classTitle(row)}`} checked={selected.includes(row._id)} onChange={() => setSelected(selected.includes(row._id) ? selected.filter((id) => id !== row._id) : [...selected, row._id])} /></td>
                    <td className="p-2 font-medium">{classTitle(row)}</td>
                    <td className="p-2">{row.teacher ? `${row.teacher.name} (${row.teacher.Id})` : "No teacher"}</td>
                    {isAdmin && <td className="p-2">{row.school?.name ?? ""}</td>}
                    <td className="p-2">{row.studentCount}</td>
                    <td className="p-2 text-right"><button className="font-semibold text-[#871dad]" aria-label={`Manage ${classTitle(row)}`} onClick={() => setOpen(row._id)}>Manage</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {query.data && query.data.meta.total > 0 && (
          <ListPagination page={query.data.meta.page} pageSize={limit} total={query.data.meta.total} onPageChange={(next) => { setPage(next); setSelected([]); }} onPageSizeChange={(size) => { setLimit(size); setPage(1); setSelected([]); }} />
        )}
      </div>
      {open && <ClassPanel id={open} onClose={() => setOpen("")} onDelete={() => { setDeleting([open]); setOpen(""); }} />}
      {deleting.length > 0 && (
        <ConfirmDelete
          title={deleting.length === 1 ? "Delete this class?" : `Delete ${deleting.length} classes?`}
          word="DELETE"
          previewKey={["classes", deleting]}
          preview={() => platformApi.previewClasses(deleting)}
          onClose={() => setDeleting([])}
          onConfirm={async (word) => {
            await platformApi.deleteClasses(deleting, word);
            setDone(`${deleting.length} class${deleting.length === 1 ? "" : "es"} deleted.`);
            setDeleting([]);
            setSelected([]);
            await queryClient.invalidateQueries({ queryKey: ["class-admin"] });
          }}
        />
      )}
    </div>
  );
}
