import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminContentReviewPage } from './AdminContentReviewPage'
import {
  approveCourseCoverReview,
  approveCourseVisibilityRequest,
  approveReviewCourse,
  getAdminContentPendingCounts,
  getCourseCoverReview,
  getReviewCourse,
  listPendingCourseCoverReviews,
  listPendingCourseVisibilityRequests,
  listPendingReviewCourses,
  rejectCourseCoverReview,
  rejectCourseVisibilityRequest,
  rejectReviewCourse,
} from '../../../lib/api/adminReviewApi'
import type {
  AdminCourseCoverReviewDetail,
  AdminCourseCoverReviewSummary,
  AdminCourseVisibilityRequest,
  AdminReviewCourseDetail,
  AdminReviewCourseSummary,
} from '../../../lib/api/types'

vi.mock('../../../lib/api/adminReviewApi', () => ({
  listPendingReviewCourses: vi.fn(),
  getReviewCourse: vi.fn(),
  approveReviewCourse: vi.fn(),
  rejectReviewCourse: vi.fn(),
  listPendingCourseCoverReviews: vi.fn(),
  getCourseCoverReview: vi.fn(),
  approveCourseCoverReview: vi.fn(),
  rejectCourseCoverReview: vi.fn(),
  listPendingCourseVisibilityRequests: vi.fn(),
  approveCourseVisibilityRequest: vi.fn(),
  rejectCourseVisibilityRequest: vi.fn(),
  getAdminContentPendingCounts: vi.fn(),
}))

const mockedList = vi.mocked(listPendingReviewCourses)
const mockedDetail = vi.mocked(getReviewCourse)
const mockedApprove = vi.mocked(approveReviewCourse)
const mockedReject = vi.mocked(rejectReviewCourse)
const mockedCoverList = vi.mocked(listPendingCourseCoverReviews)
const mockedCoverDetail = vi.mocked(getCourseCoverReview)
const mockedCoverApprove = vi.mocked(approveCourseCoverReview)
const mockedCoverReject = vi.mocked(rejectCourseCoverReview)
const mockedVisibilityList = vi.mocked(listPendingCourseVisibilityRequests)
const mockedVisibilityApprove = vi.mocked(approveCourseVisibilityRequest)
const mockedVisibilityReject = vi.mocked(rejectCourseVisibilityRequest)
const mockedPendingCounts = vi.mocked(getAdminContentPendingCounts)

function makeSummary(overrides: Partial<AdminReviewCourseSummary> = {}): AdminReviewCourseSummary {
  return {
    id: 1,
    name: 'Khoa hoc A1 co ban',
    description: null,
    type: 'COMPREHENSIVE',
    level: 'A1',
    status: 'PENDING_REVIEW',
    teacherId: 10,
    teacherName: 'Nguyen Van A',
    teacherEmail: 'a@example.com',
    topicCount: 2,
    lessonCount: 3,
    questionCount: 5,
    updatedAt: '2026-01-01T00:00:00Z',
    revisionId: null,
    revisionNumber: 1,
    pricingType: 'FREE',
    priceAmountVnd: null,
    proposedPriceAmountVnd: null,
    priceStatus: 'NONE',
    ...overrides,
  }
}

function makeDetail(overrides: Partial<AdminReviewCourseDetail> = {}): AdminReviewCourseDetail {
  return {
    id: 1,
    name: 'Khoa hoc A1 co ban',
    description: 'Mo ta khoa hoc',
    type: 'COMPREHENSIVE',
    level: 'A2',
    orderIndex: 0,
    status: 'PENDING_REVIEW',
    rejectionReason: null,
    teacherId: 10,
    teacherName: 'Nguyen Van A',
    teacherEmail: 'a@example.com',
    reviewedByAdminId: null,
    reviewedAt: null,
    publishedAt: null,
    updatedAt: '2026-01-01T00:00:00Z',
    revisionId: null,
    revisionNumber: 1,
    pricingType: 'PAID',
    priceAmountVnd: 100000,
    proposedPriceAmountVnd: 199000,
    priceStatus: 'PENDING_REVIEW',
    currentCoverImageUrl: null,
    proposedCoverImageUrl: null,
    topics: [],
    ...overrides,
  }
}

