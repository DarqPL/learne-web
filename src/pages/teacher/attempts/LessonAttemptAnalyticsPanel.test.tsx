import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getTeacherLessonAttempts, getTeacherQuizAttemptDetail } from '../../../lib/api/teacherAnalyticsApi'
import type {
  TeacherLessonAttemptsPage,
  TeacherQuizAttemptDetail,
  TeacherStudentAttemptSummary,
} from '../../../lib/api/types'
import { LessonAttemptAnalyticsPanel } from './LessonAttemptAnalyticsPanel'

vi.mock('../../../lib/api/teacherAnalyticsApi', () => ({
  getTeacherLessonAttempts: vi.fn(),
  getTeacherQuizAttemptDetail: vi.fn(),
}))

const mockedGetAttempts = vi.mocked(getTeacherLessonAttempts)
const mockedGetDetail = vi.mocked(getTeacherQuizAttemptDetail)

function pageResponse(data: TeacherLessonAttemptsPage) {
  return { data } as never
}

function detailResponse(data: TeacherQuizAttemptDetail) {
  return { data } as never
}

const studentOne: TeacherStudentAttemptSummary = {
  studentId: 5,
  fullName: 'Nguyễn Văn A',
  email: 'a@example.com',
  attemptCount: 1,
  bestScorePercent: 80,
  latestScorePercent: 80,
  latestPassed: true,
  latestSubmittedAt: '2026-12-18T08:30:00Z',
  attempts: [
    {
      attemptId: 101,
      attemptNumber: 1,
      submittedAt: '2026-12-18T08:30:00Z',
      durationSeconds: 135,
      scorePercent: 80,
      passed: true,
      earnedXp: 20,
    },
  ],
}

const studentTwo: TeacherStudentAttemptSummary = {
  studentId: 6,
  fullName: 'Trần Thị B',
  email: 'b@example.com',
  attemptCount: 1,
  bestScorePercent: 40,
  latestScorePercent: 40,
  latestPassed: false,
  latestSubmittedAt: '2026-12-18T09:00:00Z',
  attempts: [
    {
      attemptId: 102,
      attemptNumber: 2,
      submittedAt: '2026-12-18T09:00:00Z',
      durationSeconds: null,
      scorePercent: 40,
      passed: false,
      earnedXp: 0,
    },
  ],
}

const basePage: TeacherLessonAttemptsPage = {
  lessonId: 9,
  totalAttempts: 2,
  page: 0,
  size: 10,
  totalElements: 2,
  totalPages: 1,
  content: [studentOne, studentTwo],
}

const attemptDetail: TeacherQuizAttemptDetail = {
  attemptId: 101,
  lessonId: 9,
  studentId: 5,
  studentFullName: 'Nguyễn Văn A',
  studentEmail: 'a@example.com',
  attemptNumber: 1,
  submittedAt: '2026-12-18T08:30:00Z',
  durationSeconds: 135,
  scorePercent: 50,
  passed: false,
  earnedXp: 5,
  answers: [
    {
      questionId: 1001,
      type: 'MULTIPLE_CHOICE',
      questionText: 'Chọn đáp án đúng',
      answerText: null,
      selectedOptionId: 11,
      selectedOptionText: 'Option A',
      correct: false,
      scorePercent: 0,
      earnedXp: 0,
      feedback: 'Hãy xem lại thì hiện tại đơn.',
      correctAnswer: null,
      correctOptionId: 12,
      correctOptionText: 'Option B',
      explanation: 'Đáp án B đúng vì...',
    },
    {
      questionId: 1002,
      type: 'SHORT_ANSWER',
      questionText: 'Viết từ xin chào',
      answerText: 'hello',
      selectedOptionId: null,
      selectedOptionText: null,
      correct: true,
      scorePercent: 100,
      earnedXp: 10,
      feedback: 'Tốt lắm',
      correctAnswer: 'hello',
      correctOptionId: null,
      correctOptionText: null,
      explanation: null,
    },
  ],
}

