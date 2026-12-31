"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { field, outline, primary } from "@/features/platform/ConfirmDelete";
import { errorText } from "@/features/platform/api";
import {
  AUDIENCE, EXEMPLAR_KINDS, EXEMPLAR_LEVELS, FRAMEWORKS, GRADES, LANGUAGE_LEVELS, LIBRARY_FILE_ACCEPT, libraryApi, questionsToText, STATUS, subjectsFor, SUPPORT_ITEMS, SUPPORTS, TYPES, VISIBILITY,
  type Language, type LibraryResource,
} from "./api";

const label = "block text-sm font-medium";
const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

export default function ResourceForm({ resource, languages, isAdmin, onClose, onSaved }: {
  resource?: LibraryResource; languages: Language[]; isAdmin: boolean; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState({
    title: resource?.title ?? "", description: resource?.description ?? "", subject: resource?.subject ?? "math", type: resource?.type ?? "video",
    topic: resource?.topic ?? "", standard: resource?.standard ?? "", language: resource?.language ?? "en", provider: resource?.provider ?? "",
    license: resource?.license ?? "", body: resource?.body ?? "", exemplar: resource?.exemplar ?? "",
    questions: questionsToText(resource?.questions), links: (resource?.links ?? []).map((link) => link.url).join("\n"),
    status: resource?.status ?? "published", framework: resource?.framework ?? "", objective: resource?.objective ?? "",
    exemplarKind: resource?.exemplarKind || "teacher", exemplarLevel: resource?.exemplarLevel ?? "", visibility: resource?.visibility ?? "everyone",
    relatedTo: resource?.relatedTo ?? "",
  });
  const isExemplar = form.type === "exemplar", isStudentWork = isExemplar && form.exemplarKind === "student";
  const code = form.standard.trim();
  const standards = useQuery({
    queryKey: ["library-standards", form.framework, form.subject, code], enabled: Boolean(form.framework && code), staleTime: 60_000,
    queryFn: () => libraryApi.standards({ framework: form.framework, subject: form.subject, q: code }),
  });
  const official = standards.data?.find((item) => item.verified && item.code.toLowerCase() === code.toLowerCase());
  const exemplars = useQuery({ queryKey: ["library-exemplars", form.framework, form.subject], enabled: !isExemplar, queryFn: () => libraryApi.exemplars(form.framework, form.subject) });
  const [studentWork, setStudentWork] = useState(resource?.exemplarKind === "student");
  const [grades, setGrades] = useState<string[]>(resource?.grades ?? []);
  const [audience, setAudience] = useState<string[]>(resource?.audience ?? AUDIENCE);
  const [supports, setSupports] = useState<string[]>(resource?.supports ?? []);
  const [supportItems, setSupportItems] = useState<string[]>(resource?.supportItems ?? []);
  const [levels, setLevels] = useState<string[]>(resource?.languageLevels ?? []);
  const chooseSupport = (section: string) => {
    const next = toggle(supports, section);
    // Supports are written for staff, so that is where a new one starts.
    if (!resource && !supports.length) setAudience(["teacher"]);
    if (!resource && !next.length) setAudience(AUDIENCE);
    setSupports(next);
    setSupportItems(supportItems.filter((item) => next.some((key) => item in SUPPORT_ITEMS[key as keyof typeof SUPPORTS])));
    if (!next.includes("eb")) setLevels([]);
  };
  const checks = (legend: string, options: Record<string, string>, chosen: string[], change: (key: string) => void) => (
    <fieldset className="sm:col-span-2"><legend className="text-sm font-medium">{legend}</legend><div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">{Object.entries(options).map(([key, name]) => <label key={key} className="flex items-center gap-2"><input type="checkbox" checked={chosen.includes(key)} onChange={() => change(key)} />{name}</label>)}</div></fieldset>
  );
  const [featured, setFeatured] = useState(resource?.featured ?? false);
  const [removeFiles, setRemoveFiles] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [rights, setRights] = useState(Boolean(resource));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: event.target.value });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!grades.length) return setError("Choose at least one grade.");
    if (!audience.length) return setError("Choose who can see this resource.");
    const { links, status, questions, exemplarKind, exemplarLevel, relatedTo, ...text } = form;
    const body = new FormData();
    Object.entries(text).forEach(([key, value]) => body.append(key, value));
    // Unchanged questions are not sent: this form has no room for the explanation of a choice question.
    if (!resource || questions !== questionsToText(resource.questions)) body.append("questions", questions);
    if (isExemplar) body.append("exemplarKind", exemplarKind);
    else body.append("relatedTo", relatedTo);
    if (isStudentWork) { body.append("exemplarLevel", exemplarLevel); body.append("studentWorkConfirmed", String(studentWork)); }
    const titles = new Map((resource?.links ?? []).map((link) => [link.url, link.title ?? ""]));
    body.append("links", JSON.stringify(links.split(/\s+/).filter(Boolean).map((url) => ({ url, title: titles.get(url) ?? "" }))));
    body.append("grades", JSON.stringify(grades));
    body.append("audience", JSON.stringify(audience));
    body.append("supports", JSON.stringify(supports));
    body.append("supportItems", JSON.stringify(supportItems));
    body.append("languageLevels", JSON.stringify(levels));
    body.append("rightsConfirmed", String(rights));
    if (isAdmin) { body.append("status", status); body.append("featured", String(featured)); }
    if (removeFiles.length) body.append("removeFiles", JSON.stringify(removeFiles));
    files.forEach((file) => body.append("files", file));
    setBusy(true);
    try { onSaved(await libraryApi.save(resource?._id, body)); }
    catch (reason) { setError(errorText(reason)); setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>{resource ? "Edit resource" : "Add resource"}</DialogTitle>
          <DialogDescription>{isAdmin ? "Published resources appear in the app straight away." : "The platform admin reviews it before it appears in the app."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <label className={`${label} sm:col-span-2`}>Title<input className={`${field} mt-1`} value={form.title} onChange={set("title")} maxLength={200} required /></label>
          <label className={label}>Academic framework<select className={`${field} mt-1`} value={form.framework} onChange={(event) => {
            const framework = event.target.value as typeof form.framework, subjects = subjectsFor(framework).map(([key]) => key);
            setForm({ ...form, framework, subject: (subjects.includes(form.subject) ? form.subject : subjects[0]) as typeof form.subject });
          }}><option value="">None</option>{Object.entries(FRAMEWORKS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
          <label className={label}>Subject<select className={`${field} mt-1`} value={form.subject} onChange={set("subject")}>{subjectsFor(form.framework).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
          <label className={label}>Type<select className={`${field} mt-1`} value={form.type} onChange={set("type")}>{Object.entries(TYPES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
          {isExemplar && <label className={label}>Exemplar type<select className={`${field} mt-1`} value={form.exemplarKind} onChange={set("exemplarKind")}>{Object.entries(EXEMPLAR_KINDS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>}
          {isStudentWork && <label className={label}>Level of this work<select className={`${field} mt-1`} value={form.exemplarLevel} onChange={set("exemplarLevel")}><option value="">Not given</option>{Object.entries(EXEMPLAR_LEVELS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>}
          {!isExemplar && <label className={label}>Goes with this exemplar<select className={`${field} mt-1`} value={form.relatedTo} onChange={set("relatedTo")}><option value="">None</option>{form.relatedTo && !exemplars.data?.some((item) => item._id === form.relatedTo) && <option value={form.relatedTo}>Current exemplar</option>}{exemplars.data?.map((item) => <option key={item._id} value={item._id}>{item.title}</option>)}</select></label>}
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">Grades</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {GRADES.map((grade) => <label key={grade} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${grades.includes(grade) ? "border-[#871dad] bg-purple-50 text-[#871dad]" : "border-gray-300"}`}><input type="checkbox" className="sr-only" checked={grades.includes(grade)} onChange={() => setGrades(toggle(grades, grade))} />{grade === "PK" ? "Pre-K" : grade}</label>)}
            </div>
          </fieldset>
          <label className={label}>Topic<input className={`${field} mt-1`} value={form.topic} onChange={set("topic")} maxLength={120} /></label>
          <label className={label}>Academic standard<input className={`${field} mt-1`} value={form.standard} onChange={set("standard")} maxLength={120} placeholder="6.4(B)" list="library-standards" /></label>
          <datalist id="library-standards">{[...new Set(standards.data?.map((item) => item.code))].filter(Boolean).map((item) => <option key={item} value={item} />)}</datalist>
          <div className="sm:col-span-2">
            <label className={label}>Learning Objective<textarea className={`${field} mt-1`} rows={2} value={form.objective} onChange={set("objective")} maxLength={1000} placeholder="Students will be able to…" /></label>
            {official && official.objective !== form.objective && <button type="button" className="mt-1 text-left text-sm text-[#871dad] underline" onClick={() => setForm({ ...form, objective: official.objective, topic: form.topic || official.topic })}>Use the standard&apos;s wording: {official.objective}</button>}
          </div>
          <label className={label}>Language<select className={`${field} mt-1`} value={form.language} onChange={set("language")}>{languages.length ? languages.map((item) => <option key={item.code} value={item.code}>{item.name}</option>) : <option value={form.language}>{form.language}</option>}</select></label>
          <fieldset><legend className="text-sm font-medium">Who can see it</legend><div className="mt-2 flex flex-wrap gap-4 text-sm">{AUDIENCE.map((item) => <label key={item} className="flex items-center gap-2 capitalize"><input type="checkbox" checked={audience.includes(item)} onChange={() => setAudience(toggle(audience, item))} />{item}s</label>)}</div></fieldset>
          {checks("Student Support & Differentiation", SUPPORTS, supports, chooseSupport)}
          {(Object.keys(SUPPORTS) as (keyof typeof SUPPORTS)[]).filter((key) => supports.includes(key)).map((key) => <div key={key} className="sm:col-span-2">{checks(SUPPORTS[key], SUPPORT_ITEMS[key], supportItems, (item) => setSupportItems(toggle(supportItems, item)))}</div>)}
          {supports.includes("eb") && checks("English language proficiency (none means every level)", LANGUAGE_LEVELS, levels, (item) => setLevels(toggle(levels, item)))}
          {supports.length > 0 && <p className="text-xs text-gray-500 sm:col-span-2">Never include a student&apos;s name, plan (IEP) or records.</p>}
          <label className={`${label} sm:col-span-2`}>Description<textarea className={`${field} mt-1`} rows={2} value={form.description} onChange={set("description")} maxLength={2000} /></label>
          <label className={`${label} sm:col-span-2`}>YouTube or website links, one per line<textarea className={`${field} mt-1`} rows={2} value={form.links} onChange={set("links")} placeholder="https://www.youtube.com/watch?v=…" /></label>
          <div className="sm:col-span-2">
            <label className={label}>Files (PDF, photo, Word or PowerPoint)<input type="file" multiple accept={LIBRARY_FILE_ACCEPT} className="mt-1 block w-full text-sm" onChange={(event) => setFiles([...(event.target.files ?? [])])} /></label>
            {resource?.files.map((file) => { const id = file.public_id || file.url; return <label key={id} className="mt-1 flex items-center gap-2 text-sm"><input type="checkbox" checked={removeFiles.includes(id)} onChange={() => setRemoveFiles(toggle(removeFiles, id))} />Remove {file.filename || "file"}</label>; })}
          </div>
          <label className={`${label} sm:col-span-2`}>Reading passage or instructions<textarea className={`${field} mt-1`} rows={5} value={form.body} onChange={set("body")} maxLength={30000} /></label>
          <label className={`${label} sm:col-span-2`}>Practice questions, one per line
            <textarea className={`${field} mt-1 font-mono`} rows={4} value={form.questions} onChange={set("questions")} placeholder={"What is 2 + 2? | 3 | 4 | 5 | B\nWhy did the fox hide? | It heard the dog coming."} />
            <span className="mt-1 block text-xs font-normal text-gray-500">Choices: question | choice | choice | letter of the right choice. Written answer: question | sample answer.</span>
          </label>
          <label className={`${label} sm:col-span-2`}>{isExemplar ? "The exemplar" : "Model answer (shown only when someone taps “Show exemplar”)"}<textarea className={`${field} mt-1`} rows={3} value={form.exemplar} onChange={set("exemplar")} maxLength={10000} /></label>
          <label className={label}>Provider or author<input className={`${field} mt-1`} value={form.provider} onChange={set("provider")} maxLength={200} /></label>
          <label className={label}>License or permission<input className={`${field} mt-1`} value={form.license} onChange={set("license")} maxLength={200} placeholder="Original, CC BY, public website…" /></label>
          <label className={label}>Share with<select className={`${field} mt-1`} value={form.visibility} onChange={set("visibility")}>{Object.entries(VISIBILITY).filter(([key]) => key === form.visibility || !isAdmin || key !== "private").map(([key, name]) => <option key={key} value={key} disabled={isAdmin && key === "school" && !resource}>{name}</option>)}</select></label>
          {isAdmin && <label className={label}>Status<select className={`${field} mt-1`} value={form.status} onChange={set("status")}>{Object.entries(STATUS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>}
          {isAdmin && <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.target.checked)} />Feature at the top</label>}
          <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={rights} onChange={(event) => setRights(event.target.checked)} required />We may share this, it suits the chosen grades, and it contains no student names, photos or other private information.</label>
          {isStudentWork && <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={studentWork} onChange={(event) => setStudentWork(event.target.checked)} required />The student and family gave permission, and names, faces and other details are removed.</label>}
          {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
          <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className={outline} onClick={onClose} disabled={busy}>Cancel</button><button className={primary} disabled={busy}>{busy ? "Saving…" : isAdmin ? "Save resource" : form.visibility === "private" ? "Save" : "Send for approval"}</button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