function apiList(data: AdminReviewCourseSummary[]) {
  return { data } as Awaited<ReturnType<typeof listPendingReviewCourses>>
}

function apiDetail(data: AdminReviewCourseDetail) {
  return { data } as Awaited<ReturnType<typeof getReviewCourse>>
}

function makeCoverSummary(overrides: Partial<AdminCourseCoverReviewSummary> = {}): AdminCourseCoverReviewSummary {
  return {
    id: 21,
    courseId: 7,
    courseName: 'Khoa hoc co anh moi',
    teacherId: 10,
    teacherName: 'Nguyen Van A',
    teacherEmail: 'a@example.com',
    currentCoverImageUrl: 'https://example.test/old.jpg',
    proposedCoverImageUrl: 'https://example.test/new.jpg',
    submittedAt: '2026-01-02T00:00:00Z',
    ...overrides,
  }
}

function makeCoverDetail(overrides: Partial<AdminCourseCoverReviewDetail> = {}): AdminCourseCoverReviewDetail {
  return {
    ...makeCoverSummary(),
    status: 'PENDING_REVIEW',
    rejectionReason: null,
    reviewedAt: null,
    ...overrides,
  }
}

function apiCoverList(
  content: AdminCourseCoverReviewSummary[],
  nextCursor: string | null = null,
) {
  return {
    data: { content, nextCursor, hasNext: nextCursor !== null, size: content.length },
  } as Awaited<ReturnType<typeof listPendingCourseCoverReviews>>
}

function apiCoverDetail(data: AdminCourseCoverReviewDetail) {
  return { data } as Awaited<ReturnType<typeof getCourseCoverReview>>
}

function makeVisibilityRequest(
  overrides: Partial<AdminCourseVisibilityRequest> = {},
): AdminCourseVisibilityRequest {
  return {
    id: 31,
    courseId: 7,
    courseName: 'Khoa hoc an tam',
    courseDescription: 'Mo ta khoa hoc',
    courseLevel: 'B2',
    courseType: 'GRAMMAR',
    pricingType: 'PAID',
    priceAmountVnd: 150000,
    courseStatus: 'APPROVED',
    publishedAt: '2026-01-01T00:00:00Z',
    teacherId: 10,
    teacherName: 'Nguyen Van A',
    teacherEmail: 'a@example.com',
    type: 'HIDE',
    status: 'PENDING',
    reason: 'Can an khoa hoc tam thoi',
    decisionReason: null,
    requestedAt: '2026-01-03T08:00:00Z',
    decidedAt: null,
    decidedByName: null,
    ...overrides,
  }
}

function apiVisibilityList(data: AdminCourseVisibilityRequest[]) {
  return { data } as Awaited<ReturnType<typeof listPendingCourseVisibilityRequests>>
}

function apiPendingCounts(counts: { courses: number; covers: number; visibilityRequests: number }) {
  return { data: counts } as Awaited<ReturnType<typeof getAdminContentPendingCounts>>
}

function apiVisibilityDecision(data: AdminCourseVisibilityRequest) {
  return { data } as Awaited<ReturnType<typeof approveCourseVisibilityRequest>>
}

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminContentReviewPage />
    </MemoryRouter>,
  )
}

function makeQuestion(overrides: Partial<AdminReviewCourseDetail['topics'][number]['lessons'][number]['questions'][number]> = {}) {
  return {
    id: 101,
    type: 'MULTIPLE_CHOICE',
    questionText: 'Cau hoi chi tiet mot',
    explanation: 'Giai thich chi tiet mot',
    correctAnswer: 'Dap an A',
    knowledgePoint: 'Kien thuc mot',
    orderIndex: 0,
    difficulty: 'EASY',
    xpReward: 5,
    status: 'PENDING_REVIEW',
    rejectionReason: null,
    reviewedByAdminId: null,
    reviewedAt: null,
    options: [
      { id: 1001, optionText: 'Lua chon A', correct: true, orderIndex: 0 },
      { id: 1002, optionText: 'Lua chon B', correct: false, orderIndex: 1 },
    ],
    ...overrides,
  } as AdminReviewCourseDetail['topics'][number]['lessons'][number]['questions'][number]
}

