import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getCurrentCourseRecommendations,
  getPlacementStatus,
  getStudentDashboard,
} from "../../lib/api/studentLearningApi";
import { StudentDashboardPage } from "./StudentDashboardPage";

vi.mock("../../lib/api/studentLearningApi", () => ({
  getCurrentCourseRecommendations: vi.fn(),
  getPlacementStatus: vi.fn(),
  getStudentDashboard: vi.fn(),
  skipPlacement: vi.fn(),
}));

vi.mock("../../lib/auth/auth-context", () => ({
  useAuth: () => ({ user: { fullName: "Học viên" } }),
}));

const mockedGetCurrentRecommendations = vi.mocked(
  getCurrentCourseRecommendations,
);
const mockedGetPlacementStatus = vi.mocked(getPlacementStatus);
const mockedGetStudentDashboard = vi.mocked(getStudentDashboard);

describe("StudentDashboardPage placement prompt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetCurrentRecommendations.mockRejectedValue(new Error("Unavailable"));
    mockedGetPlacementStatus.mockResolvedValue({
      data: {
        placementCompleted: false,
        activeAttemptId: null,
        skipped: false,
        canGenerateRecommendations: false,
        reason: "PLACEMENT_REQUIRED",
      },
    } as never);
    mockedGetStudentDashboard.mockRejectedValue(new Error("Unavailable"));
  });

  it("keeps placement actions visible without rendering the raw reason code", async () => {
    render(
      <MemoryRouter>
        <StudentDashboardPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Bắt đầu bằng bài kiểm tra đầu vào",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Làm bài kiểm tra đầu vào" }),
    ).toHaveAttribute("href", "/student/placement-test");
    expect(screen.getByRole("button", { name: "Bỏ qua" })).toBeInTheDocument();
    expect(screen.queryByText("PLACEMENT_REQUIRED")).not.toBeInTheDocument();
  });
});
