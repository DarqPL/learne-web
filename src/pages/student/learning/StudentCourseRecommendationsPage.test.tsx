import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StudentCourseRecommendationsPage } from './StudentCourseRecommendationsPage'
import {
  generateCourseRecommendations,
  getCurrentCourseRecommendations,
} from '../../../lib/api/studentLearningApi'
import type {
  CourseRecommendationPath,
  RecommendationGuidance,
} from '../../../lib/api/types'

vi.mock('../../../lib/api/studentLearningApi', () => ({
  generateCourseRecommendations: vi.fn(),
  getCurrentCourseRecommendations: vi.fn(),
}))

const mockedGetCurrent = vi.mocked(getCurrentCourseRecommendations)
const mockedGenerate = vi.mocked(generateCourseRecommendations)

function apiResponse(data: CourseRecommendationPath): Awaited<ReturnType<typeof getCurrentCourseRecommendations>> {
  return { data } as Awaited<ReturnType<typeof getCurrentCourseRecommendations>>
}

function makeGuidance(overrides: Partial<RecommendationGuidance> = {}): RecommendationGuidance {
  return {
    evidenceSource: 'PLACEMENT',
    strengths: ['Từ vựng ở mức B1'],
    improvementAreas: ['Ngữ pháp cần luyện thêm'],
    uncertaintyNotes: ['Kỹ năng Nghe chưa đủ bằng chứng'],
    practiceSuggestion: 'Luyện thêm 15 phút mỗi ngày với bài nghe ngắn.',
    writingStatus: 'NOT_ASSESSED',
    noMatchingCourse: false,
    noMatchingCourseNotice: '',
    ...overrides,
  }
}

function makePath(overrides: Partial<CourseRecommendationPath> = {}): CourseRecommendationPath {
  return {
    id: 1,
    status: 'ACTIVE',
    generatedAt: '2026-01-01T00:00:00.000Z',
    source: 'AI placement test',
    weaknesses: ['Past simple'],
    items: [
      {
        id: 10,
        courseId: 100,
        courseTitle: 'Course Alpha Name',
        description: 'Alpha description.',
        type: 'GRAMMAR',
        level: 'A1',
        teacherId: 7,
        teacherName: 'Teacher One',
        enrolled: false,
        enrollmentStatus: null,
        sequenceOrder: 1,
        reason: 'AI suggests this course for past simple.',
        score: 0.85,
      },
    ],
    evidenceSource: null,
    guidance: null,
    ...overrides,
  }
}

function renderPage() {
  return render(
    <MemoryRouter>
      <StudentCourseRecommendationsPage />
    </MemoryRouter>,
  )
}

