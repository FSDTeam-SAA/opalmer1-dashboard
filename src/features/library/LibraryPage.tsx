"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import PageHeader from "@/components/sheard/PageHeader";
import ListPagination from "@/components/shared/ListPagination";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { danger, field, outline, primary } from "@/features/platform/ConfirmDelete";
import { errorText } from "@/features/platform/api";
import ImportDialog from "./ImportDialog";
import ResourceForm from "./ResourceForm";
import StandardsDialog from "./StandardsDialog";
import { EXEMPLAR_KINDS, FRAMEWORKS, GRADES, libraryApi, STATUS, SUBJECTS, SUPPORTS, TYPES, VISIBILITY, type LibraryFilters, type LibraryResource } from "./api";

const EMPTY: LibraryFilters = { q: "", subject: "", grade: "", type: "", status: "", linkStatus: "", language: "", framework: "", exemplarKind: "", supports: "" };
type Action = { ids: string[]; kind: "delete" | "reject" };

export default function LibraryPage() {
  const isAdmin = usePathname().startsWith("/admin/");
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<LibraryResource | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [standards, setStandards] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => { setFilters((current) => (current.q === text.trim() ? current : { ...current, q: text.trim() })); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [text]);
  const query = useQuery({ queryKey: ["library", filters, page, limit], queryFn: () => libraryApi.list(filters, page, limit), placeholderData: keepPreviousData });
  const languages = useQuery({ queryKey: ["library-languages"], queryFn: libraryApi.languages, staleTime: Infinity });
  const languageName = (code: string) => languages.data?.find((item) => item.code === code)?.name ?? code;
  const rows = query.data?.rows ?? [];
  const meta = query.data?.meta;
  const change = (next: Partial<LibraryFilters>) => { setFilters({ ...filters, ...next }); setPage(1); setSelected([]); };
  const run = async (work: () => Promise<string>) => {
    setBusy(true); setMessage(null);
    try { setMessage({ error: false, text: await work() }); await queryClient.invalidateQueries({ queryKey: ["library"] }); return true; }
    catch (error) { setMessage({ error: true, text: errorText(error) }); return false; }
    finally { setBusy(false); }
  };
  const bulk = async (ids: string[], kind: string, why = "") => { if (await run(() => libraryApi.bulk(ids, kind, why))) setSelected([]); };
  const pick = (key: keyof LibraryFilters, label: string, options: [string, string][]) => (
    <select className={field} aria-label={label} value={filters[key]} onChange={(event) => change({ [key]: event.target.value })}>
      <option value="">{label}: all</option>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>
  );
  return (
    <div className="space-y-4">
      <PageHeader title="Resource Library" />
      <div className="flex flex-wrap gap-3">
        <button className={primary} onClick={() => setEditing("new")}>Add resource</button>
        {isAdmin && <button className={outline} onClick={() => setImporting(true)}>Import CSV</button>}
        {isAdmin && <button className={outline} onClick={() => setStandards(true)}>Academic standards</button>}
        {isAdmin && <button className={outline} disabled={busy} onClick={() => run(async () => {
          const result = await libraryApi.checkLinks((checked, remaining) => setMessage({ error: false, text: `Checked ${checked}, ${remaining} left…` }));
          return `${result.checked} resources with links checked. ${result.broken} broken.`;
        })}>Check links</button>}
        {isAdmin && Boolean(meta?.pending) && <button className={outline} onClick={() => change({ status: "pending" })}>{meta?.pending} waiting for approval</button>}
        {isAdmin && Boolean(meta?.broken) && <button className={outline} onClick={() => change({ linkStatus: "broken" })}>{meta?.broken} with broken links</button>}
      </div>
      {!isAdmin && <p className="text-sm text-gray-600">Resources you submitted. The platform admin approves them before they appear in the app.</p>}
      <div className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <input className={field} aria-label="Search library" placeholder="Search title, topic or standard" value={text} onChange={(event) => { setText(event.target.value); setSelected([]); }} />
        {pick("subject", "Subject", Object.entries(SUBJECTS))}
        {pick("grade", "Grade", GRADES.map((grade) => [grade, grade === "PK" ? "Pre-K" : grade]))}
        {pick("type", "Type", Object.entries(TYPES))}
        {pick("framework", "Framework", Object.entries(FRAMEWORKS))}
        {pick("exemplarKind", "Exemplar type", Object.entries(EXEMPLAR_KINDS))}
        {pick("supports", "Student support", Object.entries(SUPPORTS))}
        {pick("language", "Language", (languages.data ?? []).map((item) => [item.code, item.name]))}
        {pick("status", "Status", Object.entries(STATUS))}
        {isAdmin && pick("linkStatus", "Links", [["broken", "Broken"], ["unknown", "Could not check"], ["unchecked", "Not checked"], ["ok", "Working"]])}
      </div>
      {message && <p role={message.error ? "alert" : "status"} className={`rounded-xl p-3 text-sm ${message.error ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}>{message.text}</p>}
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        {isAdmin && rows.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={rows.every((row) => selected.includes(row._id))} onChange={(event) => setSelected(event.target.checked ? rows.map((row) => row._id) : [])} />Select page</label>
            {selected.length > 0 && <>
              <span>{selected.length} selected</span>
              {[["publish", "Approve & publish"], ["unpublish", "Unpublish"], ["feature", "Feature"], ["unfeature", "Remove feature"]].map(([kind, name]) => <button key={kind} disabled={busy} className="font-semibold text-[#871dad]" onClick={() => bulk(selected, kind)}>{name}</button>)}
              <button className="font-semibold text-amber-700" onClick={() => { setNote(""); setAction({ ids: selected, kind: "reject" }); }}>Do not approve</button>
              <button className="font-semibold text-red-600" onClick={() => setAction({ ids: selected, kind: "delete" })}>Delete</button>
            </>}
          </div>
        )}
        {query.isPending && <p role="status" className="p-4 text-sm text-gray-500">Loading resources…</p>}
        {query.isError && <p role="alert" className="p-4 text-sm text-red-600">{errorText(query.error)} <button className="underline" onClick={() => query.refetch()}>Retry</button></p>}
        {query.data && !rows.length && <p className="p-4 text-sm text-gray-500">No resources match. Add one{isAdmin ? " or import a CSV file" : ""}.</p>}
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row._id} className="flex flex-wrap items-start gap-3 py-3 text-sm">
              {isAdmin && <input type="checkbox" className="mt-1" aria-label={`Select ${row.title}`} checked={selected.includes(row._id)} onChange={() => setSelected(selected.includes(row._id) ? selected.filter((id) => id !== row._id) : [...selected, row._id])} />}
              <div className="min-w-0 flex-1 break-words">
                <p className="flex items-center gap-1 font-semibold">{row.featured && <Star size={14} className="shrink-0 text-amber-500" aria-label="Featured" />}{row.title}</p>
                <p className="text-gray-600">{SUBJECTS[row.subject]} · {row.exemplarKind ? EXEMPLAR_KINDS[row.exemplarKind] : TYPES[row.type]} · Grades {row.grades.join(", ")} · {languageName(row.language)}{row.topic ? ` · ${row.topic}` : ""}{row.supports?.length ? ` · ${row.supports.map((item) => SUPPORTS[item]).join(", ")}` : ""}{row.standard ? ` · ${row.framework ? `${FRAMEWORKS[row.framework]} ` : ""}${row.standard}` : ""}{row.visibility && row.visibility !== "everyone" ? ` · ${VISIBILITY[row.visibility]}` : ""}</p>
                {row.reviewNote && <p className="text-amber-700">Note: {row.reviewNote}</p>}
                {row.linkProblems?.map((problem) => <p key={problem} className="text-red-600">{problem}</p>)}
              </div>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${row.status === "published" ? "bg-green-100 text-green-800" : row.status === "pending" ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600"}`}>{STATUS[row.status]}</span>
              <button className="font-semibold text-[#871dad]" aria-label={`Edit ${row.title}`} onClick={async () => { try { setEditing(await libraryApi.one(row._id)); } catch (error) { setMessage({ error: true, text: errorText(error) }); } }}>Edit</button>
              {(isAdmin || row.status !== "published") && <button className="font-semibold text-red-600" aria-label={`Delete ${row.title}`} onClick={() => setAction({ ids: [row._id], kind: "delete" })}>Delete</button>}
            </li>
          ))}
        </ul>
        {meta && meta.total > 0 && <ListPagination page={meta.page} pageSize={limit} total={meta.total} onPageChange={(next) => { setPage(next); setSelected([]); }} onPageSizeChange={(size) => { setLimit(size); setPage(1); setSelected([]); }} />}
      </div>
      {editing && <ResourceForm resource={editing === "new" ? undefined : editing} languages={languages.data ?? []} isAdmin={isAdmin} onClose={() => setEditing(null)} onSaved={(saved) => { setEditing(null); void run(async () => saved); }} />}
      {standards && <StandardsDialog onClose={() => setStandards(false)} />}
      {importing && <ImportDialog onClose={() => setImporting(false)} onImported={() => queryClient.invalidateQueries({ queryKey: ["library"] })} />}
      {action && (
        <Dialog open onOpenChange={(open) => !open && setAction(null)}>
          <DialogContent className="sm:max-w-[420px]">
            <DialogHeader>
              <DialogTitle>{action.kind === "delete" ? `Delete ${action.ids.length} resource${action.ids.length === 1 ? "" : "s"}?` : "Do not approve"}</DialogTitle>
              <DialogDescription>{action.kind === "delete" ? "The resource and its files are removed permanently." : "The author sees this reason and can send a corrected version."}</DialogDescription>
            </DialogHeader>
            {action.kind === "reject" && <label className="text-sm font-medium">Reason<textarea className={`${field} mt-1`} rows={3} value={note} onChange={(event) => setNote(event.target.value)} /></label>}
            <div className="flex justify-end gap-3">
              <button className={outline} onClick={() => setAction(null)}>Cancel</button>
              <button className={danger} disabled={busy || (action.kind === "reject" && !note.trim())} onClick={async () => {
                const current = action; setAction(null);
                if (current.kind === "reject") await bulk(current.ids, "reject", note.trim());
                else if (isAdmin) await bulk(current.ids, "delete");
                else await run(async () => { await libraryApi.remove(current.ids[0]); return "Resource deleted."; });
              }}>{action.kind === "delete" ? "Delete" : "Send reason"}</button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
