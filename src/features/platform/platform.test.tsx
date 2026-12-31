import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ClassesPage from "./ClassesPage";
import DataManagementPage from "./DataManagementPage";
import { api } from "@/lib/api";

let path = "/admin/classes";
jest.mock("next/navigation", () => ({ usePathname: () => path }));
jest.mock("@/components/sheard/PageHeader", () => ({ __esModule: true, default: ({ title }: { title: string }) => <h1>{title}</h1> }));
jest.mock("@/lib/api", () => ({ api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));
const get = api.get as jest.Mock, post = api.post as jest.Mock;
const show = (page: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{page}</QueryClientProvider>);
const cls = { _id: "c1", grade: 4, subject: "Math", section: "A", schedule: "", studentCount: 2, teacher: { _id: "t1", name: "Ms Rivera", Id: "T1", email: "" }, school: { _id: "s1", name: "North" } };
const meta = { page: 1, limit: 25, total: 1, totalPages: 1 };
beforeEach(() => {
  jest.clearAllMocks();
  path = "/admin/classes";
  get.mockImplementation(async (url: string) => {
    if (url === "/class-admin") return { data: { data: [cls], meta } };
    if (url === "/school") return { data: { data: [{ _id: "s1", name: "North" }], meta: { totalPages: 1 } } };
    if (url === "/platform/status") return { data: { data: [{ key: "openai", label: "AI (OpenAI)", ok: false, message: "OpenAI rejected the key.", affects: "Homework AI" }] } };
    if (url === "/platform/users") return { data: { data: [{ _id: "u1", name: "Test Parent", Id: "P1", email: "", type: "parent", state: "active", school: "North" }], meta } };
    throw new Error(url);
  });
  post.mockImplementation(async () => ({ data: { data: [{ key: "homework", label: "Assignments and homework", count: 3 }] } }));
});

it("deletes chosen classes only after the preview and the typed word", async () => {
  show(<ClassesPage />);
  fireEvent.click(await screen.findByLabelText("Select Math · Grade 4 · Section A"));
  fireEvent.click(screen.getByText("Delete selected"));
  expect(await screen.findByText("Assignments and homework: 3")).toBeInTheDocument();
  const button = screen.getByRole("button", { name: "Delete permanently" });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), { target: { value: "delete" } });
  expect(button).toBeDisabled();
  expect(post).not.toHaveBeenCalledWith("/class-admin/delete", expect.anything());
  fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
  fireEvent.click(button);
  expect(await screen.findByText("1 class deleted.")).toBeInTheDocument();
  expect(post).toHaveBeenCalledWith("/class-admin/delete", { ids: ["c1"], confirm: "DELETE" });
});

it("hides the school filter from a school administrator", async () => {
  path = "/administrator/classes";
  show(<ClassesPage />);
  await screen.findByText("Ms Rivera (T1)");
  expect(screen.queryByLabelText("School")).not.toBeInTheDocument();
});

it("clears data only with a scope, the word RESET and the password", async () => {
  show(<DataManagementPage />);
  expect(await screen.findByText("OpenAI rejected the key.")).toBeInTheDocument();
  expect(screen.getByText("Review and clear")).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/Assignments & homework/));
  fireEvent.click(screen.getByText("Review and clear"));
  await screen.findByText("Assignments and homework: 3");
  fireEvent.change(screen.getByLabelText("Type RESET to confirm"), { target: { value: "RESET" } });
  expect(screen.getByRole("button", { name: "Delete permanently" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Your password"), { target: { value: "pw" } });
  fireEvent.click(screen.getByRole("button", { name: "Delete permanently" }));
  await waitFor(() => expect(post).toHaveBeenCalledWith("/platform/reset", { scopes: ["assignments"], confirm: "RESET", password: "pw" }));
  expect(await screen.findByText("3 records deleted.")).toBeInTheDocument();
});
