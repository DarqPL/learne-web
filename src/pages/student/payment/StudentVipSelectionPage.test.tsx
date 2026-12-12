import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StudentVipSelectionPage } from './StudentVipSelectionPage'
import { getStudentSubscription } from '../../../lib/api/studentMonetizationApi'
import { listStudentCourses } from '../../../lib/api/studentLearningApi'
import { listVipSelections, removeVipSelection, selectVipCourse } from '../../../lib/api/studentVipApi'
import type {
  CursorPage,
  StudentCourseSummary,
  SubscriptionSummaryResponse,
  VipCourseSelection,
} from '../../../lib/api/types'

vi.mock('../../../lib/api/studentMonetizationApi', () => ({ getStudentSubscription: vi.fn() }))
vi.mock('../../../lib/api/studentLearningApi', () => ({ listStudentCourses: vi.fn() }))
vi.mock('../../../lib/api/studentVipApi', () => ({
  listVipSelections: vi.fn(),
  selectVipCourse: vi.fn(),
  removeVipSelection: vi.fn(),
}))

const mockedGetStudentSubscription = vi.mocked(getStudentSubscription)
const mockedListStudentCourses = vi.mocked(listStudentCourses)
const mockedListVipSelections = vi.mocked(listVipSelections)
const mockedSelectVipCourse = vi.mocked(selectVipCourse)
const mockedRemoveVipSelection = vi.mocked(removeVipSelection)

function makeSubscription(overrides: Partial<SubscriptionSummaryResponse> = {}): SubscriptionSummaryResponse {
  return {
    planCode: 'VIP',
    aiDailyLimit: 50,
    aiUsedToday: 0,
    startsAt: '2026-12-01T00:00:00Z',
    endsAt: '2027-01-01T00:00:00Z',
    proPlusEligible: false,
    activePlans: [],
    upcomingPlans: [],
    timelineEnd: null,
    canUpgradeVipToProOnCheckout: false,
    upgradeOffer: null,
    ...overrides,
  }
}

function makeSelection(overrides: Partial<VipCourseSelection> = {}): VipCourseSelection {
  return {
    id: 1,
    courseId: 10,
    courseName: 'English A2 Premium',
    level: 'A2',
    selectedAt: '2026-12-01T00:00:00Z',
    canChange: true,
    ...overrides,
  }
}

function makeCourse(overrides: Partial<StudentCourseSummary> = {}): StudentCourseSummary {
  return {
    id: 10,
    name: 'English A2 Premium',
    description: 'Premium course',
    type: 'COMPREHENSIVE',
    level: 'A2',
    teacherId: 1,
    teacherName: 'Teacher One',
    teacherEmail: 'teacher@example.com',
    teacherAvatarUrl: null,
    imageUrl: null,
    topicCount: 1,
    lessonCount: 1,
    questionCount: 0,
    publishedAt: null,
    pricingType: 'PAID',
    priceAmountVnd: 300000,
    accessStatus: 'LOCKED',
    accessReason: null,
    enrolled: false,
    ...overrides,
  }
}

function coursePage(content: StudentCourseSummary[]): CursorPage<StudentCourseSummary> {
  return { content, nextCursor: null, hasNext: false, size: 50 }
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/student/vip']}>
      <StudentVipSelectionPage />
    </MemoryRouter>,
  )
}

