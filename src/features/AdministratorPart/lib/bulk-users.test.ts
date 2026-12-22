import { parseUserCsv, userCsvColumns } from "./bulk-users";

it.each(["student", "teacher", "parent"] as const)(
  "parses required %s fields and preserves IDs",
  (type) => {
    expect(
      parseUserCsv(
        '\uFEFFusername,Id,password,phoneNumber\r\n"User, One",0001,secret,01234',
        type,
      ),
    ).toEqual([
      expect.objectContaining({
        username: "User, One",
        Id: "0001",
        password: "secret",
        phoneNumber: "01234",
      }),
    ]);
  },
);

it.each([
  ["username,Id\nA,1", "password"],
  ["username,Id,password\nA,1,", "required"],
  ["username,Id,password\nA,1,x\nB,1,y", "Duplicate ID"],
  ["username,Id,password,email\nA,1,x,invalid", "email"],
  ["username,Id,password,gradeLevel\nA,1,x,99", "gradeLevel"],
  ["username,Id,password,gender\nA,1,x,unknown", "Gender"],
  ["username,Id,Username,password\nA,1,B,x", "duplicate"],
  ["Name,Student ID,Pass,Name\nA,1,x,B", "username appears more than once"],
])("rejects invalid CSV %s", (csv, message) =>
  expect(() => parseUserCsv(csv, "student")).toThrow(message),
);

it("uses a parent template without student fields", () => {
  expect(userCsvColumns("parent")).toEqual([
    "username",
    "Id",
    "password",
    "email",
    "phoneNumber",
  ]);
});

describe("Google Sheets style CSV files", () => {
  it("accepts BOM, mixed-case/spaced/aliased headers, extra columns and trailing empty rows", () => {
    const csv =
      "\uFEFF Student Name , Student ID ,PASSWORD,Phone Number,Grade,Gender,E-mail,Notes,\r\n" +
      "Maya Thompson,6812047,secret,0123,6th,Female,maya@example.com,likes math,\r\n" +
      "Liam Doe,6812048,secret2,,Grade 7,M,,,\r\n" +
      ",,,,,,,,\r\n" +
      ",,,,,,,,\r\n";
    expect(parseUserCsv(csv, "student")).toEqual([
      {
        username: "Maya Thompson",
        Id: "6812047",
        password: "secret",
        phoneNumber: "0123",
        email: "maya@example.com",
        gradeLevel: 6,
        gender: "female",
        age: undefined,
      },
      {
        username: "Liam Doe",
        Id: "6812048",
        password: "secret2",
        phoneNumber: undefined,
        email: undefined,
        gradeLevel: 7,
        gender: "male",
        age: undefined,
      },
    ]);
  });

  it.each([
    ["user_name,user-id,pass", "username"],
    ["Full Name,Login ID,Password", "username"],
    ["Teacher Name,ID,password", "username"],
    ["name,school id,password", "username"],
  ])("maps header aliases %s", (header) => {
    expect(parseUserCsv(`${header}\nA,1,x`, "teacher")).toEqual([
      expect.objectContaining({ username: "A", Id: "1", password: "x" }),
    ]);
  });

  it("ignores student-only columns on a parent sheet", () => {
    expect(
      parseUserCsv("Parent Name,Id,Password,Grade\nP,1,x,6", "parent"),
    ).toEqual([
      expect.objectContaining({ username: "P", gradeLevel: undefined }),
    ]);
  });

  it("names the missing required columns and the headers it found", () => {
    expect(() =>
      parseUserCsv("Student Name,Phone,Grade\nA,1,6", "student"),
    ).toThrow(
      "CSV is missing required columns: Id, password. Found headers: Student Name, Phone, Grade.",
    );
  });

  it("accepts semicolon-separated files", () => {
    expect(parseUserCsv("username;Id;password\nA;1;x", "student")).toEqual([
      expect.objectContaining({ username: "A", Id: "1", password: "x" }),
    ]);
  });

  it("rejects non-empty values beyond the header", () => {
    expect(() =>
      parseUserCsv("username,Id,password\nA,1,x,extra", "student"),
    ).toThrow("Column count");
  });
});
