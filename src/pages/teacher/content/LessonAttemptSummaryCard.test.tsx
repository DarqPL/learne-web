import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getTeacherLessonAttempts } from '../../../lib/api/teacherAnalyticsApi'
import type { TeacherLessonAttemptsPage } from '../../../lib/api/types'
import { LessonAttemptSummaryCard } from './LessonAttemptSummaryCard'

vi.mock('../../../lib/api/teacherAnalyticsApi', () => ({
  getTeacherLessonAttempts: vi.fn(),
}))

const mockedGetAttempts = vi.mocked(getTeacherLessonAttempts)

const summaryPage: TeacherLessonAttemptsPage = {
  lessonId: 9,
  totalAttempts: 31,
  page: 0,
  size: 1,
  totalElements: 12,
  totalPages: 12,
  content: [],
}

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

function renderCard(revisionId?: number | null) {
  return render(
    <MemoryRouter initialEntries={['/teacher/content/courses/3/lessons/9']}>
      <Routes>
        <Route
          path="/teacher/content/courses/3/lessons/9"
          element={<LessonAttemptSummaryCard courseId={3} lessonId={9} revisionId={revisionId} />}
        />
        <Route path="/teacher/attempts" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  mockedGetAttempts.mockReset()
  mockedGetAttempts.mockResolvedValue({ data: summaryPage } as never)
})

describe('LessonAttemptSummaryCard', () => {
  it('shows summary counts and links to attempts page', async () => {
    renderCard()

    expect(await screen.findByText('12 học viên · 31 lượt làm')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Bài làm của học viên' })).toBeInTheDocument()
    expect(mockedGetAttempts).toHaveBeenCalledWith(3, 9, { page: 0, size: 1 })

    fireEvent.click(screen.getByRole('link', { name: 'Xem bài làm học viên' }))
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/teacher/attempts?courseId=3&lessonId=9'),
    )
  })

  it('passes revision id in request and link', async () => {
    renderCard(21)

    expect(await screen.findByText('12 học viên · 31 lượt làm')).toBeInTheDocument()
    expect(mockedGetAttempts).toHaveBeenCalledWith(3, 9, { revisionId: 21, page: 0, size: 1 })
    const link = screen.getByRole('link', { name: 'Xem bài làm học viên' })
    expect(link).toHaveAttribute('href', '/teacher/attempts?courseId=3&lessonId=9&revisionId=21')

    fireEvent.click(link)
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/teacher/attempts?courseId=3&lessonId=9&revisionId=21',
      ),
    )
  })

  it('keeps the CTA usable when summary fails', async () => {
    mockedGetAttempts.mockRejectedValue(new Error('boom'))
    renderCard()

    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent('Không thể tải tóm tắt bài làm.')
    expect(status).toHaveClass('text-sm', 'text-muted-foreground')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Xem bài làm học viên' })
    expect(link).toBeInTheDocument()
    fireEvent.click(link)
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/teacher/attempts?courseId=3&lessonId=9'),
    )
  })
})
