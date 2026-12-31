import { isAxiosError } from "axios";
import { format } from "date-fns";
import { api } from "@/lib/api";

/** Read-only chat monitoring (backend: /chat-monitor). */
export type MonitorParticipant = {
  _id: string;
  name: string;
  email?: string;
  userId?: string;
  role: "admin" | "administrator" | "user" | string;
  type?: "teacher" | "parent" | "student" | null;
  image?: string;
  schoolId?: string | null;
};

export type MonitorRoom = {
  _id: string;
  name?: string;
  type: "direct" | "group";
  avatar?: string;
  isBlocked?: boolean;
  participants: MonitorParticipant[];
  lastMessage?: string;
  lastMessageAt?: string | null;
  messageCount: number;
  deletedCount: number;
  editedCount: number;
  createdAt?: string | null;
};

export type MonitorFile = {
  filename?: string;
  url: string;
  downloadUrl?: string;
};

export type MonitorMessage = {
  _id: string;
  roomId: string;
  sender: {
    _id: string;
    name: string;
    role?: string;
    type?: string | null;
    image?: string;
  } | null;
  senderId?: string | null;
  message: string;
  /** What the sender typed before the app translated it. */
  originalText?: string;
  file: MonitorFile[];
  isEdited: boolean;
  editHistory: { message: string; editedAt: string | null }[];
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string | null;
  updatedAt?: string | null;
};

export type PageMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type RoomFilters = { q?: string; type?: "" | "direct" | "group" };

export const chatMonitorApi = {
  async rooms(filters: RoomFilters, page = 1, limit = 20) {
    const params: Record<string, string | number> = { page, limit };
    if (filters.q?.trim()) params.q = filters.q.trim();
    if (filters.type) params.type = filters.type;
    const { data } = await api.get("/chat-monitor/rooms", { params });
    return {
      rooms: (data?.data ?? []) as MonitorRoom[],
      meta: data?.meta as PageMeta,
    };
  },
  /** Newest first; page 1 holds the latest messages. */
  async messages(roomId: string, page = 1, limit = 50) {
    const { data } = await api.get(`/chat-monitor/rooms/${roomId}/messages`, {
      params: { page, limit },
    });
    return {
      room: data?.data?.room as MonitorRoom,
      messages: (data?.data?.messages ?? []) as MonitorMessage[],
      meta: data?.meta as PageMeta,
    };
  },
};

/** US date and time, e.g. 12/28/2026 3:05 PM. */
export function formatUsDateTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return format(date, "MM/dd/yyyy h:mm a");
}

export function roleLabel(person?: { role?: string; type?: string | null } | null) {
  if (!person) return "";
  if (person.role === "admin") return "Admin";
  if (person.role === "administrator") return "School Admin";
  const type = person.type ?? "";
  return type ? type[0].toUpperCase() + type.slice(1) : "";
}

export function roomTitle(room: Pick<MonitorRoom, "name" | "participants">) {
  if (room.name?.trim()) return room.name.trim();
  const names = room.participants.map((person) => person.name).filter(Boolean);
  return names.length ? names.join(" & ") : "Conversation";
}

/** Oldest first for reading, removing duplicates across loaded pages. */
export function chronological(pages: MonitorMessage[][]) {
  const seen = new Map<string, MonitorMessage>();
  for (const page of pages) for (const message of page) seen.set(message._id, message);
  return [...seen.values()].sort(
    (a, b) =>
      new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime(),
  );
}

export function safeFileUrl(file: MonitorFile): string | null {
  try {
    const url = new URL(file.downloadUrl || file.url, process.env.NEXT_PUBLIC_API_URL);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function monitorError(error: unknown) {
  if (isAxiosError(error))
    return String(error.response?.data?.message || "Unable to load conversations.");
  return error instanceof Error ? error.message : "Something went wrong.";
}
