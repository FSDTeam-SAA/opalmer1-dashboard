import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ChatMonitorPage from "./ChatMonitorPage";
import {
  chatMonitorApi,
  chronological,
  formatUsDateTime,
  roleLabel,
  roomTitle,
  type MonitorMessage,
  type MonitorRoom,
} from "./api";
import { api } from "@/lib/api";

jest.mock("@/components/sheard/PageHeader", () => ({
  __esModule: true,
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
jest.mock("@/components/ui/data-image", () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <span>{alt}</span>,
}));
jest.mock("@/lib/api", () => ({ api: { get: jest.fn() } }));
const get = api.get as jest.Mock;

const room: MonitorRoom = {
  _id: "room-1",
  type: "direct",
  participants: [
    { _id: "t1", name: "Ms. Rivera", role: "user", type: "teacher" },
    { _id: "s1", name: "Sam Lee", role: "user", type: "student" },
  ],
  lastMessage: "Message deleted",
  lastMessageAt: "2026-12-20T15:05:00.000Z",
  messageCount: 2,
  deletedCount: 1,
  editedCount: 1,
};
const messages: MonitorMessage[] = [
  {
    _id: "m2",
    roomId: "room-1",
    sender: { _id: "s1", name: "Sam Lee", role: "user", type: "student" },
    message: "Something I regret",
    file: [{ filename: "photo.jpg", url: "https://res.cloudinary.com/demo/image/upload/v1/photo.jpg" }],
    isEdited: false,
    editHistory: [],
    isDeleted: true,
    deletedAt: "2026-12-20T15:10:00.000Z",
    createdAt: "2026-12-20T15:05:00.000Z",
  },
  {
    _id: "m1",
    roomId: "room-1",
    sender: { _id: "t1", name: "Ms. Rivera", role: "user", type: "teacher" },
    message: "Homework is due Friday",
    file: [],
    isEdited: true,
    editHistory: [{ message: "Homework is due Thursday", editedAt: "2026-12-20T14:30:00.000Z" }],
    isDeleted: false,
    deletedAt: null,
    createdAt: "2026-12-20T14:00:00.000Z",
  },
];
const meta = (total: number) => ({ page: 1, limit: 20, total, totalPages: 1 });

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ChatMonitorPage />
    </QueryClientProvider>,
  );

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (url: string) =>
    url === "/chat-monitor/rooms"
      ? { data: { data: [room], meta: meta(1) } }
      : { data: { data: { room, messages }, meta: meta(2) } },
  );
});

test("helpers format US dates, roles, titles and reading order", () => {
  expect(formatUsDateTime("2026-03-04T17:07:00")).toBe("03/04/2026 5:07 PM");
  expect(formatUsDateTime("not a date")).toBe("");
  expect(roleLabel({ role: "admin" })).toBe("Admin");
  expect(roleLabel({ role: "administrator" })).toBe("School Admin");
  expect(roleLabel({ role: "user", type: "parent" })).toBe("Parent");
  expect(roomTitle(room)).toBe("Ms. Rivera & Sam Lee");
  expect(roomTitle({ ...room, name: "Grade 5" })).toBe("Grade 5");
  expect(chronological([messages, [messages[0]]]).map((m) => m._id)).toEqual(["m1", "m2"]);
});

test("api calls the read-only monitor endpoints with filters", async () => {
  await chatMonitorApi.rooms({ q: "  sam ", type: "direct" }, 2);
  expect(get).toHaveBeenCalledWith("/chat-monitor/rooms", {
    params: { page: 2, limit: 20, q: "sam", type: "direct" },
  });
  await chatMonitorApi.messages("room-1");
  expect(get).toHaveBeenCalledWith("/chat-monitor/rooms/room-1/messages", {
    params: { page: 1, limit: 50 },
  });
});

test("shows deleted messages with original content and edited ones with previous versions, read-only", async () => {
  renderPage();
  expect(screen.getByText("Read-only. Participants are not notified.")).toBeInTheDocument();
  fireEvent.click(await screen.findByRole("button", { name: /Ms\. Rivera & Sam Lee/ }));

  const list = await screen.findByRole("list", { name: "Messages" });
  const items = within(list).getAllByRole("listitem").filter((item) => item.parentElement === list);
  expect(items).toHaveLength(2);
  // Oldest first: the edited teacher message, then the deleted student message.
  expect(within(items[0]).getByText("Homework is due Friday")).toBeInTheDocument();
  expect(within(items[0]).getByText("Edited")).toBeInTheDocument();
  expect(within(items[0]).getByText("Previous versions (1)")).toBeInTheDocument();
  expect(within(items[0]).getByText("Homework is due Thursday")).toBeInTheDocument();

  expect(within(items[1]).getByText("Deleted")).toBeInTheDocument();
  expect(within(items[1]).getByText("Something I regret")).toBeInTheDocument();
  expect(within(items[1]).getByText(/Deleted by the sender on \d{2}\/\d{2}\/2026 \d{1,2}:\d{2} (AM|PM)/)).toBeInTheDocument();
  expect(within(items[1]).getByRole("link", { name: "photo.jpg" })).toHaveAttribute("target", "_blank");

  expect(screen.queryByRole("textbox", { name: /message/i })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^(send|delete|edit)/i })).not.toBeInTheDocument();
  expect(get).toHaveBeenCalledWith("/chat-monitor/rooms/room-1/messages", expect.anything());
});

test("search is sent to the server after typing", async () => {
  renderPage();
  await screen.findByRole("button", { name: /Ms\. Rivera & Sam Lee/ });
  fireEvent.change(screen.getByPlaceholderText("Search by name or email"), { target: { value: "rivera" } });
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith("/chat-monitor/rooms", {
      params: { page: 1, limit: 20, q: "rivera" },
    }),
  );
});

test("shows the server error when the list cannot load", async () => {
  get.mockRejectedValue(new Error("Role access denied"));
  renderPage();
  expect(await screen.findByRole("alert")).toHaveTextContent("Role access denied");
});
