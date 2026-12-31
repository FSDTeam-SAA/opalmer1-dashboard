"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { danger, outline, primary } from "@/features/platform/ConfirmDelete";
import { errorText } from "@/features/platform/api";
import { downloadCsv, FRAMEWORKS, libraryApi, type StandardsResult } from "./api";

/** The verified standards list behind "Academic standard" and "Learning Objective" in the app. */
export default function StandardsDialog({ onClose }: { onClose: () => void }) {
  const counts = useQuery({ queryKey: ["library-standard-counts"], queryFn: libraryApi.standardCounts });
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<StandardsResult | null>(null);
  const [removing, setRemoving] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError(""); setMessage("");
    try { await work(); } catch (reason) { setError(errorText(reason)); } finally { setBusy(false); }
  };
  const choose = (file?: File) => run(async () => {
    setResult(null); setCsv("");
    if (!file) return;
    const text = await file.text();
    setResult(await libraryApi.importStandards(text, false));
    setCsv(text);
  });
  const name = (framework: string) => FRAMEWORKS[framework as keyof typeof FRAMEWORKS] ?? framework;
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader><DialogTitle>Academic standards</DialogTitle><DialogDescription>Upload the official lists. Choosing a standard in the app then fills in its learning objective. A code that is already here is updated.</DialogDescription></DialogHeader>
        <ul className="divide-y rounded-xl border text-sm">
          {Object.keys(FRAMEWORKS).map((framework) => (
            <li key={framework} className="flex items-center justify-between gap-3 p-2">
              <span>{name(framework)}: {counts.isError ? "could not load" : counts.data ? `${counts.data[framework] ?? 0} standards` : "…"}</span>
              {Boolean(counts.data?.[framework]) && (removing === framework
                ? <span className="flex gap-2"><button className={outline} disabled={busy} onClick={() => setRemoving("")}>Keep</button><button className={danger} disabled={busy} onClick={() => run(async () => { setMessage(await libraryApi.removeStandards(framework)); setRemoving(""); await counts.refetch(); })}>Remove all {name(framework)}</button></span>
                : <button className="font-semibold text-red-600" aria-label={`Remove ${name(framework)} list`} onClick={() => setRemoving(framework)}>Remove list</button>)}
            </li>
          ))}
        </ul>
        <button className={`${outline} justify-self-start`} disabled={busy} onClick={() => run(async () => downloadCsv(await libraryApi.standardsTemplate(), "standards-template.csv"))}>Download template</button>
        <label className="text-sm font-medium">Standards CSV file<input type="file" accept=".csv,text/csv" className="mt-1 block w-full text-sm" onChange={(event) => choose(event.target.files?.[0])} /></label>
        {busy && <p role="status" className="text-sm text-gray-500">Working…</p>}
        {message && <p role="status" className="text-sm text-green-700">{message}</p>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {result && (
          <>
            <p role="status" className="text-sm font-semibold">{result.committed ? `${result.created} added, ${result.updated} updated` : `${result.ready} ready`} · {result.failed} with problems</p>
            {result.errors.length > 0 && <ul className="max-h-60 divide-y overflow-y-auto rounded-xl border text-sm">{result.errors.map((row) => <li key={row.row} className="p-2">Line {row.row}: {row.title || "(no code)"} <span className="text-red-600">{row.error}</span></li>)}</ul>}
            {!result.committed && result.ready > 0 && <button className={primary} disabled={busy} onClick={() => run(async () => { setResult(await libraryApi.importStandards(csv, true)); await counts.refetch(); })}>Save {result.ready} standard{result.ready === 1 ? "" : "s"}</button>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
