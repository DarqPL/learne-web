import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StudentQuizResultPage } from './StudentQuizResultPage'
import { getStudentQuizAttempt } from '../../../lib/api/studentLearningApi'
import type { StudentQuizAttemptResult } from '../../../lib/api/types'

vi.mock('../../../lib/api/studentLearningApi', () => ({
  getStudentQuizAttempt: vi.fn(),
}))

const mockedGetStudentQuizAttempt = vi.mocked(getStudentQuizAttempt)

function attemptApiResponse(data: StudentQuizAttemptResult): Awaited<ReturnType<typeof getStudentQuizAttempt>> {
  return { data } as Awaited<ReturnType<typeof getStudentQuizAttempt>>
}

function makeAttempt(): StudentQuizAttemptResult {
  return {
    attemptId: 99,
    enrollmentId: 10,
    lessonId: 20,
    scorePercent: 80,
    passed: true,
    earnedXp: 20,
    fullReviewAvailable: true,
    failedAttemptCount: 0,
    failedAttemptsForFullReview: 5,
    progress: {
      lessonStatus: 'COMPLETED',
      enrollmentProgressPercent: 50,
      unlockedNextLessonId: null,
    },
    stats: {
      totalXp: 120,
      currentStreakDays: 3,
      longestStreakDays: 5,
      lastActivityDate: null,
    },
    answers: [
      {
        questionId: 1,
        type: 'MULTIPLE_CHOICE',
        questionText: 'What is the capital of France?',
        answerText: null,
        selectedOptionId: 5,
        selectedOptionText: null,
        correct: false,
        scorePercent: 0,
        earnedXp: 0,
        gradingMethod: 'AUTO',
        feedback: 'Review feedback',
        correctAnswer: null,
        correctOptionId: null,
        correctOptionText: 'Paris',
        explanation: 'Paris is the capital.',
      },
      {
        questionId: 2,
        type: 'FILL_BLANK',
        questionText: 'Complete: Hello, my name ___ Lan.',
        answerText: 'is',
        selectedOptionId: null,
        selectedOptionText: null,
        correct: true,
        scorePercent: 100,
        earnedXp: 10,
        gradingMethod: 'AUTO',
        feedback: 'Correct feedback',
        correctAnswer: 'is',
        correctOptionId: null,
        correctOptionText: null,
        explanation: 'Use "is" with a singular subject.',
      },
    ],
  }
}

