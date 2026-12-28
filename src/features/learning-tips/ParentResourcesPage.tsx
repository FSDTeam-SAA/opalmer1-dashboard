"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import PageHeader from "@/components/sheard/PageHeader";
import { fetchSchools } from "@/features/AdminPart/School/api/school.api";
import {
  formatUsDate,
  HomeworkHelpPost,
  isYoutube,
  LearningTip,
  MAX_RESOURCE_FILES,
  normalizeLink,
  RESOURCE_FILE_ACCEPT,
  RESOURCE_FILE_EXTENSIONS,
  ResourceFile,
  ResourceFormValues,
  ResourceLink,
  resourceError,
  resourcesApi,
  todayInput,
} from "./api";

const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#871dad] px-5 py-3 text-sm font-semibold text-white hover:bg-[#751a99] disabled:cursor-not-allowed disabled:opacity-50";
const input =
  "w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#871dad] focus:outline-none";

type Section = "tips" | "help";
type Editing =
  | { section: Section; item?: LearningTip | HomeworkHelpPost }
  | null;

const fileName = (file: ResourceFile) =>
  file.filename || decodeURIComponent(file.url.split("/").pop() ?? "File");

/** Learning Tips and Homework Help shown on the Parent page of the app. */
export default function ParentResourcesPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const client = useQueryClient();
  const [section, setSection] = useState<Section>("tips");
  const [editing, setEditing] = useState<Editing>(null);
  const [chosenSchool, setSchoolId] = useState<string>("");

  const mySchool = useQuery({
    queryKey: ["parent-resources-my-school"],
    queryFn: resourcesApi.mySchoolId,
    enabled: !isAdmin && Boolean(session),
  });
  const schools = useQuery({
    queryKey: ["parent-resources-schools"],
    queryFn: fetchSchools,
    enabled: isAdmin,
  });
  // Administrators work in their own school; the platform admin picks one.
  const schoolId = isAdmin ? chosenSchool : (mySchool.data ?? "");

  const tips = useQuery({
    queryKey: ["parent-resources-tips", schoolId],
    queryFn: () => resourcesApi.learningTips(schoolId),
    enabled: Boolean(schoolId) && section === "tips",
  });
  const help = useQuery({
    queryKey: ["parent-resources-help", schoolId],
    queryFn: () => resourcesApi.homeworkHelp(isAdmin ? schoolId : undefined),
    enabled: Boolean(schoolId) && section === "help",
  });

  const refresh = () => {
    client.invalidateQueries({ queryKey: ["parent-resources-tips"] });
    client.invalidateQueries({ queryKey: ["parent-resources-help"] });
  };
  const remove = useMutation({
    mutationFn: ({ kind, id }: { kind: Section; id: string }) =>
      kind === "tips"
        ? resourcesApi.deleteLearningTip(id)
        : resourcesApi.deleteHomeworkHelp(id),
    onSuccess: () => {
      toast.success("Deleted");
      refresh();
    },
    onError: (error) => toast.error(resourceError(error)),
  });

  const rows =
    section === "tips"
      ? (tips.data ?? []).map((tip) => ({
          id: tip._id,
          title: tip.title,
          date: tip.tipDate ?? tip.created_at,
          text: tip.description ?? "",
          links: tip.links ?? [],
          files: tip.files ?? [],
          place: "",
          canEdit: true,
          item: tip as LearningTip | HomeworkHelpPost,
        }))
      : (help.data ?? []).map((post) => ({
          id: post._id,
          title: post.title,
          date: post.date ?? post.createdAt,
          text: post.description ?? "",
          links: post.links ?? [],
          files: post.files ?? [],
          place: post.schoolWide
            ? "Whole school"
            : [post.classId?.name, post.homework?.title].filter(Boolean).join(" · "),
          canEdit: post.canEdit !== false,
          item: post as LearningTip | HomeworkHelpPost,
        }));
  const query = section === "tips" ? tips : help;

  return (
    <div className="space-y-5 pt-5">
      <PageHeader title="Learning Tips & Homework Help" />
      <section className="space-y-5 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="tablist" className="flex gap-2">
            {(
              [
                ["tips", "Learning Tips"],
                ["help", "Homework Help"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={section === key}
                onClick={() => setSection(key)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                  section === key
                    ? "bg-[#871dad] text-white"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            className={primary}
            disabled={!schoolId}
            onClick={() => setEditing({ section })}
            aria-label={
              section === "tips" ? "Add Learning Tip" : "Add Homework Help"
            }
          >
            <span aria-hidden className="text-lg leading-none">
              +
            </span>
            {section === "tips" ? "Add Learning Tip" : "Add Homework Help"}
          </button>
        </div>
        <p className="text-sm text-gray-500">
          Families see these on the Parent page of the app. Teachers can also
          add them from the app.
        </p>
        {isAdmin && (
          <label className="block max-w-md space-y-1 text-sm font-medium">
            <span>School</span>
            <select
              className={input}
              value={schoolId}
              onChange={(event) => setSchoolId(event.target.value)}
            >
              <option value="">Choose a school</option>
              {(schools.data ?? []).map((school) => (
                <option key={school._id} value={school._id}>
                  {school.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!isAdmin && mySchool.isError && (
          <p role="alert">{resourceError(mySchool.error)}</p>
        )}
        {schoolId && query.isPending && <p role="status">Loading…</p>}
        {query.isError && (
          <p role="alert">
            {resourceError(query.error)}{" "}
            <button className="underline" onClick={() => query.refetch()}>
              Retry
            </button>
          </p>
        )}
        {schoolId && query.isSuccess && rows.length === 0 && (
          <p className="text-sm text-gray-500">
            Nothing yet. Use the + button to add the first one.
          </p>
        )}
        {rows.map((row) => (
          <article
            key={row.id}
            className="space-y-3 rounded-xl border border-gray-100 p-5"
          >
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <h3 className="font-semibold">{row.title}</h3>
                <p className="text-xs text-gray-500">
                  {[formatUsDate(row.date), row.place].filter(Boolean).join(" · ")}
                </p>
              </div>
              {row.canEdit && (
                <div className="flex gap-3 text-sm font-semibold">
                  <button
                    className="text-[#871dad]"
                    onClick={() => setEditing({ section, item: row.item })}
                  >
                    Edit
                  </button>
                  <button
                    className="text-red-600"
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm("Delete this for families?"))
                        remove.mutate({ kind: section, id: row.id });
                    }}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
            {row.text && (
              <p className="whitespace-pre-wrap text-sm leading-6 text-gray-700">
                {row.text}
              </p>
            )}
            <LinksAndFiles links={row.links} files={row.files} />
          </article>
        ))}
      </section>
      {editing && (
        <ResourceForm
          section={editing.section}
          item={editing.item}
          schoolId={schoolId}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}

function LinksAndFiles({
  links,
  files,
}: {
  links: ResourceLink[];
  files: ResourceFile[];
}) {
  if (!links.length && !files.length) return null;
  return (
    <ul className="space-y-1 text-sm">
      {links.map((link) => (
        <li key={link.url}>
          <a
            className="text-[#871dad] underline"
            href={link.url}
            target="_blank"
            rel="noreferrer"
          >
            {isYoutube(link.url) ? "▶ " : ""}
            {link.title || link.url}
          </a>
        </li>
      ))}
      {files.map((file) => (
        <li key={file.url}>
          <a
            className="text-[#871dad] underline"
            href={file.downloadUrl || file.url}
            target="_blank"
            rel="noreferrer"
          >
            📎 {fileName(file)}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function ResourceForm({
  section,
  item,
  schoolId,
  onClose,
  onSaved,
}: {
  section: Section;
  item?: LearningTip | HomeworkHelpPost;
  schoolId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const initialDate = (() => {
    const raw =
      (item as LearningTip | undefined)?.tipDate ??
      (item as HomeworkHelpPost | undefined)?.date;
    if (!raw) return todayInput();
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return todayInput();
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  })();
  const [date, setDate] = useState(initialDate);
  const [title, setTitle] = useState(item?.title ?? "");
  const [text, setText] = useState(item?.description ?? "");
  const [links, setLinks] = useState<{ url: string; title: string }[]>(
    (item?.links ?? []).map((link) => ({ url: link.url, title: link.title ?? "" })),
  );
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [removeFiles, setRemoveFiles] = useState<string[]>([]);
  const [error, setError] = useState("");
  const existing = (item?.files ?? []).filter(
    (file) => !removeFiles.includes(file.public_id || file.url),
  );

  const save = useMutation({
    mutationFn: (
      values: ResourceFormValues,
    ): Promise<LearningTip | HomeworkHelpPost> => {
      if (section === "tips")
        return item
          ? resourcesApi.updateLearningTip(item._id, values)
          : resourcesApi.createLearningTip(values);
      return item
        ? resourcesApi.updateHomeworkHelp(item._id, values)
        : resourcesApi.createHomeworkHelp(values);
    },
    onSuccess: () => {
      toast.success("Saved and shared with families");
      onSaved();
    },
    onError: (err) => setError(resourceError(err)),
  });

  const addLink = () => {
    if (!linkUrl.trim()) return true;
    const url = normalizeLink(linkUrl);
    if (!url) {
      setError("Enter a web link such as https://www.youtube.com/…");
      return false;
    }
    setLinks((current) => [...current, { url, title: linkTitle.trim() }]);
    setLinkUrl("");
    setLinkTitle("");
    setError("");
    return true;
  };

  const chooseFiles = (list: FileList | null) => {
    const chosen = Array.from(list ?? []);
    const valid = chosen.filter((file) =>
      RESOURCE_FILE_EXTENSIONS.includes(
        file.name.split(".").pop()?.toLowerCase() ?? "",
      ),
    );
    if (valid.length < chosen.length)
      setError("Only PDF, JPG, PNG, HEIC and Word (DOC, DOCX) files can be attached.");
    const room = MAX_RESOURCE_FILES - existing.length - files.length;
    setFiles((current) => [...current, ...valid.slice(0, Math.max(0, room))]);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    const pendingLink = linkUrl.trim() ? normalizeLink(linkUrl) : null;
    if (linkUrl.trim() && !pendingLink) {
      setError("Enter a web link such as https://www.youtube.com/…");
      return;
    }
    const allLinks = pendingLink
      ? [...links, { url: pendingLink, title: linkTitle.trim() }]
      : links;
    if (!title.trim()) {
      setError("Enter a title.");
      return;
    }
    if (
      section === "help" &&
      !text.trim() &&
      !allLinks.length &&
      !files.length &&
      !existing.length
    ) {
      setError("Add written instructions, a video/link or a file.");
      return;
    }
    save.mutate({
      date,
      title,
      text,
      links: allLinks,
      files,
      removeFiles,
      schoolId,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={section === "tips" ? "Learning Tip" : "Homework Help"}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
    >
      <form
        onSubmit={submit}
        className="w-full max-w-2xl space-y-4 rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 className="text-xl font-semibold">
          {item ? "Edit" : "Add"}{" "}
          {section === "tips" ? "Learning Tip" : "Homework Help"}
        </h2>
        <label className="block space-y-1 text-sm font-medium">
          <span>Date</span>
          <input
            type="date"
            className={input}
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </label>
        <label className="block space-y-1 text-sm font-medium">
          <span>Title</span>
          <input
            className={input}
            value={title}
            maxLength={200}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="block space-y-1 text-sm font-medium">
          <span>Text or written instructions</span>
          <textarea
            className={input}
            rows={5}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            Videos (YouTube) and links
          </legend>
          <div className="flex flex-wrap gap-2">
            <input
              className={`${input} flex-1`}
              placeholder="Paste a YouTube or website link"
              aria-label="Link URL"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
            />
            <input
              className={`${input} w-48`}
              placeholder="Link name (optional)"
              aria-label="Link name"
              value={linkTitle}
              onChange={(event) => setLinkTitle(event.target.value)}
            />
            <button
              type="button"
              className="rounded-xl border border-[#871dad] px-4 text-sm font-semibold text-[#871dad]"
              onClick={addLink}
            >
              Add link
            </button>
          </div>
          <ul className="space-y-1 text-sm">
            {links.map((link, index) => (
              <li key={`${link.url}-${index}`} className="flex gap-2">
                <span className="flex-1 truncate">
                  {isYoutube(link.url) ? "▶ YouTube: " : "🔗 "}
                  {link.title || link.url}
                </span>
                <button
                  type="button"
                  className="text-red-600"
                  aria-label={`Remove ${link.title || link.url}`}
                  onClick={() =>
                    setLinks((current) => current.filter((_, i) => i !== index))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            Files: PDF, photos/screenshots (JPG, PNG, HEIC) and Word (DOC,
            DOCX), up to {MAX_RESOURCE_FILES}
          </legend>
          <input
            type="file"
            multiple
            aria-label="Attach files"
            accept={RESOURCE_FILE_ACCEPT}
            onChange={(event) => {
              chooseFiles(event.target.files);
              event.target.value = "";
            }}
          />
          <ul className="space-y-1 text-sm">
            {existing.map((file) => (
              <li key={file.url} className="flex gap-2">
                <span className="flex-1 truncate">📎 {fileName(file)}</span>
                <button
                  type="button"
                  className="text-red-600"
                  onClick={() =>
                    setRemoveFiles((current) => [
                      ...current,
                      file.public_id || file.url,
                    ])
                  }
                >
                  Remove
                </button>
              </li>
            ))}
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`} className="flex gap-2">
                <span className="flex-1 truncate">📎 {file.name} (new)</span>
                <button
                  type="button"
                  className="text-red-600"
                  onClick={() =>
                    setFiles((current) => current.filter((_, i) => i !== index))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            className="rounded-xl px-4 py-2 text-sm font-semibold"
            onClick={onClose}
          >
            Cancel
          </button>
          <button className={primary} disabled={save.isPending} type="submit">
            {save.isPending ? "Saving…" : "Save and share"}
          </button>
        </div>
      </form>
    </div>
  );
}
