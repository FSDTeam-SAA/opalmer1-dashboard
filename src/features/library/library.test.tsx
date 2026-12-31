import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import LibraryPage from "./LibraryPage";
import { questionsToText } from "./api";
import { api } from "@/lib/api";

let path = "/admin/library";
jest.mock("next/navigation", () => ({ usePathname: () => path }));
jest.mock("@/components/sheard/PageHeader", () => ({ __esModule: true, default: ({ title }: { title: string }) => <h1>{title}</h1> }));
jest.mock("@/lib/api", () => ({ api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));
const get = api.get as jest.Mock, post = api.post as jest.Mock;
const row = { _id: "r1", title: "Fractions video", description: "", grades: ["4"], subject: "math", topic: "Fractions", standard: "", type: "video", language: "en", audience: ["student"], links: [], files: [], provider: "", license: "", featured: false, status: "pending" };
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><LibraryPage /></QueryClientProvider>);
beforeEach(() => {
  jest.clearAllMocks();
  path = "/admin/library";
  get.mockImplementation(async (url: string) => url === "/message/languages"
    ? { data: { data: { languages: [{ code: "en", name: "English" }] } } }
    : { data: { data: [row], meta: { page: 1, limit: 25, total: 1, totalPages: 1, pending: 1, broken: 0 } } });
  post.mockResolvedValue({ data: { message: "1 resource updated" } });
});

it("lets the admin approve a submission", async () => {
  show();
  fireEvent.click(await screen.findByLabelText("Select Fractions video"));
  fireEvent.click(screen.getByText("Approve & publish"));
  await waitFor(() => expect(post).toHaveBeenCalledWith("/library/bulk", { ids: ["r1"], action: "publish", note: "" }));
  expect(await screen.findByText("1 resource updated")).toBeInTheDocument();
});

it("requires a reason before refusing a submission", async () => {
  show();
  fireEvent.click(await screen.findByLabelText("Select Fractions video"));
  fireEvent.click(screen.getByText("Do not approve"));
  expect(screen.getByRole("button", { name: "Send reason" })).toBeDisabled();
});

it("sends a school administrator's resource for approval without admin controls", async () => {
  path = "/administrator/library";
  post.mockResolvedValue({ data: { message: "Sent to the admin for approval" } });
  show();
  await screen.findByText("Fractions video");
  expect(screen.queryByText("Import CSV")).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("Add resource"));
  expect(screen.queryByLabelText("Feature at the top")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Plants" } });
  fireEvent.click(screen.getByLabelText("4"));
  fireEvent.change(screen.getByLabelText(/YouTube or website links/), { target: { value: "https://youtu.be/abcdefghijk" } });
  fireEvent.click(screen.getByLabelText(/We may share this/));
  fireEvent.click(screen.getByRole("button", { name: "Send for approval" }));
  await waitFor(() => expect(post).toHaveBeenCalledWith("/library", expect.any(FormData)));
  const body = post.mock.calls[0][1] as FormData;
  expect(JSON.parse(String(body.get("links")))).toEqual([{ url: "https://youtu.be/abcdefghijk", title: "" }]);
  expect(body.get("status")).toBeNull();
  expect(await screen.findByText("Sent to the admin for approval")).toBeInTheDocument();
});

it("writes questions back in the import format", () => {
  expect(questionsToText([{ question: "2+2?", options: ["3", "4"], answer: 1 }, { question: "Why?", options: [], sampleAnswer: "Because" }])).toBe("2+2? | 3 | 4 | B\nWhy? | Because");
});

