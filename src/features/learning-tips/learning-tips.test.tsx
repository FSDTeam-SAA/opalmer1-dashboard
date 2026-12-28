import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ParentResourcesPage from "./ParentResourcesPage";
import { buildResourceForm, resourcesApi, todayInput } from "./api";

let role = "administrator";
jest.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "actor", role } } }),
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/components/sheard/PageHeader", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("@/lib/api", () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock("@/features/AdminPart/School/api/school.api", () => ({
  fetchSchools: jest.fn(async () => [{ _id: "school-2", name: "North Elementary" }]),
}));
jest.mock("./api", () => ({
  ...jest.requireActual("./api"),
  resourcesApi: {
    mySchoolId: jest.fn(),
    learningTips: jest.fn(),
    createLearningTip: jest.fn(),
    updateLearningTip: jest.fn(),
    deleteLearningTip: jest.fn(),
    homeworkHelp: jest.fn(),
    createHomeworkHelp: jest.fn(),
    updateHomeworkHelp: jest.fn(),
    deleteHomeworkHelp: jest.fn(),
  },
}));
const mocked = resourcesApi as jest.Mocked<typeof resourcesApi>;

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ParentResourcesPage />
    </QueryClientProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  role = "administrator";
  mocked.mySchoolId.mockResolvedValue("school-1");
  mocked.learningTips.mockResolvedValue([
    {
      _id: "tip-1",
      title: "Reading together",
      description: "Read nightly.",
      tipDate: "2026-12-20T12:00:00.000Z",
      schoolId: "school-1",
      links: [{ url: "https://youtu.be/abc", title: "Video", kind: "youtube" }],
      files: [{ url: "https://res.cloudinary.com/x/raw/upload/v1/guide.pdf", filename: "guide.pdf" }],
    },
  ]);
  mocked.homeworkHelp.mockResolvedValue([
    { _id: "help-1", title: "Math night", description: "Thursday", schoolWide: true, canEdit: true },
  ]);
  mocked.createLearningTip.mockResolvedValue({ _id: "new", title: "x", schoolId: "school-1" });
  mocked.createHomeworkHelp.mockResolvedValue({ _id: "new", title: "x" });
});

test("administrators see tips with date, text, YouTube link and files, and add one with every field", async () => {
  renderPage();
  expect(await screen.findByText("Reading together")).toBeInTheDocument();
  expect(mocked.learningTips).toHaveBeenCalledWith("school-1");
  expect(screen.getByText("12/20/2026")).toBeInTheDocument();
  expect(screen.getByText(/▶/)).toBeInTheDocument();
  expect(screen.getByText(/guide\.pdf/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Add Learning Tip" }));
  const dialog = await screen.findByRole("dialog", { name: "Learning Tip" });
  expect((dialog.querySelector('input[type="date"]') as HTMLInputElement).value).toBe(todayInput());
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Study space" } });
  fireEvent.change(screen.getByLabelText("Text or written instructions"), { target: { value: "Keep it quiet." } });
  fireEvent.change(screen.getByLabelText("Link URL"), { target: { value: "https://www.youtube.com/watch?v=1" } });
  fireEvent.change(screen.getByLabelText("Link name"), { target: { value: "Tour" } });
  fireEvent.click(screen.getByRole("button", { name: "Add link" }));
  expect(screen.getByText(/YouTube: Tour/)).toBeInTheDocument();
  const pdf = new File(["%PDF"], "plan.pdf", { type: "application/pdf" });
  const exe = new File(["x"], "virus.exe", { type: "application/octet-stream" });
  fireEvent.change(screen.getByLabelText("Attach files"), { target: { files: [pdf, exe] } });
  expect(screen.getByText(/plan\.pdf \(new\)/)).toBeInTheDocument();
  expect(screen.queryByText(/virus\.exe/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Save and share" }));

  await waitFor(() => expect(mocked.createLearningTip).toHaveBeenCalled());
  const values = mocked.createLearningTip.mock.calls[0][0];
  expect(values).toMatchObject({
    date: todayInput(),
    title: "Study space",
    text: "Keep it quiet.",
    links: [{ url: "https://www.youtube.com/watch?v=1", title: "Tour" }],
    schoolId: "school-1",
  });
  expect(values.files.map((file) => file.name)).toEqual(["plan.pdf"]);
});

test("the multipart body carries date, title, text, links and files", () => {
  const file = new File(["%PDF"], "plan.pdf", { type: "application/pdf" });
  const form = buildResourceForm(
    {
      date: "2026-12-27",
      title: " Title ",
      text: "Text",
      links: [{ url: "https://youtu.be/a", title: "" }, { url: " ", title: "empty" }],
      files: [file],
      removeFiles: ["old-id"],
      schoolId: "school-1",
    },
    "tipDate",
  );
  expect(form.get("title")).toBe("Title");
  expect(form.get("description")).toBe("Text");
  expect(new Date(String(form.get("tipDate"))).getDate()).toBe(27);
  expect(JSON.parse(String(form.get("links")))).toEqual([{ url: "https://youtu.be/a", title: "" }]);
  expect(JSON.parse(String(form.get("removeFiles")))).toEqual(["old-id"]);
  expect(form.get("schoolId")).toBe("school-1");
  expect((form.getAll("files")[0] as File).name).toBe("plan.pdf");
});

test("homework help tab lists school-wide posts and requires some content", async () => {
  renderPage();
  await screen.findByText("Reading together");
  fireEvent.click(screen.getByRole("tab", { name: "Homework Help" }));
  expect(await screen.findByText("Math night")).toBeInTheDocument();
  expect(screen.getByText(/Whole school/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add Homework Help" }));
  fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Empty" } });
  fireEvent.click(screen.getByRole("button", { name: "Save and share" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Add written instructions");
  expect(mocked.createHomeworkHelp).not.toHaveBeenCalled();
});

test("the platform admin chooses a school before adding", async () => {
  role = "admin";
  renderPage();
  const add = screen.getByRole("button", { name: "Add Learning Tip" });
  expect(add).toBeDisabled();
  await screen.findByRole("option", { name: "North Elementary" });
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "school-2" } });
  await waitFor(() => expect(mocked.learningTips).toHaveBeenCalledWith("school-2"));
  expect(screen.getByRole("button", { name: "Add Learning Tip" })).toBeEnabled();
  expect(mocked.mySchoolId).not.toHaveBeenCalled();
});