function renderSection(
  props: {
    revisionId?: number | null
    courseName?: string | null
    lessonTitle?: string | null
  } = {},
) {
  return render(<LessonAttemptAnalyticsPanel courseId={3} lessonId={9} {...props} />)
}

beforeEach(() => {
  mockedGetAttempts.mockReset()
  mockedGetDetail.mockReset()
  mockedGetAttempts.mockResolvedValue(pageResponse(basePage))
  mockedGetDetail.mockResolvedValue(detailResponse(attemptDetail))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('LessonAttemptAnalyticsPanel', () => {
  it('renders totals, compact student groups, attempt rows, and hides filters by default', async () => {
    renderSection()

    expect(await screen.findByText('2 học viên · 2 lượt làm')).toBeInTheDocument()
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument()
    expect(screen.getByText('a@example.com')).toBeInTheDocument()
    expect(screen.getByText('Trần Thị B')).toBeInTheDocument()
    expect(screen.getByText('b@example.com')).toBeInTheDocument()
    expect(screen.getAllByText('Số lần làm')).toHaveLength(2)
    expect(screen.getAllByText('Điểm cao nhất')).toHaveLength(2)
    expect(screen.getAllByText('Kết quả mới nhất')).toHaveLength(2)
    expect(screen.getByPlaceholderText('Tìm theo tên hoặc email học viên')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tìm kiếm' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Xem chi tiết' })).toHaveLength(2)
    expect(screen.getByText('Lần 1')).toBeInTheDocument()
    expect(screen.getByText('Lần 2')).toBeInTheDocument()
    expect(screen.getByText('15:30 18/12/2026')).toBeInTheDocument()
    expect(screen.getByText('02:15')).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByText('+20 XP')).toBeInTheDocument()
    expect(screen.getAllByText('Đạt').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Chưa đạt').length).toBeGreaterThan(0)
    expect(screen.getByText(/theo bộ lọc hiện tại/)).toBeInTheDocument()
    expect(screen.queryByText('Chọn đáp án đúng')).not.toBeInTheDocument()
    expect(mockedGetAttempts).toHaveBeenCalledWith(3, 9, { page: 0, size: 10 })
    expect(mockedGetDetail).not.toHaveBeenCalled()

    const filterButton = screen.getByRole('button', { name: 'Bộ lọc' })
    expect(filterButton).toHaveAttribute('aria-expanded', 'false')
    expect(filterButton).not.toHaveAttribute('aria-controls')
    expect(screen.queryByLabelText('Từ ngày')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Đến ngày')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Kết quả')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hôm nay' })).not.toBeInTheDocument()

    fireEvent.click(filterButton)
    expect(filterButton).toHaveAttribute('aria-expanded', 'true')
    expect(filterButton).toHaveAttribute('aria-controls', 'lesson-attempt-filters')
    expect(screen.getByLabelText('Từ ngày')).toBeInTheDocument()
    expect(screen.getByLabelText('Đến ngày')).toBeInTheDocument()
    expect(screen.getByLabelText('Kết quả')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Tất cả kết quả' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hôm nay' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tháng này' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xóa lọc' })).toBeInTheDocument()
  })

  it('shows each student latest score alongside the latest result badge', async () => {
    mockedGetAttempts.mockResolvedValue(
      pageResponse({
        ...basePage,
        totalElements: 1,
        totalAttempts: 1,
        content: [
          {
            ...studentOne,
            bestScorePercent: 95,
            latestScorePercent: 55,
            latestPassed: false,
          },
        ],
      }),
    )

    renderSection()
    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument()
    expect(screen.getByText('Kết quả mới nhất')).toBeInTheDocument()
    expect(screen.getByText('55%')).toBeInTheDocument()
    expect(screen.getByText('95%')).toBeInTheDocument()
    expect(screen.getAllByText('Chưa đạt').length).toBeGreaterThan(0)
  })

  it('shows an active filter indicator and clears filters', async () => {
    mockedGetAttempts.mockImplementation(
      async (_courseId, _lessonId, params) =>
        ({
          data: { ...basePage, page: params?.page ?? 0, totalPages: 2 },
        }) as never,
    )

    renderSection()
    await screen.findByText('2 học viên · 2 lượt làm')
    expect(screen.getByRole('button', { name: /^Bộ lọc$/ })).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Tìm theo tên hoặc email học viên'), {
      target: { value: ' an ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, {
        page: 0,
        size: 10,
        q: 'an',
      }),
    )
    expect(screen.getByRole('button', { name: /Bộ lọc/ })).toHaveAccessibleName(/Bộ lọc\s*1/)

    fireEvent.click(screen.getByRole('button', { name: /Bộ lọc/ }))
    fireEvent.change(screen.getByLabelText('Kết quả'), { target: { value: 'FAILED' } })
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, {
        page: 0,
        size: 10,
        q: 'an',
        result: 'FAILED',
      }),
    )
    expect(screen.getByRole('button', { name: /Bộ lọc/ })).toHaveAccessibleName(/Bộ lọc\s*2/)

    fireEvent.click(screen.getByRole('button', { name: 'Xóa lọc' }))
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, { page: 0, size: 10 }),
    )
    expect(screen.getByPlaceholderText('Tìm theo tên hoặc email học viên')).toHaveValue('')
    expect(screen.getByLabelText('Từ ngày')).toHaveValue('')
    expect(screen.getByLabelText('Đến ngày')).toHaveValue('')
    expect(screen.getByLabelText('Kết quả')).toHaveValue('ALL')
    expect(screen.getByRole('button', { name: /^Bộ lọc$/ })).toBeInTheDocument()
  })

  it('calls the API with search, HCM dates, result filter, validates range, resets page, and clears filters', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-18T08:30:00Z'))
    mockedGetAttempts.mockImplementation(
      async (_courseId, _lessonId, params) =>
        ({
          data: { ...basePage, page: params?.page ?? 0, totalPages: 2 },
        }) as never,
    )

    renderSection()
    await screen.findByText('2 học viên · 2 lượt làm')
    expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, { page: 0, size: 10 })

    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))

    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }))
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, { page: 1, size: 10 }),
    )

    fireEvent.change(screen.getByPlaceholderText('Tìm theo tên hoặc email học viên'), {
      target: { value: ' an ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, {
        page: 0,
        size: 10,
        q: 'an',
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Hôm nay' }))
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, {
        page: 0,
        size: 10,
        q: 'an',
        from: '2026-12-18',
        to: '2026-12-18',
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Tháng này' }))
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, {
        page: 0,
        size: 10,
        q: 'an',
        from: '2026-12-01',
        to: '2026-12-31',
      }),
    )

    fireEvent.change(screen.getByLabelText('Kết quả'), { target: { value: 'PASSED' } })
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, {
        page: 0,
        size: 10,
        q: 'an',
        from: '2026-12-01',
        to: '2026-12-31',
        result: 'PASSED',
      }),
    )

    const callsBeforeInvalid = mockedGetAttempts.mock.calls.length
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2027-01-05' } })
    expect(await screen.findByText('Từ ngày không được sau Đến ngày.')).toBeInTheDocument()
    expect(mockedGetAttempts).toHaveBeenCalledTimes(callsBeforeInvalid)
    expect(screen.queryByText('Nguyễn Văn A')).not.toBeInTheDocument()
    expect(screen.queryByText(/theo bộ lọc hiện tại/)).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Xóa lọc' }))
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, { page: 0, size: 10 }),
    )
    expect(screen.queryByText('Từ ngày không được sau Đến ngày.')).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('Tìm theo tên hoặc email học viên')).toHaveValue('')
    expect(screen.getByLabelText('Từ ngày')).toHaveValue('')
    expect(screen.getByLabelText('Đến ngày')).toHaveValue('')
    expect(screen.getByLabelText('Kết quả')).toHaveValue('ALL')
  })

  it('shows only the validation alert and no skeleton when the range is invalid initially', async () => {
    mockedGetAttempts.mockReturnValue(new Promise(() => {}))

    renderSection()
    await waitFor(() => expect(mockedGetAttempts).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-12-20' } })
    await waitFor(() => expect(mockedGetAttempts).toHaveBeenCalledTimes(2))
    const callsBeforeInvalidRange = mockedGetAttempts.mock.calls.length
    fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-12-18' } })

    expect(await screen.findByText('Từ ngày không được sau Đến ngày.')).toBeInTheDocument()
    expect(mockedGetAttempts).toHaveBeenCalledTimes(callsBeforeInvalidRange)
    expect(document.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument()
    expect(screen.queryByText(/học viên ·/)).not.toBeInTheDocument()
    expect(screen.queryByText('Không thể tải dữ liệu làm bài kiểm tra.')).not.toBeInTheDocument()
  })

  it('fetches attempt detail lazily into a sheet and caches it across close and reopen', async () => {
    renderSection()
    await screen.findByText('Nguyễn Văn A')

    expect(mockedGetDetail).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: 'Xem chi tiết' })[0])
    await waitFor(() => expect(mockedGetDetail).toHaveBeenCalledWith(101))
    expect(mockedGetDetail).toHaveBeenCalledTimes(1)

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveClass('flex', 'flex-col', 'overflow-hidden')
    expect(dialog.querySelector('[data-slot="sheet-header"]')).toHaveClass('shrink-0')
    expect(dialog.querySelector('.overflow-y-auto')).toHaveClass('flex-1')
    expect(within(dialog).getByRole('heading', { name: /Lần 1/ })).toBeInTheDocument()
    expect(within(dialog).getByText(/Nguyễn Văn A/)).toBeInTheDocument()
    expect(within(dialog).getByText('Bài học #9 · a@example.com')).toBeInTheDocument()
    expect(within(dialog).getByText('15:30 18/12/2026')).toBeInTheDocument()
    expect(within(dialog).getByText('02:15')).toBeInTheDocument()
    expect(within(dialog).getByText('50%')).toBeInTheDocument()
    expect(within(dialog).getAllByText('Chưa đạt').length).toBeGreaterThan(0)
    expect(within(dialog).getByText('+5 XP')).toBeInTheDocument()

    expect(await within(dialog).findByText('Chọn đáp án đúng')).toBeInTheDocument()
    expect(within(dialog).getByText('Trắc nghiệm một đáp án')).toBeInTheDocument()
    expect(within(dialog).getByText('Option A')).toBeInTheDocument()
    expect(within(dialog).getByText('Chưa đúng')).toBeInTheDocument()
    expect(within(dialog).getByText('Option B')).toBeInTheDocument()
    expect(within(dialog).getByText('Đáp án B đúng vì...')).toBeInTheDocument()
    expect(within(dialog).getByText('Hãy xem lại thì hiện tại đơn.')).toBeInTheDocument()
    expect(within(dialog).getByText('Viết từ xin chào')).toBeInTheDocument()
    expect(within(dialog).getAllByText('hello').length).toBeGreaterThan(0)
    expect(within(dialog).getByText('Đúng')).toBeInTheDocument()
    expect(within(dialog).getByText('Tốt lắm')).toBeInTheDocument()
    expect(within(dialog).getByText('100%')).toBeInTheDocument()
    expect(screen.getByText('Trần Thị B')).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: 'Xem chi tiết' })[0])
    const reopenedDialog = await screen.findByRole('dialog')
    expect(await within(reopenedDialog).findByText('Chọn đáp án đúng')).toBeInTheDocument()
    expect(mockedGetDetail).toHaveBeenCalledTimes(1)
  })

  it('shows course and lesson context in the sheet description when provided', async () => {
    renderSection({ courseName: 'Course Three', lessonTitle: 'Lesson 9' })
    await screen.findByText('Nguyễn Văn A')

    fireEvent.click(screen.getAllByRole('button', { name: 'Xem chi tiết' })[0])
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Course Three · Lesson 9 · a@example.com')).toBeInTheDocument()
  })

  it('clears the open sheet and detail cache when context props change', async () => {
    const { rerender } = renderSection()
    await screen.findByText('Nguyễn Văn A')

    fireEvent.click(screen.getAllByRole('button', { name: 'Xem chi tiết' })[0])
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Chọn đáp án đúng')).toBeInTheDocument()
    expect(mockedGetDetail).toHaveBeenCalledTimes(1)

    rerender(<LessonAttemptAnalyticsPanel courseId={3} lessonId={10} />)
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 10, { page: 0, size: 10 }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedGetDetail).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getAllByRole('button', { name: 'Xem chi tiết' })[0])
    await waitFor(() => expect(mockedGetDetail).toHaveBeenCalledTimes(2))
  })

  it('shows a detail error in the sheet and retries successfully', async () => {
    mockedGetDetail
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(detailResponse(attemptDetail))

    renderSection()
    await screen.findByText('Nguyễn Văn A')

    fireEvent.click(screen.getAllByRole('button', { name: 'Xem chi tiết' })[0])
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Không thể tải câu trả lời.')).toBeInTheDocument()
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument()
    expect(screen.getByText('Trần Thị B')).toBeInTheDocument()
    expect(mockedGetDetail).toHaveBeenCalledTimes(1)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Thử lại' }))
    expect(await within(dialog).findByText('Chọn đáp án đúng')).toBeInTheDocument()
    expect(mockedGetDetail).toHaveBeenCalledTimes(2)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument()
  })

  it('requests the next page and updates pagination controls', async () => {
    const secondPage: TeacherLessonAttemptsPage = {
      ...basePage,
      page: 1,
      totalPages: 2,
      content: [
        {
          ...studentOne,
          fullName: 'Học viên trang hai',
          email: 'page2@example.com',
        },
      ],
    }
    mockedGetAttempts
      .mockResolvedValueOnce(pageResponse({ ...basePage, totalPages: 2 }))
      .mockResolvedValueOnce(pageResponse(secondPage))

    renderSection()
    await screen.findByText('Nguyễn Văn A')
    expect(screen.getByText('Trang 1 / 2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }))
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, { page: 1, size: 10 }),
    )
    expect(await screen.findByText('Học viên trang hai')).toBeInTheDocument()
    expect(screen.getByText('Trang 2 / 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeEnabled()
  })

  it('renders the empty state when the lesson has no attempts', async () => {
    mockedGetAttempts.mockResolvedValue(
      pageResponse({
        lessonId: 9,
        totalAttempts: 0,
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        content: [],
      }),
    )

    renderSection()
    expect(
      await screen.findByText('Chưa có học viên nào làm bài kiểm tra này.'),
    ).toBeInTheDocument()
    expect(screen.getByText('0 học viên · 0 lượt làm')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Tìm theo tên hoặc email học viên')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bộ lọc' })).toBeInTheDocument()
  })

  it('renders the no-filter-match state when filters produce no results', async () => {
    mockedGetAttempts.mockResolvedValue(
      pageResponse({
        lessonId: 9,
        totalAttempts: 0,
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        content: [],
      }),
    )

    renderSection()
    expect(
      await screen.findByText('Chưa có học viên nào làm bài kiểm tra này.'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc' }))
    fireEvent.change(screen.getByLabelText('Kết quả'), { target: { value: 'FAILED' } })
    await waitFor(() =>
      expect(mockedGetAttempts).toHaveBeenLastCalledWith(3, 9, {
        page: 0,
        size: 10,
        result: 'FAILED',
      }),
    )
    expect(
      await screen.findByText('Không tìm thấy lượt làm phù hợp với bộ lọc.'),
    ).toBeInTheDocument()
  })

  it('shows a list error with retry', async () => {
    mockedGetAttempts
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(pageResponse(basePage))

    renderSection()
    expect(
      await screen.findByText('Không thể tải dữ liệu làm bài kiểm tra.'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument()
    expect(mockedGetAttempts).toHaveBeenCalledTimes(2)
  })

  it('passes revisionId to the analytics API when provided', async () => {
    renderSection({ revisionId: 21 })
    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument()
    expect(mockedGetAttempts).toHaveBeenCalledWith(3, 9, {
      revisionId: 21,
      page: 0,
      size: 10,
    })
  })
})
