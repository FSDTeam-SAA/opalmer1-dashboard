"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { outline, primary } from "@/features/platform/ConfirmDelete";
import { errorText } from "@/features/platform/api";
import { downloadCsv, libraryApi, type ImportResult } from "./api";

export default function ImportDialog({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [publish, setPublish] = useState(false);
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await work(); } catch (reason) { setError(errorText(reason)); } finally { setBusy(false); }
  };
  const downloadTemplate = () => run(async () => {
    downloadCsv(await libraryApi.template(), "library-template.csv");
  });
  const choose = (file?: File) => run(async () => {
    setResult(null); setCsv("");
    if (!file) return;
    const text = await file.text();
    setResult(await libraryApi.importCsv(text, { commit: false, publish: false, rightsConfirmed: false }));
    setCsv(text);
  });
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader><DialogTitle>Import resources from CSV</DialogTitle><DialogDescription>The file is checked first. Nothing is saved until you press Import.</DialogDescription></DialogHeader>
        <button className={`${outline} justify-self-start`} onClick={downloadTemplate} disabled={busy}>Download template</button>
        <label className="text-sm font-medium">CSV file<input type="file" accept=".csv,text/csv" className="mt-1 block w-full text-sm" onChange={(event) => choose(event.target.files?.[0])} /></label>
        {busy && <p role="status" className="text-sm text-gray-500">Working…</p>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {result && (
          <>
            <p role="status" className="text-sm font-semibold">{result.committed ? `${result.created} imported` : `${result.ready} ready`} · {result.failed} with problems</p>
            <ul className="max-h-60 divide-y overflow-y-auto rounded-xl border text-sm">
              {result.rows.map((row) => <li key={row.row} className="p-2">Line {row.row}: {row.title || "(no title)"} {row.status === "error" ? <span className="text-red-600">{row.error}</span> : <span className="text-green-700">{row.status === "created" ? "Imported" : "Ready"}</span>}</li>)}
            </ul>
            {!result.committed && result.ready > 0 && (
              <>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={publish} onChange={(event) => setPublish(event.target.checked)} />Publish straight away (otherwise saved as drafts)</label>
                <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={rights} onChange={(event) => setRights(event.target.checked)} />We may share these resources and they contain no private student information.</label>
                <button className={primary} disabled={!rights || busy} onClick={() => run(async () => { setResult(await libraryApi.importCsv(csv, { commit: true, publish, rightsConfirmed: rights })); onImported(); })}>Import {result.ready} resource{result.ready === 1 ? "" : "s"}</button>
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