function makeRestrictedAttempt(): StudentQuizAttemptResult {
  return {
    attemptId: 100,
    enrollmentId: 10,
    lessonId: 20,
    scorePercent: 40,
    passed: false,
    earnedXp: 0,
    fullReviewAvailable: false,
    failedAttemptCount: 2,
    failedAttemptsForFullReview: 5,
    progress: {
      lessonStatus: 'IN_PROGRESS',
      enrollmentProgressPercent: 50,
      unlockedNextLessonId: null,
    },
    stats: {
      totalXp: 120,
      currentStreakDays: 3,
      longestStreakDays: 5,
      lastActivityDate: null,
    },
    answers: [
      {
        questionId: 1,
        type: 'MULTIPLE_CHOICE',
        questionText: 'What is the capital of France?',
        answerText: null,
        selectedOptionId: 5,
        selectedOptionText: null,
        correct: false,
        scorePercent: 0,
        earnedXp: 10,
        gradingMethod: 'AUTO',
        feedback: 'Review feedback',
        correctAnswer: 'Paris',
        correctOptionId: 77,
        correctOptionText: 'Paris',
        explanation: 'Paris is the capital.',
      },
      {
        questionId: 2,
        type: 'SHORT_ANSWER',
        questionText: 'Say hello in French.',
        answerText: 'Bonjour',
        selectedOptionId: null,
        selectedOptionText: null,
        correct: true,
        scorePercent: 100,
        earnedXp: 10,
        gradingMethod: 'AUTO',
        feedback: 'Correct feedback',
        correctAnswer: 'Bonsoir',
        correctOptionId: null,
        correctOptionText: null,
        explanation: 'Use Bonsoir in the evening.',
      },
    ],
  }
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/student/quiz-attempts/:attemptId" element={<StudentQuizResultPage />} />
        <Route path="/student/enrollments/:enrollmentId/lessons/:lessonId" element={<div>Lesson route</div>} />
        <Route path="/student/enrollments/:enrollmentId" element={<div>Progress route</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('StudentQuizResultPage cleanup', () => {
  beforeEach(() => {
    mockedGetStudentQuizAttempt.mockReset()
  })

  it('hides technical ids and shows continue CTAs', async () => {
    mockedGetStudentQuizAttempt.mockResolvedValue(attemptApiResponse(makeAttempt()))

    renderAt('/student/quiz-attempts/99')

    expect(await screen.findByText('Lựa chọn đã chọn')).toBeInTheDocument()
    expect(screen.queryByText('Lượt làm #99')).not.toBeInTheDocument()
    expect(screen.queryByText('Bài học #20')).not.toBeInTheDocument()
    expect(screen.queryByText('Lựa chọn #5')).not.toBeInTheDocument()

    expect(screen.getByRole('button', { name: /Quay lại bài học/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Quay lại lộ trình học/i })).toBeInTheDocument()
  })

  it('navigates back to the learning progress from the result page', async () => {
    mockedGetStudentQuizAttempt.mockResolvedValue(attemptApiResponse(makeAttempt()))

    renderAt('/student/quiz-attempts/99')

    fireEvent.click(await screen.findByRole('button', { name: /Quay lại lộ trình học/i }))

    expect(await screen.findByText('Progress route')).toBeInTheDocument()
  })

  it('restricted attempt shows neutral answers and unlock notice', async () => {
    mockedGetStudentQuizAttempt.mockResolvedValue(attemptApiResponse(makeRestrictedAttempt()))

    renderAt('/student/quiz-attempts/100')

    expect(await screen.findByText(/Bạn đã làm chưa đạt 2\/5 lần/i)).toBeInTheDocument()
    expect(screen.getAllByText('What is the capital of France?').length).toBeGreaterThan(0)
    expect(screen.getByText('Lựa chọn đã chọn')).toBeInTheDocument()
    expect(screen.getByText('Bonjour')).toBeInTheDocument()
    expect(screen.queryByText('Đúng')).not.toBeInTheDocument()
    expect(screen.queryByText('Chưa đúng')).not.toBeInTheDocument()
    expect(screen.queryByText('Đáp án đúng')).not.toBeInTheDocument()
    expect(screen.queryByText('Giải thích')).not.toBeInTheDocument()
    expect(screen.queryByText('Phản hồi')).not.toBeInTheDocument()
    expect(screen.queryByText('Paris')).not.toBeInTheDocument()
    expect(screen.queryByText('Paris is the capital.')).not.toBeInTheDocument()
    expect(screen.queryByText('Bonsoir')).not.toBeInTheDocument()
    expect(screen.queryByText('Use Bonsoir in the evening.')).not.toBeInTheDocument()
    expect(screen.queryByText('Review feedback')).not.toBeInTheDocument()
    expect(screen.queryByText('Correct feedback')).not.toBeInTheDocument()
    expect(screen.queryByText('Điểm')).not.toBeInTheDocument()
    expect(screen.queryByText('+10 XP')).not.toBeInTheDocument()
  })

  it('full review attempt keeps detailed answer display', async () => {
    mockedGetStudentQuizAttempt.mockResolvedValue(attemptApiResponse(makeAttempt()))

    renderAt('/student/quiz-attempts/99')

    expect(await screen.findByText('Đúng')).toBeInTheDocument()
    expect(screen.getByText('Chưa đúng')).toBeInTheDocument()
    expect(screen.getByText('Paris')).toBeInTheDocument()
    expect(screen.getByText('Review feedback')).toBeInTheDocument()
    expect(screen.getByText('Paris is the capital.')).toBeInTheDocument()
    expect(screen.queryByText(/Bạn đã làm chưa đạt/i)).not.toBeInTheDocument()
  })
})
