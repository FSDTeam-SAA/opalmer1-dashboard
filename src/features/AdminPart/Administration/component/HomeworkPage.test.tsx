import { fireEvent, render, screen, within } from "@testing-library/react";
import HomeworkPage, { homeworkKind } from "./HomeworkPage";
import type { HomeworkData } from "../types/homework.types";

const row = (overrides: Partial<HomeworkData>): HomeworkData => ({
  _id: "x",
  classId: "class-1",
  userId: "teacher-1",
  title: "Untitled",
  file: [],
  archived: false,
  created_at: "2026-12-01T12:00:00.000Z",
  updated_at: "2026-12-01T12:00:00.000Z",
  ...overrides,
});

const rows: HomeworkData[] = [
  row({ _id: "a1", title: "Fraction worksheet", kind: "assignment" }),
  row({ _id: "h1", title: "Reading log", kind: "homework" }),
  // Saved before `kind` existed: shown as an Assignment.
  row({ _id: "old", title: "Old number practice" }),
  row({ _id: "h2", title: "Spelling list", kind: "homework", archived: true }),
];

jest.mock("@/components/sheard/PageHeader", () => ({
  __esModule: true,
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
jest.mock("../hooks/useStudents", () => ({
  useStudentDetails: () => ({
    data: { subjects: [{ classId: "class-1", subject: "Math" }] },
    isLoading: false,
    isError: false,
  }),
}));
jest.mock("../api/subjectScope", () => ({ matchesSubject: () => true }));
jest.mock("../hooks/useHomework", () => ({
  useHomework: () => ({ data: rows, isLoading: false, isError: false }),
}));

const card = (title: string) =>
  screen.getByRole("heading", { name: title }).parentElement!.parentElement!;

it("labels each row as Assignment or Homework, defaulting to Assignment", () => {
  render(<HomeworkPage studentSlug="student-1" subjectSlug="math" />);
  expect(
    screen.getByRole("heading", { name: "Assignments and Homework" }),
  ).toBeInTheDocument();
  expect(
    within(card("Fraction worksheet")).getByText("Assignment"),
  ).toBeInTheDocument();
  expect(within(card("Reading log")).getByText("Homework")).toBeInTheDocument();
  expect(
    within(card("Old number practice")).getByText("Assignment"),
  ).toBeInTheDocument();
  expect(
    within(card("Spelling list")).getByText("Homework"),
  ).toBeInTheDocument();
  expect(screen.getAllByTestId("homework-kind-badge")).toHaveLength(4);
});

it("filters by kind", () => {
  render(<HomeworkPage studentSlug="student-1" subjectSlug="math" />);
  fireEvent.click(screen.getByRole("button", { name: "Homework" }));
  expect(screen.getByRole("button", { name: "Homework" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByText("Reading log")).toBeInTheDocument();
  expect(screen.getByText("Spelling list")).toBeInTheDocument();
  expect(screen.queryByText("Fraction worksheet")).not.toBeInTheDocument();
  expect(screen.queryByText("Old number practice")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Assignments" }));
  expect(screen.getByText("Fraction worksheet")).toBeInTheDocument();
  expect(screen.getByText("Old number practice")).toBeInTheDocument();
  expect(screen.queryByText("Reading log")).not.toBeInTheDocument();
  expect(
    screen.getByText("No archived assignments found."),
  ).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "All" }));
  expect(screen.getAllByTestId("homework-kind-badge")).toHaveLength(4);
});

it("treats a missing or unknown kind as an assignment", () => {
  expect(homeworkKind(row({}))).toBe("assignment");
  expect(homeworkKind(row({ kind: "homework" }))).toBe("homework");
});