describe('StudentVipSelectionPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedGetStudentSubscription.mockResolvedValue({ data: makeSubscription() } as Awaited<ReturnType<typeof getStudentSubscription>>)
    mockedListVipSelections.mockResolvedValue({
      data: [] as VipCourseSelection[],
    } as Awaited<ReturnType<typeof listVipSelections>>)
    mockedListStudentCourses.mockResolvedValue({ data: coursePage([]) } as Awaited<ReturnType<typeof listStudentCourses>>)
  })

  it('shows the purchase prompt when VIP is not active', async () => {
    mockedGetStudentSubscription.mockResolvedValue({
      data: makeSubscription({ planCode: null }),
    } as Awaited<ReturnType<typeof getStudentSubscription>>)

    renderPage()

    expect(await screen.findByText('Gói VIP chưa hoạt động')).toBeInTheDocument()
    expect(screen.queryByText('Khóa học có thể chọn')).not.toBeInTheDocument()
  })

  it('disables change and removal once the selected course has activity', async () => {
    mockedListVipSelections.mockResolvedValue({
      data: [makeSelection({ canChange: false })],
    } as Awaited<ReturnType<typeof listVipSelections>>)

    renderPage()

    const change = await screen.findByRole('button', { name: 'Đổi khóa' })
    const remove = screen.getByRole('button', { name: 'Bỏ chọn' })
    expect(change).toBeDisabled()
    expect(remove).toBeDisabled()
    expect(change).toHaveAttribute('title', 'Khóa đã có hoạt động học nên không thể đổi.')
  })

  it('selects an available course and refreshes the selection list', async () => {
    mockedListStudentCourses.mockResolvedValue({
      data: coursePage([makeCourse()]),
    } as Awaited<ReturnType<typeof listStudentCourses>>)
    mockedSelectVipCourse.mockResolvedValue({ data: makeSelection() } as Awaited<ReturnType<typeof selectVipCourse>>)

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Chọn khóa này' }))

    await waitFor(() => expect(mockedSelectVipCourse).toHaveBeenCalledWith(10, undefined))
    expect(await screen.findByText('Đã chọn khóa English A2 Premium.')).toBeInTheDocument()
    expect(mockedListVipSelections).toHaveBeenCalledTimes(2)
  })

  it('replaces a selection with the chosen course', async () => {
    mockedListVipSelections.mockResolvedValue({
      data: [makeSelection()],
    } as Awaited<ReturnType<typeof listVipSelections>>)
    mockedListStudentCourses.mockResolvedValue({
      data: coursePage([makeCourse({ id: 11, name: 'English A2 Replacement' })]),
    } as Awaited<ReturnType<typeof listStudentCourses>>)
    mockedSelectVipCourse.mockResolvedValue({
      data: makeSelection({ id: 2, courseId: 11, courseName: 'English A2 Replacement' }),
    } as Awaited<ReturnType<typeof selectVipCourse>>)

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Đổi khóa' }))
    expect(await screen.findByText('Đang đổi khóa English A2 Premium')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Đổi sang khóa này' }))

    await waitFor(() => expect(mockedSelectVipCourse).toHaveBeenCalledWith(11, 1))
    expect(await screen.findByText('Đã đổi sang khóa English A2 Replacement.')).toBeInTheDocument()
  })

  it('removes a selection after confirmation', async () => {
    mockedListVipSelections.mockResolvedValue({
      data: [makeSelection()],
    } as Awaited<ReturnType<typeof listVipSelections>>)
    mockedRemoveVipSelection.mockResolvedValue({
      data: { message: 'VIP selection removed.' },
    } as Awaited<ReturnType<typeof removeVipSelection>>)

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Bỏ chọn' }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Bỏ chọn' }))

    await waitFor(() => expect(mockedRemoveVipSelection).toHaveBeenCalledWith(1))
    expect(await screen.findByText('Đã bỏ chọn khóa English A2 Premium.')).toBeInTheDocument()
  })

  it('disables adding another course when the level quota is full', async () => {
    mockedListVipSelections.mockResolvedValue({
      data: [
        makeSelection({ id: 1, courseId: 10, courseName: 'A2 One' }),
        makeSelection({ id: 2, courseId: 11, courseName: 'A2 Two' }),
      ],
    } as Awaited<ReturnType<typeof listVipSelections>>)
    mockedListStudentCourses.mockResolvedValue({
      data: coursePage([makeCourse({ id: 12, name: 'A2 Three' })]),
    } as Awaited<ReturnType<typeof listStudentCourses>>)

    renderPage()

    const add = await screen.findByRole('button', { name: 'Chọn khóa này' })
    expect(add).toBeDisabled()
    expect(add).toHaveAttribute('title', 'Đã đủ hạn mức cho trình độ A2.')
  })

  it('allows replacing an A2 selection even when the A2 quota is full', async () => {
    mockedListVipSelections.mockResolvedValue({
      data: [
        makeSelection({ id: 1, courseId: 10, courseName: 'A2 One' }),
        makeSelection({ id: 2, courseId: 11, courseName: 'A2 Two' }),
      ],
    } as Awaited<ReturnType<typeof listVipSelections>>)
    mockedListStudentCourses.mockResolvedValue({
      data: coursePage([makeCourse({ id: 12, name: 'A2 Three' })]),
    } as Awaited<ReturnType<typeof listStudentCourses>>)

    renderPage()

    const changeButtons = await screen.findAllByRole('button', { name: 'Đổi khóa' })
    fireEvent.click(changeButtons[0])
    expect(await screen.findByRole('button', { name: 'Đổi sang khóa này' })).toBeEnabled()
  })
})