describe('StudentCourseRecommendationsPage learning-path sync', () => {
  beforeEach(() => {
    mockedGetCurrent.mockReset()
    mockedGenerate.mockReset()
  })

  it('shows breadcrumb Trang chu / AI de xuat with slim hero', async () => {
    mockedGetCurrent.mockResolvedValue(apiResponse(makePath()))

    renderPage()

    const breadcrumb = await screen.findByRole('navigation', { name: 'breadcrumb' })
    expect(breadcrumb).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Trang chủ' })).toHaveAttribute('href', '/student')
    expect(screen.getByText('AI đề xuất')).toBeInTheDocument()

    const heading = await screen.findByRole('heading', { name: 'Khóa học AI đề xuất' })
    expect(heading).toHaveClass('text-3xl')
    expect(heading).toHaveClass('tracking-tight')
    expect(screen.getByText(/AI phân tích/i)).toBeInTheDocument()
  })

  it('does not render AI-authored weaknesses as assessment facts', async () => {
    mockedGetCurrent.mockResolvedValue(apiResponse(makePath()))

    renderPage()

    expect(await screen.findByRole('heading', { name: 'Course Alpha Name' })).toBeInTheDocument()
    expect(screen.queryByText('Nên tập trung luyện tập')).not.toBeInTheDocument()
    expect(screen.queryByText('Past simple')).not.toBeInTheDocument()
  })

  it('renames AI score to match label Do phu hop', async () => {
    mockedGetCurrent.mockResolvedValue(apiResponse(makePath()))

    renderPage()

    expect(await screen.findByText('Độ phù hợp')).toBeInTheDocument()
    expect(screen.queryByText('Điểm AI')).not.toBeInTheDocument()
    expect(await screen.findByText('85%')).toBeInTheDocument()
  })

  it('renders single primary action per card to course detail', async () => {
    mockedGetCurrent.mockResolvedValue(apiResponse(makePath()))

    renderPage()

    const courseHeading = await screen.findByRole('heading', { name: 'Course Alpha Name' })
    expect(courseHeading).toBeInTheDocument()

    const card = courseHeading.closest('[data-slot="card"]')
    expect(card).not.toBeNull()
    expect(card).toHaveClass('h-full')
    expect(card).toHaveClass('flex')
    expect(card).toHaveClass('flex-col')

    const reason = screen.getByText('AI suggests this course for past simple.')
    expect(reason).toHaveClass('line-clamp-2')

    const matchLabel = screen.getByText('Độ phù hợp')
    const matchBadge = matchLabel.closest('[data-slot="badge"]')
    expect(matchBadge).not.toBeNull()
    expect(matchBadge).toHaveClass('bg-info-background')

    const actions = screen.getAllByRole('link', { name: /Xem khóa học/i })
    expect(actions).toHaveLength(1)
    expect(actions[0]).toHaveAttribute('href', '/student/courses/100')
    expect(actions[0]).toHaveAttribute('data-slot', 'button')
    expect(actions[0].className).toMatch(/w-full/)
  })

  it('keeps placement-test link and empty state', async () => {
    mockedGetCurrent.mockRejectedValue({ response: { status: 404 } })

    renderPage()

    expect(await screen.findByRole('link', { name: /bài kiểm tra đầu vào/i })).toHaveAttribute(
      'href',
      '/student/placement-test',
    )
    expect(await screen.findByText(/Chưa có khóa học AI đề xuất/i)).toBeInTheDocument()
  })

  it('renders matched recommendations with placement guidance and writing reported as unassessed', async () => {
    mockedGetCurrent.mockResolvedValue(
      apiResponse(
        makePath({
          evidenceSource: 'PLACEMENT',
          guidance: makeGuidance(),
        }),
      ),
    )

    renderPage()

    expect(await screen.findByRole('heading', { name: 'Course Alpha Name' })).toBeInTheDocument()
    expect(screen.getByText('Gợi ý dựa trên bằng chứng')).toBeInTheDocument()
    expect(screen.getByText('Nguồn: Bài kiểm tra đầu vào')).toBeInTheDocument()
    expect(screen.getByText('Từ vựng ở mức B1')).toBeInTheDocument()
    expect(screen.getByText('Ngữ pháp cần luyện thêm')).toBeInTheDocument()
    expect(screen.getByText('Kỹ năng Nghe chưa đủ bằng chứng')).toBeInTheDocument()
    expect(screen.getByText('Luyện thêm 15 phút mỗi ngày với bài nghe ngắn.')).toBeInTheDocument()
    expect(screen.getByText('Viết: Chưa đánh giá')).toBeInTheDocument()
  })

  it('identifies learning history as the evidence source without fabricating placement bands', async () => {
    mockedGetCurrent.mockResolvedValue(
      apiResponse(
        makePath({
          source: 'Lịch sử học tập',
          weaknesses: [],
          evidenceSource: 'LEARNING_HISTORY',
          guidance: makeGuidance({
            evidenceSource: 'LEARNING_HISTORY',
            strengths: ['Hoàn thành tốt các bài đọc'],
            improvementAreas: ['Cần luyện thêm từ vựng'],
            uncertaintyNotes: ['Chưa có kết quả bài kiểm tra đầu vào'],
          }),
        }),
      ),
    )

    renderPage()

    expect(await screen.findByText('Gợi ý dựa trên bằng chứng')).toBeInTheDocument()
    expect(screen.getByText('Nguồn: Lịch sử học tập')).toBeInTheDocument()
    expect(screen.queryByText(/Nguồn: Bài kiểm tra đầu vào/)).not.toBeInTheDocument()
    expect(screen.getByText('Hoàn thành tốt các bài đọc')).toBeInTheDocument()
    expect(screen.queryByText(/Ước tính [ABC][12]/)).not.toBeInTheDocument()
  })

  it('renders no-match guidance with an empty course list and the no-matching-course notice', async () => {
    mockedGetCurrent.mockResolvedValue(
      apiResponse(
        makePath({
          id: null,
          status: 'NO_MATCH',
          generatedAt: null,
          source: 'Bài kiểm tra đầu vào',
          weaknesses: [],
          items: [],
          evidenceSource: 'PLACEMENT',
          guidance: makeGuidance({
            noMatchingCourse: true,
            noMatchingCourseNotice: 'Hiện chưa có khóa học nào trong danh mục phù hợp với hồ sơ của bạn.',
          }),
        }),
      ),
    )

    renderPage()

    expect(await screen.findByRole('heading', { name: 'Chưa có khóa học phù hợp' })).toBeInTheDocument()
    expect(
      screen.getByText('Hiện chưa có khóa học nào trong danh mục phù hợp với hồ sơ của bạn.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Gợi ý dựa trên bằng chứng')).toBeInTheDocument()
    expect(screen.getByText('Luyện thêm 15 phút mỗi ngày với bài nghe ngắn.')).toBeInTheDocument()
    expect(screen.getByText('Viết: Chưa đánh giá')).toBeInTheDocument()
    expect(screen.queryByText('Course Alpha Name')).not.toBeInTheDocument()
    expect(screen.queryAllByRole('link', { name: /Xem khóa học/i })).toHaveLength(0)
  })

  it('shows a distinct service error state for a 503 instead of no-match or empty-state copy', async () => {
    mockedGetCurrent.mockRejectedValue({ isAxiosError: true, response: { status: 503 } })

    renderPage()

    expect(await screen.findByText('Dịch vụ đề xuất tạm thời gián đoạn')).toBeInTheDocument()
    expect(screen.getAllByText(/không phải là kết quả không có khóa học phù hợp/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText('Chưa có khóa học phù hợp')).not.toBeInTheDocument()
    expect(screen.queryByText(/Chưa có khóa học AI đề xuất/i)).not.toBeInTheDocument()
  })
})
