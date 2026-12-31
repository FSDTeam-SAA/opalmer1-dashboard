"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorText, totalOf, type PurgeCount } from "./api";

export const field =
  "w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#871dad] focus:outline-none";
export const primary =
  "rounded-xl bg-[#871dad] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6e17a0] disabled:opacity-50";
export const outline =
  "rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50";
export const danger =
  "rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50";

/** Shows exactly what will be removed, then asks for a typed word (and password). */
export default function ConfirmDelete({
  title,
  word,
  previewKey,
  preview,
  withPassword = false,
  onConfirm,
  onClose,
}: {
  title: string;
  word: "DELETE" | "RESET";
  previewKey: unknown[];
  preview: () => Promise<PurgeCount[]>;
  withPassword?: boolean;
  onConfirm: (word: string, password: string) => Promise<void>;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const counts = useQuery({ queryKey: ["purge-preview", ...previewKey], queryFn: preview, gcTime: 0, retry: false });
  const ready = counts.isSuccess && typed === word && (!withPassword || password.length > 0) && !busy;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError("");
    try {
      await onConfirm(typed, password);
    } catch (reason) {
      setError(errorText(reason));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>This is permanent and cannot be undone.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {counts.isPending && <p role="status" className="text-sm text-gray-500">Counting records…</p>}
          {counts.isError && <p role="alert" className="text-sm text-red-600">{errorText(counts.error)}</p>}
          {counts.data && (
            <div className="rounded-xl bg-red-50 p-3 text-sm text-red-900">
              <p className="font-semibold">
                {totalOf(counts.data) ? `${totalOf(counts.data)} records will be deleted:` : "Nothing matches. No records will be deleted."}
              </p>
              <ul className="mt-1 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                {counts.data.map((row) => (
                  <li key={row.key}>{row.label}: {row.count}</li>
                ))}
              </ul>
            </div>
          )}
          <label className="block text-sm font-medium">
            Type {word} to confirm
            <input className={`${field} mt-1`} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" />
          </label>
          {withPassword && (
            <label className="block text-sm font-medium">
              Your password
              <input className={`${field} mt-1`} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
            </label>
          )}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" className={outline} onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className={danger} disabled={!ready}>{busy ? "Deleting…" : "Delete permanently"}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
