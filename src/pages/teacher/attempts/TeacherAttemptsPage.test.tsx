import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getTeacherCourse, listTeacherCourses } from '../../../lib/api/teacherContentApi'
import type { TeacherCourse, TeacherLesson } from '../../../lib/api/types'
import { TeacherAttemptsPage } from './TeacherAttemptsPage'

vi.mock('../../../lib/api/teacherContentApi', () => ({
  listTeacherCourses: vi.fn(),
  getTeacherCourse: vi.fn(),
}))

vi.mock('./LessonAttemptAnalyticsPanel', () => ({
  LessonAttemptAnalyticsPanel: ({
    courseId,
    lessonId,
    revisionId,
    courseName,
    lessonTitle,
  }: {
    courseId: number
    lessonId: number
    revisionId?: number | null
    courseName?: string | null
    lessonTitle?: string | null
  }) => (
    <div
      data-course-name={courseName ?? ''}
      data-lesson-title={lessonTitle ?? ''}
    >{`panel ${courseId}/${lessonId}/${revisionId ?? 'none'}`}</div>
  ),
}))

const mockedList = vi.mocked(listTeacherCourses)
const mockedGet = vi.mocked(getTeacherCourse)

function makeLesson(id: number, title: string, placementTest = false): TeacherLesson {
  return {
    id,
    title,
    description: null,
    content: null,
    audioUrl: null,
    audioPublicId: null,
    skillType: 'LISTENING',
    orderIndex: 1,
    xpReward: 10,
    placementTest,
    status: 'APPROVED',
    rejectionReason: null,
    questions: [],
  }
}

function makeCourse(overrides: Partial<TeacherCourse> & { lessons?: TeacherLesson[] } = {}): TeacherCourse {
  const { lessons = [], ...courseOverrides } = overrides
  return {
    id: 3,
    name: 'Course',
    description: null,
    type: 'COMPREHENSIVE',
    level: 'A2',
    orderIndex: 1,
    status: 'APPROVED',
    rejectionReason: null,
    latestRevisionId: null,
    latestRevisionStatus: null,
    hasEditableRevision: false,
    pricingType: 'FREE',
    priceAmountVnd: null,
    proposedPriceAmountVnd: null,
    priceStatus: 'NONE',
    topics: [
      {
        id: 5,
        name: 'Topic',
        description: null,
        orderIndex: 1,
        lessons,
      },
    ],
    ...courseOverrides,
  }
}

const lessonNine = makeLesson(9, 'Lesson 9')
const lessonTenPlacement = makeLesson(10, 'Lesson 10', true)
const lessonEleven = makeLesson(11, 'Lesson 11')
const lessonTwelve = makeLesson(12, 'Lesson 12')

const courseThree = makeCourse({
  id: 3,
  name: 'Course Three',
  latestRevisionId: null,
  topics: [
    {
      id: 5,
      name: 'Topic',
      description: null,
      orderIndex: 1,
      lessons: [lessonNine, lessonTenPlacement, lessonTwelve],
    },
  ],
})
const courseFour = makeCourse({
  id: 4,
  name: 'Course Four',
  status: 'APPROVED',
  hasEditableRevision: true,
  latestRevisionStatus: 'DRAFT',
  latestRevisionId: 21,
  topics: [{ id: 6, name: 'Topic', description: null, orderIndex: 1, lessons: [lessonEleven] }],
})
const placementOnlyCourse = makeCourse({
  id: 5,
  name: 'Placement Only',
  topics: [{ id: 7, name: 'Topic', description: null, orderIndex: 1, lessons: [lessonTenPlacement] }],
})

function listPage(content: TeacherCourse[], options: { hasNext?: boolean; nextCursor?: string | null } = {}) {
  return {
    data: {
      content,
      hasNext: options.hasNext ?? false,
      nextCursor: options.nextCursor ?? null,
      size: 50,
    },
  } as never
}

function courseResponse(course: TeacherCourse) {
  return { data: course }
}

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location-search">{location.search}</div>
}

function currentSearchParams() {
  return new URLSearchParams(screen.getByTestId('location-search').textContent ?? '')
}

