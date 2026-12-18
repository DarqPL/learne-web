import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StudentLessonQuizPage } from './StudentLessonQuizPage'
import { startStudentLessonQuiz, submitStudentLessonQuiz } from '../../../lib/api/studentLearningApi'
import type { StartStudentQuizResponse, StudentQuiz } from '../../../lib/api/types'

vi.mock('../../../lib/api/studentLearningApi', () => ({
  startStudentLessonQuiz: vi.fn(),
  submitStudentLessonQuiz: vi.fn(),
}))

const mockedStartStudentLessonQuiz = vi.mocked(startStudentLessonQuiz)
const mockedSubmitStudentLessonQuiz = vi.mocked(submitStudentLessonQuiz)

function startQuizApiResponse(data: StartStudentQuizResponse): Awaited<ReturnType<typeof startStudentLessonQuiz>> {
  return { data } as Awaited<ReturnType<typeof startStudentLessonQuiz>>
}

function submitQuizApiResponse(data: { attemptId: number }): Awaited<ReturnType<typeof submitStudentLessonQuiz>> {
  return { data } as unknown as Awaited<ReturnType<typeof submitStudentLessonQuiz>>
}

function makeQuiz(): StudentQuiz {
  return {
    enrollmentId: 10,
    lessonId: 20,
    lessonTitle: 'Lesson 20 Quiz',
    lessonContent: null,
    audioUrl: null,
    audioPublicId: null,
    passPercent: 70,
    bestScorePercent: null,
    alreadyPassed: false,
    questions: [
      {
        id: 1,
        type: 'MULTIPLE_CHOICE',
        questionText: 'What is the capital of France?',
        knowledgePoint: null,
        difficulty: null,
        xpReward: 10,
        orderIndex: 1,
        targetText: null,
        options: [
          { id: 11, optionText: 'Paris', orderIndex: 1 },
          { id: 12, optionText: 'London', orderIndex: 2 },
        ],
      },
    ],
  }
}

function makeStartQuizResponse(): StartStudentQuizResponse {
  return {
    quiz: makeQuiz(),
    attemptSession: {
      id: 777,
      startedAt: '2026-12-18T00:00:00Z',
      expiresAt: '2026-12-18T00:30:00Z',
    },
  }
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/student/enrollments/:enrollmentId/lessons/:lessonId/quiz" element={<StudentLessonQuizPage />} />
        <Route path="/student/enrollments/:enrollmentId/lessons/:lessonId" element={<div>Lesson route</div>} />
        <Route path="/student/quiz-attempts/:attemptId" element={<div>Result route</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('StudentLessonQuizPage back navigation polish', () => {
  beforeEach(() => {
    mockedStartStudentLessonQuiz.mockReset()
    mockedSubmitStudentLessonQuiz.mockReset()
  })

  it('shows back button with icon and without phase or technical markers', async () => {
    mockedStartStudentLessonQuiz.mockResolvedValue(startQuizApiResponse(makeStartQuizResponse()))

    renderAt('/student/enrollments/10/lessons/20/quiz')

    const backButton = await screen.findByRole('button', { name: /Quay lại bài học/i })
    expect(backButton).toBeInTheDocument()

    const icon = backButton.querySelector('svg')
    expect(icon).not.toBeNull()
    expect(icon).toHaveAttribute('aria-hidden', 'true')

    expect(document.body.textContent).not.toMatch(/phase/i)
    expect(document.body.textContent).not.toMatch(/#\d/)
  })

  it('submits with the server session id', async () => {
    mockedStartStudentLessonQuiz.mockResolvedValue(startQuizApiResponse(makeStartQuizResponse()))
    mockedSubmitStudentLessonQuiz.mockResolvedValue(submitQuizApiResponse({ attemptId: 99 }))

    renderAt('/student/enrollments/10/lessons/20/quiz')

    fireEvent.click(await screen.findByRole('radio', { name: 'Paris' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }))

    await waitFor(() => {
      expect(mockedSubmitStudentLessonQuiz).toHaveBeenCalledWith(10, 20, {
        attemptSessionId: 777,
        answers: [{ questionId: 1, answerText: null, selectedOptionId: 11 }],
      })
    })
    expect(await screen.findByText('Result route')).toBeInTheDocument()
  })
})
