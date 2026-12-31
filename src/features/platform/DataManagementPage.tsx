"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import PageHeader from "@/components/sheard/PageHeader";
import ListPagination from "@/components/shared/ListPagination";
import { fetchSchools } from "@/features/AdminPart/School/api/school.api";
import ConfirmDelete, { danger, field, outline } from "./ConfirmDelete";
import { errorText, platformApi, RESET_OPTIONS, totalOf } from "./api";

function StatusPanel() {
  const query = useQuery({ queryKey: ["platform-status"], queryFn: platformApi.status, staleTime: 60_000, retry: false });
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Service status</h2>
        <button className={outline} onClick={() => query.refetch()} disabled={query.isFetching}>{query.isFetching ? "Checking…" : "Check again"}</button>
      </div>
      {query.isError && <p role="alert" className="mt-3 text-sm text-red-600">{errorText(query.error)}</p>}
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {query.data?.map((row) => (
          <li key={row.key} className="flex gap-3 rounded-xl border p-3 text-sm">
            {row.ok ? <CheckCircle2 className="shrink-0 text-green-600" aria-label="Working" /> : <XCircle className="shrink-0 text-red-600" aria-label="Needs attention" />}
            <div>
              <p className="font-semibold">{row.label}</p>
              <p>{row.message}</p>
              <p className="text-gray-500">Used for: {row.affects}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AccountsPanel({ schools }: { schools: { _id: string; name: string }[] }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [filters, setFilters] = useState({ q: "", type: "", schoolId: "" });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => { setFilters((current) => (current.q === text.trim() ? current : { ...current, q: text.trim() })); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [text]);
  const query = useQuery({ queryKey: ["platform-users", filters, page, limit], queryFn: () => platformApi.users(filters, page, limit), placeholderData: keepPreviousData });
  const rows = query.data?.rows ?? [];
  const change = (next: Partial<typeof filters>) => { setFilters({ ...filters, ...next }); setPage(1); setSelected([]); };
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Delete accounts with all their records</h2>
      <p className="mt-1 text-sm text-gray-600">Admin and administrator accounts are not listed here and are never deleted.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <input className={field} aria-label="Search accounts" placeholder="Search name, ID or email" value={text} onChange={(event) => { setText(event.target.value); setSelected([]); }} />
        <select className={field} aria-label="Account type" value={filters.type} onChange={(event) => change({ type: event.target.value })}>
          <option value="">All account types</option><option value="teacher">Teachers</option><option value="parent">Parents</option><option value="student">Students</option>
        </select>
        <select className={field} aria-label="Account school" value={filters.schoolId} onChange={(event) => change({ schoolId: event.target.value })}>
          <option value="">All schools</option>{schools.map((school) => <option key={school._id} value={school._id}>{school.name}</option>)}
        </select>
      </div>
      {done && <p role="status" className="mt-3 text-sm text-green-700">{done}</p>}
      {query.isError && <p role="alert" className="mt-3 text-sm text-red-600">{errorText(query.error)}</p>}
      <ul className="mt-3 divide-y rounded-xl border">
        {rows.map((row) => (
          <li key={row._id}>
            <label className="flex cursor-pointer items-center gap-3 p-3 text-sm">
              <input type="checkbox" checked={selected.includes(row._id)} onChange={() => setSelected(selected.includes(row._id) ? selected.filter((id) => id !== row._id) : [...selected, row._id])} />
              <span className="min-w-0 break-words"><strong>{row.name}</strong> ({row.Id}) · {row.type}{row.school ? ` · ${row.school}` : ""}{row.email ? ` · ${row.email}` : ""}</span>
            </label>
          </li>
        ))}
        {query.data && !rows.length && <li className="p-3 text-sm text-gray-500">No accounts match.</li>}
      </ul>
      {query.data && query.data.meta.total > 0 && <ListPagination page={query.data.meta.page} pageSize={limit} total={query.data.meta.total} onPageChange={(next) => { setPage(next); setSelected([]); }} onPageSizeChange={(size) => { setLimit(size); setPage(1); setSelected([]); }} />}
      <button className={`${danger} mt-3`} disabled={!selected.length} onClick={() => setConfirming(true)}>Delete {selected.length || ""} selected</button>
      {confirming && (
        <ConfirmDelete
          title={`Delete ${selected.length} account${selected.length === 1 ? "" : "s"} and all their records?`}
          word="DELETE" previewKey={["users", selected]} preview={() => platformApi.previewUsers(selected)} onClose={() => setConfirming(false)}
          onConfirm={async (word) => {
            await platformApi.deleteUsers(selected, word);
            setDone(`${selected.length} account${selected.length === 1 ? "" : "s"} deleted.`);
            setSelected([]); setConfirming(false);
            await queryClient.invalidateQueries();
          }}
        />
      )}
    </section>
  );
}

function ResetPanel({ schools }: { schools: { _id: string; name: string }[] }) {
  const queryClient = useQueryClient();
  const [scopes, setScopes] = useState<string[]>([]);
  const [schoolId, setSchoolId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState("");
  const where = schools.find((school) => school._id === schoolId)?.name ?? "every school";
  return (
    <section className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Clear test data</h2>
      <p className="mt-1 text-sm text-gray-600">
        Choose what to clear. Schools, admin accounts, settings, Learning Tips and the Resource Library are always kept. You will see the exact counts before anything is deleted.
      </p>
      <label className="mt-3 block max-w-sm text-sm font-medium">Where
        <select className={`${field} mt-1`} value={schoolId} onChange={(event) => setSchoolId(event.target.value)}>
          <option value="">Every school</option>{schools.map((school) => <option key={school._id} value={school._id}>{school.name}</option>)}
        </select>
      </label>
      <fieldset className="mt-3 grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">What to clear</legend>
        {RESET_OPTIONS.map((option) => (
          <label key={option.key} className="flex cursor-pointer gap-3 rounded-xl border p-3 text-sm">
            <input type="checkbox" checked={scopes.includes(option.key)} onChange={() => setScopes(scopes.includes(option.key) ? scopes.filter((key) => key !== option.key) : [...scopes, option.key])} />
            <span><span className="font-semibold">{option.label}</span>{option.note && <span className="block text-gray-500">{option.note}</span>}</span>
          </label>
        ))}
      </fieldset>
      {done && <p role="status" className="mt-3 text-sm text-green-700">{done}</p>}
      <button className={`${danger} mt-4`} disabled={!scopes.length} onClick={() => { setDone(""); setConfirming(true); }}>Review and clear</button>
      {confirming && (
        <ConfirmDelete
          title={`Clear the selected data in ${where}?`} word="RESET" withPassword previewKey={["reset", scopes, schoolId]}
          preview={() => platformApi.previewReset(scopes, schoolId)} onClose={() => setConfirming(false)}
          onConfirm={async (word, password) => {
            const deleted = await platformApi.reset(scopes, schoolId, word, password);
            setDone(`${totalOf(deleted)} records deleted.`);
            setConfirming(false); setScopes([]);
            await queryClient.invalidateQueries();
          }}
        />
      )}
    </section>
  );
}

export default function DataManagementPage() {
  const schools = useQuery({ queryKey: ["school-options"], queryFn: fetchSchools });
  return (
    <div className="space-y-5">
      <PageHeader title="Data Management" />
      <StatusPanel />
      <ResetPanel schools={schools.data ?? []} />
      <AccountsPanel schools={schools.data ?? []} />
    </div>
  );
}