function renderPage(initialEntry = '/teacher/attempts') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationProbe />
      <Routes>
        <Route path="/teacher/attempts" element={<TeacherAttemptsPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('TeacherAttemptsPage', () => {
  beforeEach(() => {
    mockedList.mockReset()
    mockedGet.mockReset()
  })

  it('loads all course pages and auto-selects first course and non-placement lesson', async () => {
    mockedList
      .mockResolvedValueOnce(listPage([courseThree], { hasNext: true, nextCursor: 'next' }))
      .mockResolvedValueOnce(listPage([courseFour], { hasNext: false, nextCursor: null }))
    mockedGet.mockResolvedValue(courseResponse(courseThree) as never)

    renderPage()

    expect(await screen.findByText('panel 3/9/none')).toBeInTheDocument()

    expect(mockedList).toHaveBeenCalledTimes(2)
    expect(mockedList.mock.calls[0][0]).toEqual(expect.objectContaining({ size: 50 }))
    expect(mockedList.mock.calls[1][0]).toEqual(expect.objectContaining({ size: 50, cursor: 'next' }))
    expect(mockedGet).toHaveBeenCalledWith(3)

    await waitFor(() => {
      const params = currentSearchParams()
      expect(params.get('courseId')).toBe('3')
      expect(params.get('lessonId')).toBe('9')
      expect(params.has('revisionId')).toBe(false)
    })
  })

  it('uses deep link params and passes revision id', async () => {
    mockedList.mockResolvedValueOnce(listPage([courseThree, courseFour]))
    mockedGet.mockImplementation((courseId) =>
      Promise.resolve(courseResponse(courseId === 4 ? courseFour : courseThree) as never),
    )

    renderPage('/teacher/attempts?courseId=4&lessonId=11&revisionId=21')

    expect(await screen.findByText('panel 4/11/21')).toBeInTheDocument()
    expect(mockedGet).toHaveBeenCalledWith(4)
    expect(mockedGet).toHaveBeenCalledTimes(1)
    const panel = screen.getByText('panel 4/11/21')
    expect(panel).toHaveAttribute('data-course-name', 'Course Four')
    expect(panel).toHaveAttribute('data-lesson-title', 'Lesson 11')
    expect(screen.getByLabelText('Khóa học')).toBeInTheDocument()
    expect(screen.getByLabelText('Bài học')).toBeInTheDocument()

    await waitFor(() => {
      const params = currentSearchParams()
      expect(params.get('courseId')).toBe('4')
      expect(params.get('lessonId')).toBe('11')
      expect(params.get('revisionId')).toBe('21')
    })
  })

  it('changing course resets lesson selection and updates URL', async () => {
    mockedList.mockResolvedValueOnce(listPage([courseThree, courseFour]))
    mockedGet.mockImplementation((courseId) =>
      Promise.resolve(courseResponse(courseId === 4 ? courseFour : courseThree) as never),
    )

    renderPage()

    expect(await screen.findByText('panel 3/9/none')).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Lesson 10' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Khóa học'), { target: { value: '4' } })

    expect(await screen.findByText('panel 4/11/21')).toBeInTheDocument()
    expect(mockedGet).toHaveBeenCalledWith(4)
    expect(screen.queryByRole('option', { name: 'Lesson 10' })).not.toBeInTheDocument()

    await waitFor(() => {
      const params = currentSearchParams()
      expect(params.get('courseId')).toBe('4')
      expect(params.get('lessonId')).toBe('11')
      expect(params.get('revisionId')).toBe('21')
    })
  })

  it('changing lesson updates lesson marker, title, and URL', async () => {
    mockedList.mockResolvedValueOnce(listPage([courseThree]))
    mockedGet.mockResolvedValue(courseResponse(courseThree) as never)

    renderPage()

    const initialPanel = await screen.findByText('panel 3/9/none')
    expect(initialPanel).toHaveAttribute('data-lesson-title', 'Lesson 9')

    fireEvent.change(screen.getByLabelText('Bài học'), { target: { value: '12' } })

    const nextPanel = await screen.findByText('panel 3/12/none')
    expect(nextPanel).toHaveAttribute('data-course-name', 'Course Three')
    expect(nextPanel).toHaveAttribute('data-lesson-title', 'Lesson 12')

    await waitFor(() => {
      const params = currentSearchParams()
      expect(params.get('courseId')).toBe('3')
      expect(params.get('lessonId')).toBe('12')
      expect(params.has('revisionId')).toBe(false)
    })
  })

  it('shows course detail error placeholder and retries successfully', async () => {
    mockedList.mockResolvedValueOnce(listPage([courseThree]))
    mockedGet
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(courseResponse(courseThree) as never)

    renderPage()

    expect(await screen.findByText('Không thể tải khóa học.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Không tải được bài học' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Chưa có bài học' })).not.toBeInTheDocument()
    expect(screen.queryByText(/^panel /)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))

    expect(await screen.findByText('panel 3/9/none')).toBeInTheDocument()
    expect(mockedGet).toHaveBeenCalledTimes(2)
  })

  it('clears stale detail error and shows loading placeholder on course switch', async () => {
    mockedList.mockResolvedValueOnce(listPage([courseThree, courseFour]))
    mockedGet.mockImplementation((courseId) => {
      if (courseId === 3) return Promise.reject(new Error('boom'))
      return new Promise<never>(() => {})
    })

    renderPage()

    expect(await screen.findByText('Không thể tải khóa học.')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Không tải được bài học' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Khóa học'), { target: { value: '4' } })

    await waitFor(() => expect(mockedGet).toHaveBeenCalledWith(4))
    expect(screen.queryByText('Không thể tải khóa học.')).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Đang tải bài học...' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Chưa có bài học' })).not.toBeInTheDocument()
  })

  it('shows empty state when selected course has no non-placement lessons', async () => {
    mockedList.mockResolvedValueOnce(listPage([placementOnlyCourse]))
    mockedGet.mockResolvedValue(courseResponse(placementOnlyCourse) as never)

    renderPage()

    expect(await screen.findByText('Khóa học này chưa có bài học.')).toBeInTheDocument()
    expect(screen.queryByText(/^panel /)).not.toBeInTheDocument()
  })

  it('shows course list error with retry', async () => {
    mockedList.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(listPage([courseThree]))
    mockedGet.mockResolvedValue(courseResponse(courseThree) as never)

    renderPage()

    const alert = await screen.findByRole('alert')
    expect(alert).toBeInTheDocument()
    expect(screen.getByText('Không thể tải danh sách khóa học.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))

    expect(await screen.findByText('panel 3/9/none')).toBeInTheDocument()
    expect(mockedList).toHaveBeenCalledTimes(2)
  })

  it('shows empty state when teacher has no courses', async () => {
    mockedList.mockResolvedValueOnce(listPage([]))

    renderPage()

    expect(await screen.findByText('Chưa có khóa học nào.')).toBeInTheDocument()
    expect(screen.queryByText(/^panel /)).not.toBeInTheDocument()
    expect(mockedGet).not.toHaveBeenCalled()
  })
})
