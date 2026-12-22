import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  useStudentDetails,
  useToggleStudentState,
  useUpdateStudent,
} from "../hooks/useStudents";
import StudentProfileView from "./StudentProfileView";

jest.mock("../hooks/useStudents", () => ({
  useStudentDetails: jest.fn(),
  useToggleStudentState: jest.fn(),
  useUpdateStudent: jest.fn(),
}));

const toggleMutate = jest.fn();
const updateMutateAsync = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  (useToggleStudentState as jest.Mock).mockReturnValue({
    mutate: toggleMutate,
    isPending: false,
  });
  (useUpdateStudent as jest.Mock).mockReturnValue({
    mutateAsync: updateMutateAsync,
    isPending: false,
  });
});
jest.mock("@/components/sheard/PageHeader", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("next/image", () => ({
  __esModule: true,

  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img {...props} alt={props.alt} />
  ),
}));

const data = {
  student: {
    _id: "s1",
    username: "Actual Student",
    Id: "students-1",
    avatar: { url: "https://example.com/student.jpg" },
  },
  overall: { attendance: 0, progress: 0 },
  parent: {
    parentId: {
      username: "Actual Parent",
      avatar: { url: "https://example.com/parent.jpg" },
    },
  },
  subjects: [
    {
      classId: "c1",
      subject: "Math",
      attendance: 0,
      progress: 0,
      teacher: {
        username: "Actual Teacher",
        avatar: { url: "https://example.com/teacher.jpg" },
      },
    },
  ],
};

test("student, linked parent and teacher photos all use their API URLs", () => {
  (useStudentDetails as jest.Mock).mockReturnValue({ data });
  render(<StudentProfileView studentId="s1" />);
  expect(screen.getByRole("img", { name: "student" })).toHaveAttribute(
    "src",
    data.student.avatar.url,
  );
  expect(screen.getByRole("img", { name: "parent" })).toHaveAttribute(
    "src",
    data.parent.parentId.avatar.url,
  );
  expect(screen.getByRole("img", { name: "teacher" })).toHaveAttribute(
    "src",
    data.subjects[0].teacher.avatar.url,
  );
  expect(screen.getByText("Actual Parent")).toBeInTheDocument();
});

test("missing parent and photos show honest empty states", () => {
  (useStudentDetails as jest.Mock).mockReturnValue({
    data: {
      ...data,
      student: { ...data.student, avatar: null },
      parent: null,
      subjects: [],
    },
  });
  const { container } = render(<StudentProfileView studentId="s1" />);
  expect(screen.getByText("No parent linked")).toBeInTheDocument();
  expect(container.querySelector("img")).toBeNull();
});

test("toggle reflects the real status and flips it", () => {
  (useStudentDetails as jest.Mock).mockReturnValue({
    data: { ...data, student: { ...data.student, state: "inactive" } },
  });
  render(<StudentProfileView studentId="s1" />);
  const toggle = screen.getByRole("button", { pressed: false });
  expect(screen.getByText("Inactive")).toBeInTheDocument();
  fireEvent.click(toggle);
  expect(toggleMutate).toHaveBeenCalledWith(
    { id: "s1", state: "active" },
    expect.anything(),
  );
});

test("Edit opens the edit modal and saves through the update API", async () => {
  updateMutateAsync.mockResolvedValue({});
  (useStudentDetails as jest.Mock).mockReturnValue({
    data: { ...data, student: { ...data.student, state: "active" } },
  });
  render(<StudentProfileView studentId="s1" />);
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  const nameInput = screen.getByLabelText("Name");
  expect(nameInput).toHaveValue("Actual Student");
  fireEvent.change(nameInput, { target: { value: "Renamed Student" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  await waitFor(() =>
    expect(updateMutateAsync).toHaveBeenCalledWith({
      id: "s1",
      payload: { username: "Renamed Student" },
    }),
  );
  await waitFor(() =>
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument(),
  );
});
