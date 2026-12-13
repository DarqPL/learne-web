import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StudentPlacementTestPage } from './StudentPlacementTestPage'
import {
  getPlacementAttempt,
  getPlacementStatus,
  startPlacement,
  submitPlacementAttempt,
} from '../../../lib/api/studentLearningApi'
import type {
  PlacementAttempt,
  PlacementQuestion,
  PlacementStatus,
  SubmitPlacementResponse,
} from '../../../lib/api/types'

vi.mock('../../../lib/api/studentLearningApi', () => ({
  getPlacementAttempt: vi.fn(),
  getPlacementStatus: vi.fn(),
  startPlacement: vi.fn(),
  submitPlacementAttempt: vi.fn(),
}))

const mockedGetStatus = vi.mocked(getPlacementStatus)
const mockedGetAttempt = vi.mocked(getPlacementAttempt)
const mockedStart = vi.mocked(startPlacement)
const mockedSubmit = vi.mocked(submitPlacementAttempt)

const SKILLS = ['VOCABULARY', 'GRAMMAR', 'READING', 'LISTENING'] as const
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const

function makeQuestion(
  id: number,
  skill: string,
  cefrLevel: string,
  sequenceOrder: number,
  overrides: Partial<PlacementQuestion> = {},
): PlacementQuestion {
  return {
    id,
    type: 'MULTIPLE_CHOICE',
    questionText: `Question ${id} (${skill} ${cefrLevel})`,
    knowledgePoint: `Point ${id}`,
    skill,
    cefrLevel,
    sequenceOrder,
    listeningAudioUrl: skill === 'LISTENING' ? `/api/media/listening-${id}.mp3` : null,
    listeningAudioPublicId: skill === 'LISTENING' ? `listening-${id}` : null,
    options: [
      { id: id * 10 + 1, optionText: `Option ${id}-A`, orderIndex: 1 },
      { id: id * 10 + 2, optionText: `Option ${id}-B`, orderIndex: 2 },
    ],
    ...overrides,
  }
}

function makeVersionTwoQuestions(): PlacementQuestion[] {
  const questions: PlacementQuestion[] = []
  let id = 1
  for (const skill of SKILLS) {
    for (const level of LEVELS) {
      for (let index = 0; index < 3; index += 1) {
        questions.push(makeQuestion(id, skill, level, id))
        id += 1
      }
    }
  }
  return questions
}

function makeAttempt(overrides: Partial<PlacementAttempt> = {}): PlacementAttempt {
  return {
    id: 9,
    formatVersion: 2,
    status: 'IN_PROGRESS',
    startedAt: '2026-12-10T10:00:00.000Z',
    expiresAt: '2026-12-10T10:45:00.000Z',
    remainingSeconds: 2700,
    durationSeconds: 2700,
    questions: makeVersionTwoQuestions(),
    ...overrides,
  }
}

function makeStatus(overrides: Partial<PlacementStatus> = {}): PlacementStatus {
  return {
    placementCompleted: false,
    activeAttemptId: 9,
    skipped: false,
    canGenerateRecommendations: false,
    reason: null,
    ...overrides,
  }
}

function makeVersionTwoResult(): SubmitPlacementResponse {
  return {
    attemptId: 9,
    formatVersion: 2,
    status: 'SUBMITTED',
    scorePercent: 58,
    skillStats: [],
    totalCorrect: 32,
    totalItems: 72,
    writingStatus: 'NOT_ASSESSED',
    skillProfiles: [
      {
        skill: 'VOCABULARY',
        indicativeBand: 'B1',
        confidence: 'LOW',
        correctCount: 9,
        totalCount: 18,
        cells: LEVELS.map((cefrLevel, index) => ({
          skill: 'VOCABULARY',
          cefrLevel,
          correctCount: index < 4 ? 2 : 0,
          totalCount: 3,
          answeredCount: 3,
          passed: index < 4,
        })),
        weakKnowledgePoints: ['Word families'],
      },
      {
        skill: 'GRAMMAR',
        indicativeBand: 'INSUFFICIENT_EVIDENCE',
        confidence: 'INSUFFICIENT_EVIDENCE',
        correctCount: 6,
        totalCount: 18,
        cells: LEVELS.map((cefrLevel) => ({
          skill: 'GRAMMAR',
          cefrLevel,
          correctCount: 1,
          totalCount: 3,
          answeredCount: 3,
          passed: false,
        })),
        weakKnowledgePoints: [],
      },
      {
        skill: 'READING',
        indicativeBand: 'A2',
        confidence: 'HIGH',
        correctCount: 8,
        totalCount: 18,
        cells: [],
        weakKnowledgePoints: ['Skimming'],
      },
      {
        skill: 'LISTENING',
        indicativeBand: 'BELOW_A1_OR_INSUFFICIENT_EVIDENCE',
        confidence: 'HIGH',
        correctCount: 9,
        totalCount: 18,
        cells: [],
        weakKnowledgePoints: [],
      },
    ],
  }
}