function makeLesson(overrides: Partial<AdminReviewCourseDetail['topics'][number]['lessons'][number]> = {}) {
  return {
    id: 11,
    title: 'Bai hoc mot',
    description: 'Mo ta bai hoc mot',
    content: 'Noi dung chi tiet bai hoc mot',
    audioUrl: null,
    audioPublicId: null,
    skillType: 'GRAMMAR',
    orderIndex: 0,
    xpReward: 10,
    placementTest: false,
    status: 'PENDING_REVIEW',
    rejectionReason: null,
    reviewedByAdminId: null,
    reviewedAt: null,
    publishedAt: null,
    questions: [makeQuestion()],
    ...overrides,
  } as AdminReviewCourseDetail['topics'][number]['lessons'][number]
}

function makeTopic(overrides: Partial<AdminReviewCourseDetail['topics'][number]> = {}) {
  return {
    id: 1,
    name: 'Chu de mot',
    description: 'Mo ta chu de mot',
    orderIndex: 0,
    lessons: [makeLesson()],
    ...overrides,
  } as AdminReviewCourseDetail['topics'][number]
}

describe('AdminContentReviewPage shadcn sync', () => {
  beforeEach(() => {
    mockedList.mockReset()
    mockedDetail.mockReset()
    mockedApprove.mockReset()
    mockedReject.mockReset()
    mockedCoverList.mockReset()
    mockedCoverDetail.mockReset()
    mockedCoverApprove.mockReset()
    mockedCoverReject.mockReset()
    mockedVisibilityList.mockReset()
    mockedVisibilityApprove.mockReset()
    mockedVisibilityReject.mockReset()
    mockedPendingCounts.mockReset()
    mockedPendingCounts.mockResolvedValue(apiPendingCounts({ courses: 0, covers: 0, visibilityRequests: 0 }))
    mockedApprove.mockResolvedValue(apiDetail(makeDetail()) as never)
    mockedReject.mockResolvedValue(apiDetail(makeDetail()) as never)
    mockedCoverApprove.mockResolvedValue(apiCoverDetail(makeCoverDetail({ status: 'APPROVED' })))
    mockedCoverReject.mockResolvedValue(apiCoverDetail(makeCoverDetail({ status: 'REJECTED' })))
    mockedVisibilityApprove.mockResolvedValue(apiVisibilityDecision(makeVisibilityRequest({ status: 'APPROVED' })))
    mockedVisibilityReject.mockResolvedValue(apiVisibilityDecision(makeVisibilityRequest({ status: 'REJECTED' })))
  })

  it('shows pending counts only on queue buttons with requests', async () => {
    mockedList.mockResolvedValue(apiList([]))
    mockedPendingCounts.mockResolvedValue(apiPendingCounts({ courses: 2, covers: 0, visibilityRequests: 3 }))

    renderPage()

    expect(await screen.findByRole('button', { name: /Khóa học.*2/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kiểm duyệt ảnh bìa' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Yêu cầu ẩn\/hiện khóa học.*3/ })).toBeInTheDocument()
  })

  it('shows the cover review count when covers are pending', async () => {
    mockedList.mockResolvedValue(apiList([]))
    mockedPendingCounts.mockResolvedValue(apiPendingCounts({ courses: 0, covers: 1, visibilityRequests: 0 }))

    renderPage()

    expect(await screen.findByRole('button', { name: /Kiểm duyệt ảnh bìa.*1/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Khóa học' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yêu cầu ẩn/hiện khóa học' })).toBeInTheDocument()
  })

  it('refreshes pending counts after a moderation decision', async () => {
    mockedList
      .mockResolvedValueOnce(apiList([makeSummary({ id: 1, name: 'Khoa hoc A1 co ban' })]))
      .mockResolvedValueOnce(apiList([]))
    mockedDetail.mockResolvedValue(apiDetail(makeDetail({ id: 1, name: 'Khoa hoc A1 co ban' })))
    mockedPendingCounts
      .mockResolvedValueOnce(apiPendingCounts({ courses: 1, covers: 0, visibilityRequests: 0 }))
      .mockResolvedValueOnce(apiPendingCounts({ courses: 0, covers: 0, visibilityRequests: 0 }))

    renderPage()

    await screen.findByRole('heading', { name: 'Khoa hoc A1 co ban' })
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt khóa học' }))
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: /^Duyệt$/ }))

    await waitFor(() => expect(mockedPendingCounts).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('button', { name: 'Khóa học' })).toBeInTheDocument()
  })

  it('shows shadcn skeletons while loading the pending list', () => {
    mockedList.mockReturnValue(new Promise(() => {}) as never)

    renderPage()

    expect(document.querySelector('[data-slot="skeleton"]')).not.toBeNull()
  })

  it('shows a shadcn error alert when the pending list request fails', async () => {
    mockedList.mockRejectedValue(new Error('boom'))

    renderPage()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveAttribute('data-slot', 'alert')
    expect(within(alert).getByText('Không thể tải khóa học chờ duyệt.')).toBeInTheDocument()
  })

  it('renders a breadcrumb for the review page', async () => {
    mockedList.mockResolvedValue(apiList([]))

    renderPage()

    await waitFor(() => expect(mockedList).toHaveBeenCalled())
    expect(await screen.findByText('Không có khóa học nào đang chờ duyệt.')).toBeInTheDocument()
    const nav = document.querySelector('nav[aria-label="breadcrumb"]')
    expect(nav).not.toBeNull()
    expect(within(nav as HTMLElement).getByText('Kiểm duyệt nội dung')).toBeInTheDocument()
  })

  it('renders pending courses with sticky header and badges, and loads detail on click', async () => {
    const first = makeSummary({ id: 1, name: 'Khoa hoc mot', pricingType: 'FREE' })
    const second = makeSummary({
      id: 2,
      name: 'Khoa hoc hai',
      pricingType: 'PAID',
      proposedPriceAmountVnd: 199000,
    })
    mockedList.mockResolvedValue(apiList([first, second]))
    mockedDetail.mockResolvedValue(apiDetail(makeDetail({ id: 1, name: 'Khoa hoc mot' })))

    renderPage()

    expect(await screen.findByRole('button', { name: /Khoa hoc mot/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Khoa hoc hai/ })).toBeInTheDocument()

    // sticky header for the pending list
    expect(document.querySelector('.sticky')).not.toBeNull()
    expect(screen.getByText('Khóa học chờ duyệt')).toBeInTheDocument()

    // badges for pricing
    expect(document.querySelector('[data-slot="badge"]')).not.toBeNull()
    expect(screen.getByText('Miễn phí')).toBeInTheDocument()
    expect(screen.getAllByText('Trả phí').length).toBeGreaterThanOrEqual(1)

    // click second course loads its detail
    mockedDetail.mockResolvedValue(apiDetail(makeDetail({ id: 2, name: 'Khoa hoc hai' })))
    fireEvent.click(screen.getByRole('button', { name: /Khoa hoc hai/ }))

    await waitFor(() => expect(mockedDetail).toHaveBeenCalledWith(2))
    expect(await screen.findByRole('heading', { name: 'Khoa hoc hai' })).toBeInTheDocument()
  })

  it('keeps the pricing block visible in the detail view', async () => {
    mockedList.mockResolvedValue(apiList([makeSummary()]))
    mockedDetail.mockResolvedValue(
      apiDetail(
        makeDetail({
          pricingType: 'PAID',
          priceAmountVnd: 100000,
          proposedPriceAmountVnd: 199000,
        }),
      ),
    )

    renderPage()

    expect(await screen.findByText('Thông tin giá')).toBeInTheDocument()
    expect(screen.getByText('Giá hiện tại')).toBeInTheDocument()
    expect(screen.getByText('Giá đề xuất')).toBeInTheDocument()
    expect(screen.getByText('Trạng thái giá')).toBeInTheDocument()
  })

  it('distinguishes the current approved cover from a revision cover proposal', async () => {
    mockedList.mockResolvedValue(apiList([makeSummary()]))
    mockedDetail.mockResolvedValue(apiDetail(Object.assign(makeDetail(), {
      currentCoverImageUrl: 'https://example.test/current.jpg',
      proposedCoverImageUrl: 'https://example.test/proposed.jpg',
    }) as AdminReviewCourseDetail))

    renderPage()

    expect(await screen.findByRole('img', { name: 'Ảnh bìa khóa học hiện tại cho Khoa hoc A1 co ban' }))
      .toHaveAttribute('src', 'https://example.test/current.jpg')
    expect(screen.getByRole('img', { name: 'Ảnh bìa đề xuất cho Khoa hoc A1 co ban' }))
      .toHaveAttribute('src', 'https://example.test/proposed.jpg')
  })

  it('provides a separate route section for standalone cover reviews', async () => {
    mockedList.mockResolvedValue(apiList([]))
    mockedCoverList.mockResolvedValue(apiCoverList([makeCoverSummary()]))
    mockedCoverDetail.mockResolvedValue(apiCoverDetail(makeCoverDetail()))

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Kiểm duyệt ảnh bìa' }))

    expect(await screen.findByRole('heading', { name: 'Ảnh bìa khóa học chờ duyệt' })).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Ảnh bìa đề xuất cho Khoa hoc co anh moi' }))
      .toHaveAttribute('src', 'https://example.test/new.jpg')
    expect(screen.getByRole('img', { name: 'Ảnh bìa khóa học hiện tại cho Khoa hoc co anh moi' }))
      .toHaveAttribute('src', 'https://example.test/old.jpg')
  })

  it('loads additional cover proposals using the server cursor', async () => {
    mockedList.mockResolvedValue(apiList([]))
    mockedCoverList
      .mockResolvedValueOnce({
        ...apiCoverList([makeCoverSummary()], 'next-page'),
      })
      .mockResolvedValueOnce({
        ...apiCoverList([makeCoverSummary({ id: 22, courseName: 'Khoa hoc tiep theo' })]),
      })
    mockedCoverDetail.mockResolvedValue(apiCoverDetail(makeCoverDetail()))

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Kiểm duyệt ảnh bìa' }))
    expect(await screen.findByRole('button', { name: /Khoa hoc co anh moi/ })).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Tải thêm ảnh bìa' }))

    expect(await screen.findByRole('button', { name: /Khoa hoc tiep theo/ })).toBeInTheDocument()
    expect(mockedCoverList).toHaveBeenNthCalledWith(2, { cursor: 'next-page' })
  })

  it('requires a rejection reason and submits the cover review decision', async () => {
    mockedList.mockResolvedValue(apiList([]))
    mockedCoverList.mockResolvedValue(apiCoverList([makeCoverSummary()]))
    mockedCoverDetail.mockResolvedValue(apiCoverDetail(makeCoverDetail()))

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Kiểm duyệt ảnh bìa' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Từ chối ảnh bìa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))

    expect(await screen.findByText('Vui lòng nhập lý do từ chối.')).toBeInTheDocument()
    expect(mockedCoverReject).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Lý do từ chối ảnh bìa'), { target: { value: 'Ảnh không phù hợp' } })
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))

    await waitFor(() => expect(mockedCoverReject).toHaveBeenCalledWith(21, { reason: 'Ảnh không phù hợp' }))
  })

  it('opens an AlertDialog naming the course for approve and confirms via approve API without window.confirm', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm')
    mockedList.mockResolvedValue(apiList([makeSummary({ id: 1, name: 'Khoa hoc A1 co ban' })]))
    mockedDetail.mockResolvedValue(apiDetail(makeDetail({ id: 1, name: 'Khoa hoc A1 co ban' })))

    renderPage()

    await screen.findByRole('heading', { name: 'Khoa hoc A1 co ban' })
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt khóa học' }))

    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Khoa hoc A1 co ban')).toBeInTheDocument()
    expect(confirmSpy).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: /^Duyệt$/ }))

    expect(mockedApprove).toHaveBeenCalledTimes(1)
    expect(mockedApprove).toHaveBeenCalledWith(1)
    await waitFor(() => expect(mockedList.mock.calls.length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    confirmSpy.mockRestore()
  })

  it('keeps the approve dialog open with loading state and shows the error inside the dialog on failure', async () => {
    let reject!: (reason?: unknown) => void
    const pending = new Promise<never>((_, rej) => {
      reject = rej
    })
    mockedList.mockResolvedValue(apiList([makeSummary({ id: 1, name: 'Khoa hoc A1 co ban' })]))
    mockedDetail.mockResolvedValue(apiDetail(makeDetail({ id: 1, name: 'Khoa hoc A1 co ban' })))
    mockedApprove.mockReturnValue(pending as never)

    renderPage()

    await screen.findByRole('heading', { name: 'Khoa hoc A1 co ban' })
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt khóa học' }))

    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: /^Duyệt$/ }))

    await waitFor(() => expect(mockedApprove).toHaveBeenCalledWith(1))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    reject({ isAxiosError: true, response: { data: { message: 'duyet that bai' } } })
    const alert = await within(screen.getByRole('alertdialog')).findByRole('alert')
    expect(within(alert).getByText('duyet that bai')).toBeInTheDocument()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('keeps the reject form working with validation and calls reject API', async () => {
    mockedList.mockResolvedValue(apiList([makeSummary({ id: 1, name: 'Khoa hoc A1 co ban' })]))
    mockedDetail.mockResolvedValue(apiDetail(makeDetail({ id: 1, name: 'Khoa hoc A1 co ban' })))

    renderPage()

    await screen.findByRole('heading', { name: 'Khoa hoc A1 co ban' })

    fireEvent.click(screen.getByRole('button', { name: 'Từ chối' }))
    const reasonInput = await screen.findByLabelText(/Lý do từ chối/)
    expect(reasonInput).toBeInTheDocument()

    // empty reason shows validation and does not call API
    fireEvent.click(screen.getByRole('button', { name: 'Từ chối khóa học' }))
    expect(await screen.findByText('Vui lòng nhập lý do từ chối.')).toBeInTheDocument()
    expect(mockedReject).not.toHaveBeenCalled()

    fireEvent.change(reasonInput, { target: { value: 'Noi dung chua dat' } })
    fireEvent.click(screen.getByRole('button', { name: 'Từ chối khóa học' }))

    await waitFor(() => expect(mockedReject).toHaveBeenCalledWith(1, { reason: 'Noi dung chua dat' }))
    await waitFor(() => expect(mockedList.mock.calls.length).toBeGreaterThanOrEqual(2))
  })

  it('shows a sticky approval panel with both action buttons and hides the reject reason until Từ chối is clicked', async () => {
    mockedList.mockResolvedValue(apiList([makeSummary({ id: 1, name: 'Khoa hoc A1 co ban' })]))
    mockedDetail.mockResolvedValue(apiDetail(makeDetail({ id: 1, name: 'Khoa hoc A1 co ban' })))

    renderPage()

    await screen.findByRole('heading', { name: 'Khoa hoc A1 co ban' })

    const approveButton = screen.getByRole('button', { name: 'Duyệt khóa học' })
    const rejectToggle = screen.getByRole('button', { name: 'Từ chối' })
    expect(approveButton).toBeInTheDocument()
    expect(rejectToggle).toBeInTheDocument()

    // both buttons sit side by side inside a sticky approval panel near the top
    const panel = approveButton.closest('[data-testid="approval-panel"]')
    expect(panel).not.toBeNull()
    expect((panel as HTMLElement).contains(rejectToggle)).toBe(true)
    expect((panel as HTMLElement).className).toMatch(/sticky/)

    // reject reason stays hidden until the toggle is clicked
    expect(screen.queryByLabelText(/Lý do từ chối/)).not.toBeInTheDocument()
    fireEvent.click(rejectToggle)
    expect(await screen.findByLabelText(/Lý do từ chối/)).toBeInTheDocument()

    // validation still applies once the form is open
    fireEvent.click(screen.getByRole('button', { name: 'Từ chối khóa học' }))
    expect(await screen.findByText('Vui lòng nhập lý do từ chối.')).toBeInTheDocument()
    expect(mockedReject).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/Lý do từ chối/), { target: { value: 'Noi dung chua dat' } })
    fireEvent.click(screen.getByRole('button', { name: 'Từ chối khóa học' }))
    await waitFor(() => expect(mockedReject).toHaveBeenCalledWith(1, { reason: 'Noi dung chua dat' }))
  })

  it('renders topics as a collapsed accordion and keeps lesson detail inside a dialog, not inline', async () => {
    mockedList.mockResolvedValue(apiList([makeSummary({ id: 1, name: 'Khoa hoc A1 co ban' })]))
    mockedDetail.mockResolvedValue(
      apiDetail(
        makeDetail({
          id: 1,
          name: 'Khoa hoc A1 co ban',
          topics: [makeTopic()],
        }),
      ),
    )

    renderPage()

    await screen.findByRole('heading', { name: 'Khoa hoc A1 co ban' })

    // topics use a shadcn accordion: collapsed trigger shows the topic name + lesson count
    expect(document.querySelector('[data-slot="accordion"]')).not.toBeNull()
    const topicTrigger = await screen.findByRole('button', { name: /Chu de mot/ })
    expect(topicTrigger).toHaveAttribute('aria-expanded', 'false')

    // lesson rows and long content stay hidden until the topic is expanded
    expect(screen.queryByText('Bai hoc mot')).not.toBeInTheDocument()
    expect(screen.queryByText('Noi dung chi tiet bai hoc mot')).not.toBeInTheDocument()
    expect(screen.queryByText('Cau hoi chi tiet mot')).not.toBeInTheDocument()

    fireEvent.click(topicTrigger)
    await waitFor(() => expect(topicTrigger).toHaveAttribute('aria-expanded', 'true'))

    // compact lesson row appears, but the long detail is still not inline
    expect(await screen.findByText('Bai hoc mot')).toBeInTheDocument()
    expect(screen.queryByText('Noi dung chi tiet bai hoc mot')).not.toBeInTheDocument()
    expect(screen.queryByText(/Cau hoi chi tiet mot/)).not.toBeInTheDocument()

    // full lesson detail opens in a dialog per lesson
    fireEvent.click(screen.getByRole('button', { name: /Xem chi tiết bài học/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Noi dung chi tiet bai hoc mot')).toBeInTheDocument()
    expect(within(dialog).getByText(/Cau hoi chi tiet mot/)).toBeInTheDocument()
    expect(within(dialog).getByText('Giai thich chi tiet mot')).toBeInTheDocument()
  })

  it('shows the new status and disables inapplicable buttons after approve', async () => {
    mockedList.mockResolvedValue(apiList([makeSummary({ id: 1, name: 'Khoa hoc A1 co ban' })]))
    mockedDetail.mockResolvedValue(apiDetail(makeDetail({ id: 1, name: 'Khoa hoc A1 co ban', status: 'PENDING_REVIEW' })))

    renderPage()

    await screen.findByRole('heading', { name: 'Khoa hoc A1 co ban' })
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt khóa học' }))

    const confirmDialog = await screen.findByRole('alertdialog')
    mockedDetail.mockResolvedValue(apiDetail(makeDetail({ id: 1, name: 'Khoa hoc A1 co ban', status: 'APPROVED' })))
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /^Duyệt$/ }))

    await waitFor(() => expect(mockedApprove).toHaveBeenCalledWith(1))
    expect(await screen.findByText('Đã duyệt')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Duyệt khóa học' })).toBeDisabled())
    expect(screen.getByRole('button', { name: 'Từ chối' })).toBeDisabled()
  })

  it('lists pending visibility requests', async () => {
    mockedList.mockResolvedValue(apiList([]))
    mockedVisibilityList.mockResolvedValue(apiVisibilityList([
      makeVisibilityRequest({ id: 31, courseName: 'Khoa hoc can an', type: 'HIDE' }),
      makeVisibilityRequest({ id: 32, courseName: 'Khoa hoc can hien', type: 'SHOW' }),
    ]))

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Yêu cầu ẩn/hiện khóa học' }))

    expect(await screen.findByRole('heading', { name: 'Yêu cầu ẩn/hiện khóa học' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Khoa hoc can an/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Khoa hoc can hien/ })).toBeInTheDocument()
    expect(screen.getByText('2 yêu cầu đang chờ')).toBeInTheDocument()
  })

  it('approves a hide request after confirmation', async () => {
    const hideRequest = makeVisibilityRequest({ id: 31, courseName: 'Khoa hoc can an', type: 'HIDE' })
    mockedList.mockResolvedValue(apiList([]))
    mockedVisibilityList
      .mockResolvedValueOnce(apiVisibilityList([hideRequest]))
      .mockResolvedValue(apiVisibilityList([]))
    mockedVisibilityApprove.mockResolvedValue(apiVisibilityDecision({ ...hideRequest, status: 'APPROVED' }))

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Yêu cầu ẩn/hiện khóa học' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Duyệt yêu cầu' }))

    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Duyệt yêu cầu ẩn khóa học')).toBeInTheDocument()
    expect(mockedVisibilityApprove).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Duyệt yêu cầu ẩn' }))

    await waitFor(() => expect(mockedVisibilityApprove).toHaveBeenCalledWith(31))
    await waitFor(() => expect(mockedVisibilityList).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Đã duyệt yêu cầu ẩn khóa học.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('rejects a request only with a reason', async () => {
    const request = makeVisibilityRequest({ id: 33, type: 'SHOW' })
    mockedList.mockResolvedValue(apiList([]))
    mockedVisibilityList.mockResolvedValue(apiVisibilityList([request]))
    mockedVisibilityReject.mockResolvedValue(apiVisibilityDecision({ ...request, status: 'REJECTED' }))

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Yêu cầu ẩn/hiện khóa học' }))
    await screen.findByRole('button', { name: /Khoa hoc an tam/ })
    fireEvent.click(screen.getByRole('button', { name: 'Từ chối yêu cầu' }))

    const submit = screen.getByRole('button', { name: 'Từ chối khóa học' })
    fireEvent.click(submit)
    expect(await screen.findByText('Vui lòng nhập lý do từ chối.')).toBeInTheDocument()
    expect(mockedVisibilityReject).not.toHaveBeenCalled()

    const reasonInput = screen.getByLabelText(/Lý do từ chối/)
    fireEvent.change(reasonInput, { target: { value: '   ' } })
    fireEvent.click(submit)
    expect(mockedVisibilityReject).not.toHaveBeenCalled()

    fireEvent.change(reasonInput, { target: { value: 'Chua du dieu kien hien lai' } })
    fireEvent.click(submit)

    await waitFor(() => expect(mockedVisibilityReject).toHaveBeenCalledWith(33, { reason: 'Chua du dieu kien hien lai' }))
    await waitFor(() => expect(mockedVisibilityList).toHaveBeenCalledTimes(2))
  })

  it('shows the hide/show reason and course metadata', async () => {
    const hideRequest = makeVisibilityRequest({
      id: 31,
      courseName: 'Khoa hoc can an',
      type: 'HIDE',
      reason: 'Can an tam thoi',
      courseLevel: 'B2',
      courseType: 'GRAMMAR',
      pricingType: 'PAID',
      priceAmountVnd: 150000,
      courseStatus: 'APPROVED',
    })
    const showRequest = makeVisibilityRequest({
      id: 32,
      courseName: 'Khoa hoc da an',
      type: 'SHOW',
      reason: 'Hoc vien can hoc lai',
      courseStatus: 'HIDDEN',
    })
    mockedList.mockResolvedValue(apiList([]))
    mockedVisibilityList.mockResolvedValue(apiVisibilityList([hideRequest, showRequest]))

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Yêu cầu ẩn/hiện khóa học' }))

    const detail = await screen.findByTestId('visibility-request-detail')
    expect(within(detail).getByText('Can an tam thoi')).toBeInTheDocument()
    expect(within(detail).getByText('Ẩn khóa học')).toBeInTheDocument()
    expect(within(detail).getByText(/Nguyen Van A · a@example\.com/)).toBeInTheDocument()
    expect(within(detail).getByText('B2')).toBeInTheDocument()
    expect(within(detail).getByText('Ngữ pháp')).toBeInTheDocument()
    expect(within(detail).getByText('Đã duyệt')).toBeInTheDocument()
    expect(within(detail).getByText(/150\.000/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Khoa hoc da an/ }))

    await waitFor(() => expect(within(detail).getByText('Hoc vien can hoc lai')).toBeInTheDocument())
    expect(within(detail).getByText('Hiện khóa học')).toBeInTheDocument()
    expect(within(detail).getByText('Đã ẩn')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Duyệt yêu cầu' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Duyệt yêu cầu hiện khóa học')).toBeInTheDocument()
  })
})
