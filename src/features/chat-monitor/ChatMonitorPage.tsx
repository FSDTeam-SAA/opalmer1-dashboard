"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Eye, MessageCircle, Search, UserRound } from "lucide-react";
import PageHeader from "@/components/sheard/PageHeader";
import DataImage from "@/components/ui/data-image";
import {
  chatMonitorApi,
  chronological,
  formatUsDateTime,
  monitorError,
  roleLabel,
  roomTitle,
  safeFileUrl,
  type MonitorMessage,
  type MonitorRoom,
  type RoomFilters,
} from "./api";

const input =
  "w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-[#871dad] focus:outline-none";

function Avatar({ url, name, size = 36 }: { url?: string; name: string; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-purple-50 text-[#871dad]"
      style={{ width: size, height: size }}
    >
      {url ? (
        <DataImage
          src={url}
          alt={name}
          width={size}
          height={size}
          className="h-full w-full object-cover"
        />
      ) : (
        <UserRound size={size / 2} aria-hidden />
      )}
    </span>
  );
}

function Badge({ tone, children }: { tone: "red" | "amber" | "gray"; children: ReactNode }) {
  const tones = {
    red: "bg-red-100 text-red-700",
    amber: "bg-amber-100 text-amber-800",
    gray: "bg-gray-100 text-gray-600",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

function MessageItem({ message }: { message: MonitorMessage }) {
  const name = message.sender?.name || "Unknown sender";
  return (
    <li
      className={`rounded-xl border p-4 ${message.isDeleted ? "border-red-200 bg-red-50/60" : "border-gray-100 bg-white"}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Avatar url={message.sender?.image} name={name} size={28} />
        <span className="text-sm font-semibold text-gray-800">{name}</span>
        {roleLabel(message.sender) && (
          <span className="text-xs text-gray-500">{roleLabel(message.sender)}</span>
        )}
        <span className="text-xs text-gray-500">
          {formatUsDateTime(message.createdAt)}
        </span>
        {message.isDeleted && <Badge tone="red">Deleted</Badge>}
        {message.isEdited && <Badge tone="amber">Edited</Badge>}
      </div>
      {message.isDeleted && message.deletedAt && (
        <p className="mt-2 text-xs font-medium text-red-700">
          Deleted by the sender on {formatUsDateTime(message.deletedAt)}. Participants
          no longer see this content.
        </p>
      )}
      {message.message ? (
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-800 [overflow-wrap:anywhere]">
          {message.message}
        </p>
      ) : (
        !message.file.length && <p className="mt-2 text-sm italic text-gray-400">(no text)</p>
      )}
      {message.originalText && message.originalText !== message.message && (
        <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-2 text-sm text-gray-600">
          Written by the sender as: {message.originalText}
        </p>
      )}
      {message.file.length > 0 && (
        <ul className="mt-2 space-y-1">
          {message.file.map((file, index) => {
            const href = safeFileUrl(file);
            const label = file.filename || "Attachment";
            return (
              <li key={index} className="text-sm">
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all text-[#871dad] underline"
                  >
                    {label}
                  </a>
                ) : (
                  <span className="text-gray-500">{label} (unavailable)</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {message.editHistory.length > 0 && (
        <details className="mt-3 rounded-lg bg-gray-50 p-3 text-sm">
          <summary className="cursor-pointer font-medium text-gray-700">
            Previous versions ({message.editHistory.length})
          </summary>
          <ol className="mt-2 space-y-2">
            {message.editHistory.map((entry, index) => (
              <li key={index} className="border-l-2 border-amber-300 pl-3">
                <p className="text-xs text-gray-500">
                  Version {index + 1}
                  {entry.editedAt ? ` · replaced ${formatUsDateTime(entry.editedAt)}` : ""}
                </p>
                <p className="whitespace-pre-wrap break-words text-gray-700 [overflow-wrap:anywhere]">
                  {entry.message || "(no text)"}
                </p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}

function Conversation({ roomId }: { roomId: string }) {
  const query = useInfiniteQuery({
    queryKey: ["chat-monitor-messages", roomId],
    queryFn: ({ pageParam }) => chatMonitorApi.messages(roomId, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta && last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
  const room: MonitorRoom | undefined = query.data?.pages[0]?.room;
  const messages = chronological(query.data?.pages.map((page) => page.messages) ?? []);

  if (query.isPending) return <p role="status" className="p-6 text-sm text-gray-500">Loading conversation…</p>;
  if (query.isError)
    return (
      <p role="alert" className="p-6 text-sm text-red-600">
        {monitorError(query.error)}{" "}
        <button className="underline" onClick={() => query.refetch()}>
          Retry
        </button>
      </p>
    );

  return (
    <div className="flex h-full flex-col">
      {room && (
        <header className="space-y-2 border-b border-gray-100 p-4">
          <h2 className="text-lg font-semibold text-gray-900">{roomTitle(room)}</h2>
          <ul className="flex flex-wrap gap-3">
            {room.participants.map((person) => (
              <li key={person._id} className="flex items-center gap-2 text-sm">
                <Avatar url={person.image} name={person.name} size={24} />
                <span className="font-medium">{person.name}</span>
                <span className="text-xs text-gray-500">{roleLabel(person)}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500">
            {room.messageCount} messages · {room.deletedCount} deleted · {room.editedCount} edited
          </p>
        </header>
      )}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {query.hasNextPage && (
          <button
            className="mx-auto block rounded-lg border border-gray-200 px-3 py-1 text-sm"
            onClick={() => query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          >
            {query.isFetchingNextPage ? "Loading…" : "Load older messages"}
          </button>
        )}
        {messages.length === 0 ? (
          <p className="text-sm text-gray-500">No messages in this conversation.</p>
        ) : (
          <ul className="space-y-3" aria-label="Messages">
            {messages.map((message) => (
              <MessageItem key={message._id} message={message} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Admin / school administrator: read any conversation in scope, including deleted messages. */
export default function ChatMonitorPage() {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<RoomFilters>({ q: "", type: "" });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setFilters((current) => ({ ...current, q: search })), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const rooms = useInfiniteQuery({
    queryKey: ["chat-monitor-rooms", filters],
    queryFn: ({ pageParam }) => chatMonitorApi.rooms(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta && last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
  const list = rooms.data?.pages.flatMap((page) => page.rooms) ?? [];

  return (
    <div className="space-y-4 pt-5">
      <PageHeader title="Chat Monitoring" />
      <p className="flex items-center gap-2 rounded-xl bg-purple-50 px-4 py-3 text-sm text-[#5b136f]">
        <Eye size={16} aria-hidden />
        Read-only. Participants are not notified.
      </p>
      <div className="grid min-h-[560px] gap-4 lg:grid-cols-[340px_1fr]">
        <section
          aria-label="Conversations"
          className={`space-y-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm ${selectedId ? "hidden lg:block" : ""}`}
        >
          <label className="relative block">
            <span className="sr-only">Search by participant</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
            <input
              className={`${input} pl-9`}
              placeholder="Search by name or email"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className="sr-only">Conversation type</span>
            <select
              className={input}
              value={filters.type}
              onChange={(event) =>
                setFilters((current) => ({ ...current, type: event.target.value as RoomFilters["type"] }))
              }
            >
              <option value="">All conversations</option>
              <option value="direct">Direct</option>
              <option value="group">Group</option>
            </select>
          </label>
          {rooms.isPending && <p role="status" className="text-sm text-gray-500">Loading…</p>}
          {rooms.isError && (
            <p role="alert" className="text-sm text-red-600">
              {monitorError(rooms.error)}{" "}
              <button className="underline" onClick={() => rooms.refetch()}>
                Retry
              </button>
            </p>
          )}
          {rooms.isSuccess && list.length === 0 && (
            <p className="text-sm text-gray-500">No conversations found.</p>
          )}
          <ul className="space-y-1">
            {list.map((room) => (
              <li key={room._id}>
                <button
                  onClick={() => setSelectedId(room._id)}
                  aria-current={selectedId === room._id ? "true" : undefined}
                  className={`w-full rounded-xl p-3 text-left hover:bg-purple-50 ${selectedId === room._id ? "bg-purple-50" : ""}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-gray-900">{roomTitle(room)}</span>
                    {room.deletedCount > 0 && <Badge tone="red">{room.deletedCount} deleted</Badge>}
                  </span>
                  <span className="block truncate text-xs text-gray-500">
                    {room.participants.map((person) => roleLabel(person)).filter(Boolean).join(" · ")}
                  </span>
                  <span className="block truncate text-xs text-gray-600">{room.lastMessage || "No messages yet"}</span>
                  <span className="block text-[11px] text-gray-400">
                    {formatUsDateTime(room.lastMessageAt)} · {room.messageCount} messages
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {rooms.hasNextPage && (
            <button
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              onClick={() => rooms.fetchNextPage()}
              disabled={rooms.isFetchingNextPage}
            >
              {rooms.isFetchingNextPage ? "Loading…" : "Load more"}
            </button>
          )}
        </section>
        <section
          aria-label="Conversation"
          className={`rounded-2xl border border-gray-100 bg-white shadow-sm ${selectedId ? "" : "hidden lg:block"}`}
        >
          {selectedId ? (
            <>
              <button
                className="m-3 text-sm text-[#871dad] underline lg:hidden"
                onClick={() => setSelectedId(null)}
              >
                Back to conversations
              </button>
              <Conversation key={selectedId} roomId={selectedId} />
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-10 text-sm text-gray-500">
              <MessageCircle size={32} aria-hidden />
              Select a conversation to read it.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