function makeVersionOneResult(): SubmitPlacementResponse {
  return {
    attemptId: 3,
    formatVersion: 1,
    status: 'SUBMITTED',
    scorePercent: 65,
    skillStats: [
      { skill: 'VOCABULARY', correctCount: 8, totalCount: 10, scorePercent: 80, weakKnowledgePoints: ['Past simple'] },
      { skill: 'GRAMMAR', correctCount: 5, totalCount: 10, scorePercent: 50, weakKnowledgePoints: [] },
    ],
    totalCorrect: 13,
    totalItems: 20,
    writingStatus: 'NOT_ASSESSED',
    skillProfiles: [],
  }
}

function apiResponse<T>(data: T) {
  return { data } as never
}

function renderPage() {
  return render(
    <MemoryRouter>
      <StudentPlacementTestPage />
    </MemoryRouter>,
  )
}

describe('StudentPlacementTestPage versioned placement journey', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockedGetStatus.mockReset()
    mockedGetAttempt.mockReset()
    mockedStart.mockReset()
    mockedSubmit.mockReset()
    mockedGetStatus.mockResolvedValue(apiResponse(makeStatus()))
    mockedGetAttempt.mockResolvedValue(apiResponse(makeAttempt()))
  })

  it('renders 72 questions grouped by four skills with CEFR labels and the 45-minute timer', async () => {
    renderPage()

    expect(await screen.findByText(/72 câu hỏi/)).toBeInTheDocument()
    expect(screen.getByText(/^\d{2}:\d{2}$/)).toBeInTheDocument()

    expect(screen.getByRole('heading', { name: /Từ vựng/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Ngữ pháp/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Đọc/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Nghe/ })).toBeInTheDocument()

    expect(screen.getAllByText('CEFR A1').length).toBeGreaterThanOrEqual(4)
    expect(screen.getAllByText('CEFR C2').length).toBeGreaterThanOrEqual(4)
    expect(screen.getByText('Question 1 (VOCABULARY A1)')).toBeInTheDocument()
    expect(screen.getByText('Question 72 (LISTENING C2)')).toBeInTheDocument()
  })

  it('lets students replay authorized listening audio and retries after a playback error without changing answers', async () => {
    const { container } = renderPage()

    await screen.findByText('Question 55 (LISTENING A1)')

    const audioElements = Array.from(container.querySelectorAll('audio'))
    expect(audioElements).toHaveLength(18)
    expect(audioElements[0]).toHaveAttribute('src', '/api/media/listening-55.mp3')

    const playSpy = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(audioElements[0], 'play', { configurable: true, value: playSpy })

    fireEvent.click(screen.getAllByRole('button', { name: /Nghe lại/ })[0])
    expect(playSpy).toHaveBeenCalled()

    fireEvent.error(audioElements[0])

    const retryButton = await screen.findByRole('button', { name: /Thử tải lại audio/ })
    expect(retryButton).toBeInTheDocument()
    expect(mockedSubmit).not.toHaveBeenCalled()
    expect(screen.getByText(/^\d{2}:\d{2}$/)).toBeInTheDocument()

    fireEvent.click(retryButton)

    const reloadedAudio = Array.from(container.querySelectorAll('audio')).find(
      (audio) => audio.getAttribute('src') === '/api/media/listening-55.mp3',
    )
    expect(reloadedAudio).toBeDefined()
    expect(screen.queryByRole('button', { name: /Thử tải lại audio/ })).not.toBeInTheDocument()
  })

  it('submits only answered questions and shows indicative per-skill bands with raw cells and Writing not assessed', async () => {
    mockedSubmit.mockResolvedValue(apiResponse(makeVersionTwoResult()))

    renderPage()

    await screen.findByText('Question 1 (VOCABULARY A1)')
    fireEvent.click(screen.getByRole('radio', { name: 'Option 1-A' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }))

    await waitFor(() =>
      expect(mockedSubmit).toHaveBeenCalledWith(9, {
        answers: [{ questionId: 1, selectedOptionId: 11 }],
      }),
    )

    expect(await screen.findByRole('heading', { name: 'Kết quả bài kiểm tra đầu vào' })).toBeInTheDocument()
    expect(screen.getByText('Ước tính B1')).toBeInTheDocument()
    expect(screen.getByText('Độ tin cậy thấp')).toBeInTheDocument()
    expect(screen.getAllByText('Chưa đủ bằng chứng').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('32/72 câu đúng')).toBeInTheDocument()
    expect(screen.getByText(/Viết/)).toBeInTheDocument()
    expect(screen.getByText(/Chưa được đánh giá/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Xem khóa học AI đề xuất/ })).toHaveAttribute(
      'href',
      '/student/course-recommendations',
    )
    expect(screen.queryByText(/58%/)).not.toBeInTheDocument()
  })

  it('keeps the legacy 20-question result rendering with score percent and skill stats for format version 1', async () => {
    mockedGetAttempt.mockResolvedValue(
      apiResponse(
        makeAttempt({
          id: 3,
          formatVersion: 1,
          durationSeconds: 1200,
          remainingSeconds: 1200,
          questions: Array.from({ length: 20 }, (_, index) =>
            makeQuestion(index + 1, 'VOCABULARY', '', index + 1, {
              listeningAudioUrl: null,
              listeningAudioPublicId: null,
            }),
          ),
        }),
      ),
    )
    mockedSubmit.mockResolvedValue(apiResponse(makeVersionOneResult()))

    renderPage()

    expect(await screen.findByText(/20 câu hỏi/)).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('radio', { name: 'Option 1-A' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }))

    expect(await screen.findByRole('heading', { name: 'Kết quả bài kiểm tra đầu vào' })).toBeInTheDocument()
    expect(screen.getByText('Điểm tổng: 65%')).toBeInTheDocument()
    expect(screen.getByText('13/20 câu đúng')).toBeInTheDocument()
    expect(screen.getByText('Từ vựng')).toBeInTheDocument()
    expect(screen.getByText(/8\/10 câu đúng/)).toBeInTheDocument()
    expect(screen.getByText('Ngữ pháp')).toBeInTheDocument()
    expect(screen.getByText(/5\/10 câu đúng/)).toBeInTheDocument()
    expect(screen.getByText(/Chưa được đánh giá/)).toBeInTheDocument()
    expect(screen.queryByText(/Ước tính/)).not.toBeInTheDocument()
  })

  it('shows answered counts and no high-confidence label for a zero-answered version 2 profile', async () => {
    const zeroAnswered = makeVersionTwoResult()
    zeroAnswered.totalCorrect = 0
    zeroAnswered.skillProfiles = [
      {
        skill: 'VOCABULARY',
        indicativeBand: 'BELOW_A1_OR_INSUFFICIENT_EVIDENCE',
        confidence: 'HIGH',
        correctCount: 0,
        totalCount: 18,
        cells: LEVELS.map((cefrLevel) => ({
          skill: 'VOCABULARY',
          cefrLevel,
          correctCount: 0,
          totalCount: 3,
          answeredCount: 0,
          passed: false,
        })),
        weakKnowledgePoints: [],
      },
    ]
    mockedSubmit.mockResolvedValue(apiResponse(zeroAnswered))

    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderPage()

    await screen.findByText('Question 1 (VOCABULARY A1)')
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }))

    expect(await screen.findByRole('heading', { name: 'Kết quả bài kiểm tra đầu vào' })).toBeInTheDocument()
    expect(screen.queryByText('Độ tin cậy cao')).not.toBeInTheDocument()
    expect(screen.getAllByText('Chưa đủ bằng chứng').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/0\/18 câu đã trả lời/)).toBeInTheDocument()
    expect(screen.getAllByText(/0\/3 câu đã trả lời/).length).toBe(6)
    expect(screen.getByText(/Bạn chưa trả lời câu nào/)).toBeInTheDocument()
  })

  it('requires confirmation before submitting zero answers', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderPage()

    await screen.findByText('Question 1 (VOCABULARY A1)')
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }))

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(mockedSubmit).not.toHaveBeenCalled()

    confirmSpy.mockReturnValue(true)
    mockedSubmit.mockResolvedValue(apiResponse(makeVersionTwoResult()))
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }))

    await waitFor(() => expect(mockedSubmit).toHaveBeenCalledWith(9, { answers: [] }))
  })
})
