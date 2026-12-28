import { lessonDisplayDate, lessonDisplaySummary } from "./lesson.types";

describe("daily lesson display helpers", () => {
  it("prefers the lesson date and summary", () => {
    expect(
      lessonDisplayDate({ lessonDate: "2026-12-20", created_at: "2026-12-01" }),
    ).toBe("2026-12-20");
    expect(lessonDisplaySummary({ summary: " Summary ", note: "Old" })).toBe(
      "Summary",
    );
  });

  it("falls back to created date and the legacy note", () => {
    expect(lessonDisplayDate({ created_at: "2026-12-01" })).toBe("2026-12-01");
    expect(lessonDisplaySummary({ note: "Old note" })).toBe("Old note");
    expect(lessonDisplaySummary({ note: "" })).toBe("");
  });
});