it("adds a student exemplar with the standard's objective and the permission", async () => {
  get.mockImplementation(async (url: string) => url === "/library/standards"
    ? { data: { data: [{ framework: "ccss", subject: "ela", code: "W.6.1", topic: "Opinion", objective: "Write arguments", verified: true }] } }
    : url === "/message/languages" ? { data: { data: { languages: [] } } } : { data: { data: [row], meta: { page: 1, limit: 25, total: 1, totalPages: 1 } } });
  show();
  await screen.findByText("Fractions video");
  fireEvent.click(screen.getByText("Add resource"));
  const pick = (name: string | RegExp, value: string) => fireEvent.change(within(screen.getByRole("dialog")).getByLabelText(name), { target: { value } });
  pick("Title", "Argument"); pick("Type", "exemplar"); pick("Exemplar type", "student"); pick("Academic framework", "ngss");
  expect(screen.getByRole("dialog")).toHaveTextContent("Level of this work");
  expect(within(within(screen.getByRole("dialog")).getByLabelText("Subject")).getAllByRole("option")).toHaveLength(1);
  pick("Academic framework", "ccss"); pick("Subject", "ela"); pick("Academic standard", "w.6.1"); pick("Level of this work", "meets"); pick("The exemplar", "My claim");
  fireEvent.click(await screen.findByText(/Use the standard's wording/));
  fireEvent.click(screen.getByLabelText("6"));
  fireEvent.click(screen.getByLabelText(/We may share this/));
  fireEvent.click(screen.getByLabelText(/student and family gave permission/));
  fireEvent.click(screen.getByRole("button", { name: "Save resource" }));
  await waitFor(() => expect(post).toHaveBeenCalledWith("/library", expect.any(FormData)));
  const body = post.mock.calls[0][1] as FormData;
  expect(Object.fromEntries(["framework", "subject", "objective", "topic", "exemplarKind", "exemplarLevel", "studentWorkConfirmed", "visibility", "relatedTo"].map((key) => [key, body.get(key)]))).toEqual({
    framework: "ccss", subject: "ela", objective: "Write arguments", topic: "Opinion", exemplarKind: "student", exemplarLevel: "meets", studentWorkConfirmed: "true", visibility: "everyone", relatedTo: null,
  });
});

it("checks a standards file before saving it", async () => {
  get.mockImplementation(async (url: string) => url === "/library/standards/summary" ? { data: { data: { teks: 2 } } }
    : url === "/message/languages" ? { data: { data: { languages: [] } } } : { data: { data: [], meta: { page: 1, limit: 25, total: 0, totalPages: 1 } } });
  post.mockImplementation(async (_url: string, { commit }: { commit: boolean }) => ({ data: { data: { committed: commit, total: 2, ready: commit ? 0 : 1, created: 1, updated: 0, failed: 1, errors: [{ row: 3, title: "X", error: "Enter the learning objective" }] } } }));
  show();
  fireEvent.click(screen.getByText("Academic standards"));
  expect(await screen.findByText("TEKS: 2 standards")).toBeInTheDocument();
  const file = new File(["x"], "s.csv"); file.text = async () => "framework,code";
  fireEvent.change(screen.getByLabelText("Standards CSV file"), { target: { files: [file] } });
  expect(await screen.findByText("Enter the learning objective")).toBeInTheDocument();
  expect(post).toHaveBeenLastCalledWith("/library/standards/import", { csv: "framework,code", commit: false });
  fireEvent.click(screen.getByText("Save 1 standard"));
  expect(await screen.findByText(/1 added, 0 updated/)).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Remove TEKS list"));
  expect(api.delete).not.toHaveBeenCalled();
  (api.delete as jest.Mock).mockResolvedValue({ data: { message: "2 standards removed" } });
  fireEvent.click(screen.getByText("Remove all TEKS"));
  expect(await screen.findByText("2 standards removed")).toBeInTheDocument();
});

it("marks a support for EB and SPED and keeps it for staff", async () => {
  show();
  await screen.findByText("Fractions video");
  fireEvent.click(screen.getByText("Add resource"));
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Title"), { target: { value: "Stems" } });
  fireEvent.click(dialog.getByLabelText("3"));
  fireEvent.click(dialog.getByLabelText("EB Supports"));
  fireEvent.click(dialog.getByLabelText("SPED Supports"));
  fireEvent.click(dialog.getByLabelText("Sentence stems"));
  fireEvent.click(dialog.getByLabelText("IEP goals"));
  fireEvent.click(dialog.getByLabelText("Beginning"));
  fireEvent.click(dialog.getByLabelText("SPED Supports"));
  expect(dialog.queryByLabelText("IEP goals")).not.toBeInTheDocument();
  fireEvent.click(dialog.getByLabelText(/We may share this/));
  fireEvent.click(dialog.getByRole("button", { name: "Save resource" }));
  await waitFor(() => expect(post).toHaveBeenCalledWith("/library", expect.any(FormData)));
  const body = post.mock.calls[0][1] as FormData;
  expect(["supports", "supportItems", "languageLevels", "audience"].map((key) => JSON.parse(String(body.get(key))))).toEqual([["eb"], ["sentence_stems"], ["beginning"], ["teacher"]]);
});
