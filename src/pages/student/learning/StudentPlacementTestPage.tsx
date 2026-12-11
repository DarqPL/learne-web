import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiErrorMessage } from '../../../lib/api/client'
import {
  getPlacementAttempt,
  getPlacementStatus,
  startPlacement,
  submitPlacementAttempt,
} from '../../../lib/api/studentLearningApi'
import type {
  PlacementAttempt,
  PlacementCellResult,
  PlacementQuestion,
  PlacementSkillProfile,
  SubmitPlacementAnswer,
  SubmitPlacementResponse,
} from '../../../lib/api/types'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Spinner } from '../../../components/ui/Spinner'
import { Badge } from '../../../components/shadcn/ui/badge'

type PlacementAnswerState = Record<number, { answerText: string; selectedOptionId: number | null; selectedOptionIds: number[] }>

const PLACEMENT_SKILL_ORDER = ['VOCABULARY', 'GRAMMAR', 'READING', 'LISTENING'] as const
const PLACEMENT_LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const

function getSkillLabel(skill: string) {
  const labels: Record<string, string> = {
    VOCABULARY: 'Từ vựng',
    GRAMMAR: 'Ngữ pháp',
    READING: 'Đọc',
    LISTENING: 'Nghe',
    WRITING: 'Viết',
    SPEAKING: 'Nói',
    PRONUNCIATION: 'Phát âm',
  }
  return labels[skill] ?? skill
}

function getInitialAnswers(questions: PlacementQuestion[]): PlacementAnswerState {
  return questions.reduce<PlacementAnswerState>((nextAnswers, question) => {
    nextAnswers[question.id] = { answerText: '', selectedOptionId: null, selectedOptionIds: [] }
    return nextAnswers
  }, {})
}

function getAnswerValue(answers: PlacementAnswerState, questionId: number) {
  return answers[questionId] ?? { answerText: '', selectedOptionId: null, selectedOptionIds: [] }
}

function isMultipleSelectQuestion(question: PlacementQuestion) {
  return question.type === 'MULTIPLE_SELECT' || question.type === 'MULTIPLE_RESPONSE' || question.type === 'CHECKBOX'
}

function isOptionQuestion(question: PlacementQuestion) {
  return question.options.length > 0 && (question.type === 'MULTIPLE_CHOICE' || question.type === 'TRUE_FALSE' || isMultipleSelectQuestion(question))
}

function getQuestionTypeLabel(type: string) {
  switch (type) {
    case 'MULTIPLE_CHOICE':
      return 'Trắc nghiệm'
    case 'TRUE_FALSE':
      return 'Đúng / Sai'
    case 'MULTIPLE_SELECT':
    case 'MULTIPLE_RESPONSE':
    case 'CHECKBOX':
      return 'Chọn nhiều đáp án'
    case 'SHORT_ANSWER':
      return 'Trả lời ngắn'
    case 'TRANSLATION':
      return 'Dịch câu'
    case 'FILL_BLANK':
      return 'Điền đáp án'
    default:
      return type
  }
}

function formatDuration(seconds: number) {
  const safeSeconds = Math.max(0, seconds)
  const minutes = Math.floor(safeSeconds / 60)
  const remainder = safeSeconds % 60
  return `${minutes}:${remainder.toString().padStart(2, '0')}`
}

function buildSubmitAnswers(questions: PlacementQuestion[], answers: PlacementAnswerState): SubmitPlacementAnswer[] {
  return questions
    .filter((question) => isQuestionAnswered(question, answers))
    .map((question) => {
      const answer = getAnswerValue(answers, question.id)
      if (isMultipleSelectQuestion(question)) {
        return { questionId: question.id, selectedOptionIds: answer.selectedOptionIds }
      }
      if (isOptionQuestion(question)) {
        return { questionId: question.id, selectedOptionId: answer.selectedOptionId ?? undefined }
      }
      return { questionId: question.id, answerText: answer.answerText.trim() }
    })
}

function isQuestionAnswered(question: PlacementQuestion, answers: PlacementAnswerState) {
  const answer = getAnswerValue(answers, question.id)
  if (isMultipleSelectQuestion(question)) return answer.selectedOptionIds.length > 0
  if (isOptionQuestion(question)) return answer.selectedOptionId !== null
  return answer.answerText.trim().length > 0
}

function groupQuestionsBySkill(questions: PlacementQuestion[]) {
  const knownSkills = PLACEMENT_SKILL_ORDER.map((skill) => ({
    skill,
    questions: questions.filter((question) => question.skill === skill),
  })).filter((group) => group.questions.length > 0)

  const unknownSkills = Array.from(new Set(questions.map((question) => question.skill))).filter(
    (skill) => !PLACEMENT_SKILL_ORDER.includes(skill as (typeof PLACEMENT_SKILL_ORDER)[number]),
  )

  return [
    ...knownSkills,
    ...unknownSkills.map((skill) => ({
      skill,
      questions: questions.filter((question) => question.skill === skill),
    })),
  ]
}

function getLevelRange(questions: PlacementQuestion[]) {
  const levels = questions
    .map((question) => question.cefrLevel)
    .filter((level): level is string => Boolean(level))
    .sort((left, right) => PLACEMENT_LEVEL_ORDER.indexOf(left as (typeof PLACEMENT_LEVEL_ORDER)[number]) - PLACEMENT_LEVEL_ORDER.indexOf(right as (typeof PLACEMENT_LEVEL_ORDER)[number]))
  if (levels.length === 0) return null
  return levels[0] === levels[levels.length - 1] ? levels[0] : `${levels[0]}–${levels[levels.length - 1]}`
}

function formatIndicativeBand(band: string) {
  if (band === 'BELOW_A1_OR_INSUFFICIENT_EVIDENCE') return 'Dưới A1 hoặc chưa đủ bằng chứng'
  if (band === 'INSUFFICIENT_EVIDENCE') return 'Chưa đủ bằng chứng'
  return `Ước tính ${band}`
}

function getConfidenceLabel(confidence: string) {
  switch (confidence) {
    case 'HIGH':
      return 'Độ tin cậy cao'
    case 'LOW':
      return 'Độ tin cậy thấp'
    case 'INSUFFICIENT_EVIDENCE':
      return 'Chưa đủ bằng chứng'
    default:
      return confidence
  }
}

function getConfidenceVariant(confidence: string): 'success' | 'warning' | 'secondary' {
  if (confidence === 'HIGH') return 'success'
  if (confidence === 'LOW') return 'warning'
  return 'secondary'
}

function PlacementListeningAudio({ audioUrl, questionNumber }: { audioUrl: string; questionNumber: number }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [audioFailed, setAudioFailed] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  function handleReplay() {
    const audio = audioRef.current
    if (!audio) return
    try {
      audio.currentTime = 0
      const playback = audio.play()
      if (playback && typeof playback.catch === 'function') {
        void playback.catch(() => setAudioFailed(true))
      }
    } catch {
      setAudioFailed(true)
    }
  }

  function handleRetry() {
    setAudioFailed(false)
    setReloadKey((currentKey) => currentKey + 1)
  }

  return (
    <div className="mt-4 rounded-xl border border-border bg-muted/40 p-3">
      {audioFailed ? (
        <div role="alert" className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground">
            Không thể phát audio câu {questionNumber}. Bạn có thể thử tải lại mà không ảnh hưởng đến câu trả lời hoặc thời gian làm bài.
          </p>
          <Button variant="outline" onClick={handleRetry}>
            Thử tải lại audio
          </Button>
        </div>
      ) : (
        <>
          <audio
            key={reloadKey}
            ref={audioRef}
            className="w-full"
            controls
            preload="none"
            src={audioUrl}
            aria-label={`Audio câu ${questionNumber}`}
            onError={() => setAudioFailed(true)}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Có thể nghe lại nhiều lần. Thời gian làm bài vẫn tiếp tục.</span>
            <Button variant="ghost" onClick={handleReplay}>
              Nghe lại
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

function PlacementSkillCell({ cell }: { cell: PlacementCellResult }) {
  const status = cell.answeredCount === 0 ? 'Chưa trả lời' : cell.passed ? 'Đạt' : 'Chưa đạt'
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-center">
      <p className="text-xs font-semibold text-muted-foreground">{cell.cefrLevel}</p>
      <p className="mt-1 text-sm font-bold text-foreground">
        {cell.correctCount}/{cell.totalCount}
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        {cell.answeredCount}/{cell.totalCount} câu đã trả lời
      </p>
      <p className={`mt-1 text-[11px] font-medium ${cell.passed ? 'text-success-foreground' : 'text-muted-foreground'}`}>
        {status}
      </p>
    </div>
  )
}

function PlacementSkillProfileCard({ profile }: { profile: PlacementSkillProfile }) {
  const answeredCount = profile.cells.reduce((total, cell) => total + cell.answeredCount, 0)
  // A skill with per-level cells but no answered item has no measured evidence, even if the backend's
  // contiguous-band heuristic labels the all-skipped profile as a band. Do not present it as a
  // confident result.
  const measured = profile.cells.length === 0 || answeredCount > 0

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-foreground">{getSkillLabel(profile.skill)}</h3>
        <div className="flex flex-wrap gap-2">
          {measured ? (
            <>
              <Badge variant="info">{formatIndicativeBand(profile.indicativeBand)}</Badge>
              <Badge variant={getConfidenceVariant(profile.confidence)}>{getConfidenceLabel(profile.confidence)}</Badge>
            </>
          ) : (
            <Badge variant="secondary">Chưa đủ bằng chứng</Badge>
          )}
        </div>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {profile.correctCount}/{profile.totalCount} câu đúng
        {profile.cells.length > 0 ? ` · ${answeredCount}/${profile.totalCount} câu đã trả lời` : ''}
      </p>
      {!measured ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Bạn chưa trả lời câu nào trong kỹ năng này, nên chưa thể ước tính trình độ. Câu bỏ qua không được tính là điểm yếu.
        </p>
      ) : null}
      {profile.cells.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {profile.cells.map((cell) => (
            <PlacementSkillCell key={`${cell.skill}-${cell.cefrLevel}`} cell={cell} />
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Chưa có kết quả chi tiết theo từng mức CEFR cho kỹ năng này.</p>
      )}
      {profile.weakKnowledgePoints.length > 0 ? (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Điểm cần luyện thêm</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {profile.weakKnowledgePoints.map((knowledgePoint) => (
              <Badge key={knowledgePoint} variant="outline" className="border-violet-200 bg-violet-50 text-violet-700">
                {knowledgePoint}
              </Badge>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}

function VersionTwoPlacementResult({ result }: { result: SubmitPlacementResponse }) {
  const orderedProfiles = [...result.skillProfiles].sort(
    (left, right) =>
      PLACEMENT_SKILL_ORDER.indexOf(left.skill as (typeof PLACEMENT_SKILL_ORDER)[number]) -
      PLACEMENT_SKILL_ORDER.indexOf(right.skill as (typeof PLACEMENT_SKILL_ORDER)[number]),
  )
  const answeredItems = result.skillProfiles.reduce(
    (total, profile) => total + profile.cells.reduce((cellTotal, cell) => cellTotal + cell.answeredCount, 0),
    0,
  )

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-info/30 bg-info-background p-5">
        <p className="text-sm font-medium text-info-foreground">Số câu đúng</p>
        <p className="mt-1 text-2xl font-bold text-foreground">
          {result.totalCorrect}/{result.totalItems} câu đúng
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {answeredItems}/{result.totalItems} câu đã trả lời. Câu bỏ qua không được tính là điểm yếu.
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Đây là ước tính năng lực từ một bài kiểm tra ngắn, không phải chứng nhận CEFR. Hãy xem độ tin cậy và số câu đúng của từng kỹ năng.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {orderedProfiles.map((profile) => (
          <PlacementSkillProfileCard key={profile.skill} profile={profile} />
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h3 className="text-base font-semibold text-foreground">Kỹ năng Viết</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Chưa được đánh giá trong bài kiểm tra đầu vào. Bài kiểm tra chỉ đánh giá Từ vựng, Ngữ pháp, Đọc và Nghe.
        </p>
      </div>
    </div>
  )
}

function LegacyPlacementResult({ result }: { result: SubmitPlacementResponse }) {
  // Legacy attempts may include a Writing skill stat from the old 20-question quota. Writing is not
  // assessed by this feature and must not be rendered as a measured band.
  const measuredStats = result.skillStats.filter((stat) => stat.skill !== 'WRITING')

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-info/30 bg-info-background p-5">
        <p className="text-sm font-medium text-info-foreground">Điểm tổng: {result.scorePercent}%</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {result.totalCorrect}/{result.totalItems} câu đúng
        </p>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          Đây là kết quả bài kiểm tra phiên bản cũ, không có ước tính CEFR theo từng cấp độ.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {measuredStats.map((stat) => (
          <div key={stat.skill} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <h3 className="text-base font-semibold text-foreground">{getSkillLabel(stat.skill)}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {stat.correctCount}/{stat.totalCount} câu đúng · {stat.scorePercent}%
            </p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h3 className="text-base font-semibold text-foreground">Kỹ năng Viết</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Chưa được đánh giá. Bài kiểm tra phiên bản cũ có thể đã chấm câu Viết theo đáp án chính xác,
          nhưng kết quả đó không được dùng làm ước tính năng lực Viết.
        </p>
      </div>
    </div>
  )
}

function PlacementResultView({ result }: { result: SubmitPlacementResponse }) {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Placement test</p>
        <h1 className="mt-2 text-2xl font-bold text-foreground">Kết quả bài kiểm tra đầu vào</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
          Kết quả được dùng để gợi ý khóa học phù hợp và không thay thế chứng chỉ năng lực chính thức.
        </p>
      </section>

      {result.formatVersion >= 2 ? <VersionTwoPlacementResult result={result} /> : <LegacyPlacementResult result={result} />}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link className="inline-flex items-center justify-center rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary/80" to="/student">
          Quay lại dashboard
        </Link>
        <Link className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90" to="/student/course-recommendations">
          Xem khóa học AI đề xuất
        </Link>
      </div>
    </div>
  )
}

export function StudentPlacementTestPage() {
  const mountedRef = useRef(false)
  const loadRunRef = useRef(0)
  const startAttemptRef = useRef<ReturnType<typeof startPlacement> | null>(null)
  const [attempt, setAttempt] = useState<PlacementAttempt | null>(null)
  const [answers, setAnswers] = useState<PlacementAnswerState>({})
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitResult, setSubmitResult] = useState<SubmitPlacementResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const loadRun = loadRunRef.current + 1
    loadRunRef.current = loadRun

    void (async () => {
      setLoading(true)
      setError(null)
      try {
        const statusResponse = await getPlacementStatus()
        if (cancelled || loadRunRef.current !== loadRun) return

        let attemptResponse: Awaited<ReturnType<typeof startPlacement>>
        if (statusResponse.data.activeAttemptId) {
          attemptResponse = await getPlacementAttempt(statusResponse.data.activeAttemptId)
        } else {
          if (!startAttemptRef.current) {
            startAttemptRef.current = startPlacement().catch((err) => {
              startAttemptRef.current = null
              throw err
            })
          }
          attemptResponse = await startAttemptRef.current
        }
        if (cancelled || loadRunRef.current !== loadRun) return
        const sortedQuestions = [...attemptResponse.data.questions].sort((left, right) => left.sequenceOrder - right.sequenceOrder)
        const nextAttempt = { ...attemptResponse.data, questions: sortedQuestions }
        setAttempt(nextAttempt)
        setAnswers(getInitialAnswers(sortedQuestions))
        setRemainingSeconds(Math.max(0, nextAttempt.remainingSeconds))
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err, 'Không thể tải bài kiểm tra đầu vào.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!attempt || submitResult || submitting || remainingSeconds <= 0) return

    const intervalId = window.setInterval(() => {
      setRemainingSeconds((currentSeconds) => {
        if (currentSeconds <= 1) {
          window.clearInterval(intervalId)
          return 0
        }
        return currentSeconds - 1
      })
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [attempt, remainingSeconds, submitResult, submitting])

  function updateTextAnswer(questionId: number, answerText: string) {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [questionId]: { ...getAnswerValue(currentAnswers, questionId), answerText },
    }))
  }

  function updateSelectedOption(questionId: number, selectedOptionId: number) {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [questionId]: { ...getAnswerValue(currentAnswers, questionId), selectedOptionId },
    }))
  }

  function toggleSelectedOption(questionId: number, selectedOptionId: number) {
    setAnswers((currentAnswers) => {
      const currentAnswer = getAnswerValue(currentAnswers, questionId)
      const selectedOptionIds = currentAnswer.selectedOptionIds.includes(selectedOptionId)
        ? currentAnswer.selectedOptionIds.filter((optionId) => optionId !== selectedOptionId)
        : [...currentAnswer.selectedOptionIds, selectedOptionId]
      return {
        ...currentAnswers,
        [questionId]: { ...currentAnswer, selectedOptionIds },
      }
    })
  }

  async function handleSubmit() {
    if (!attempt || submitting) return

    const answered = attempt.questions.filter((question) => isQuestionAnswered(question, answers)).length
    if (answered === 0 && !window.confirm('Bạn chưa trả lời câu nào. Bạn vẫn muốn nộp bài chứ?')) {
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const response = await submitPlacementAttempt(attempt.id, { answers: buildSubmitAnswers(attempt.questions, answers) })
      if (mountedRef.current) setSubmitResult(response.data)
    } catch (err) {
      if (mountedRef.current) setError(getApiErrorMessage(err, 'Không thể nộp bài kiểm tra đầu vào.'))
    } finally {
      if (mountedRef.current) setSubmitting(false)
    }
  }

  if (error && !attempt) {
    return (
      <div role="alert">
        <Alert>{error}</Alert>
      </div>
    )
  }

  if (loading || !attempt) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    )
  }

  if (submitResult) {
    return <PlacementResultView result={submitResult} />
  }

  const questionCount = attempt.questions.length
  const answeredCount = attempt.questions.filter((question) => isQuestionAnswered(question, answers)).length
  const progressPercent = questionCount === 0 ? 0 : Math.round((answeredCount / questionCount) * 100)
  const timerExpired = remainingSeconds <= 0
  const durationMinutes = attempt.durationSeconds > 0 ? Math.round(attempt.durationSeconds / 60) : null
  const questionNumberById = new Map(attempt.questions.map((question, index) => [question.id, index + 1]))

  function renderQuestion(question: PlacementQuestion) {
    const questionNumber = questionNumberById.get(question.id) ?? 0
    const labelId = `placement-question-${question.id}`
    const answer = getAnswerValue(answers, question.id)
    const multipleSelect = isMultipleSelectQuestion(question)
    const optionQuestion = isOptionQuestion(question)

    return (
      <section key={question.id} id={labelId} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">Câu {questionNumber}</span>
              <span className="rounded-full bg-muted px-3 py-1 text-foreground">{getQuestionTypeLabel(question.type)}</span>
              <span className="rounded-full bg-info-background px-3 py-1 text-info-foreground">{getSkillLabel(question.skill)}</span>
              {question.cefrLevel ? (
                <span className="rounded-full border border-border px-3 py-1 text-foreground">CEFR {question.cefrLevel}</span>
              ) : null}
            </div>
            {question.knowledgePoint ? <p className="mt-3 text-xs font-medium text-muted-foreground">{question.knowledgePoint}</p> : null}
            <h2 className="mt-2 whitespace-pre-wrap text-lg font-bold text-foreground">{question.questionText}</h2>
          </div>
        </div>

        {question.listeningAudioUrl ? (
          <PlacementListeningAudio audioUrl={question.listeningAudioUrl} questionNumber={questionNumber} />
        ) : null}

        <div className="mt-5">
          {optionQuestion ? (
            <div className="space-y-3" role={multipleSelect ? 'group' : 'radiogroup'} aria-labelledby={labelId}>
              {question.options.map((option) => {
                const selected = multipleSelect ? answer.selectedOptionIds.includes(option.id) : answer.selectedOptionId === option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    role={multipleSelect ? 'checkbox' : 'radio'}
                    className={`w-full rounded-xl border p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      selected ? 'border-primary bg-primary/10' : 'border-border bg-card hover:border-ring/50 hover:bg-muted'
                    }`}
                    aria-checked={selected}
                    onClick={() => (multipleSelect ? toggleSelectedOption(question.id, option.id) : updateSelectedOption(question.id, option.id))}
                  >
                    <span className="text-sm font-semibold text-foreground">{option.optionText}</span>
                  </button>
                )
              })}
            </div>
          ) : question.type === 'TRANSLATION' || question.type === 'SHORT_ANSWER' ? (
            <textarea
              className="min-h-32 w-full rounded-xl border border-border px-4 py-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
              aria-labelledby={labelId}
              value={answer.answerText}
              onChange={(event) => updateTextAnswer(question.id, event.target.value)}
              placeholder="Nhập câu trả lời của bạn"
            />
          ) : (
            <input
              className="w-full rounded-xl border border-border px-4 py-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
              aria-labelledby={labelId}
              value={answer.answerText}
              onChange={(event) => updateTextAnswer(question.id, event.target.value)}
              placeholder="Nhập đáp án của bạn"
            />
          )}
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Placement test</p>
              <h1 className="mt-2 text-2xl font-bold text-gray-900">Bài kiểm tra đầu vào</h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-gray-600">
                {attempt.formatVersion >= 2
                  ? `Bài kiểm tra gồm ${questionCount} câu hỏi thuộc 4 kỹ năng, tối đa ${durationMinutes ?? 45} phút. Kết quả là ước tính năng lực, không phải chứng nhận CEFR.`
                  : `Hoàn thành ${questionCount} câu hỏi để AI phân tích năng lực hiện tại và đề xuất khóa học phù hợp nhất.`}
              </p>
            </div>
            <div className="rounded-2xl bg-white px-5 py-4 text-center shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">Thời gian còn lại</p>
              <p className={`mt-1 text-2xl font-bold ${timerExpired ? 'text-red-700' : 'text-violet-800'}`}>{formatDuration(remainingSeconds)}</p>
            </div>
          </div>

          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium text-gray-700">Tiến độ trả lời</span>
              <span className="font-semibold text-gray-900">
                {answeredCount}/{questionCount}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent}>
              <div className="h-full rounded-full bg-indigo-600" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
        </div>
      </section>

      {error ? (
        <div role="alert">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {timerExpired ? (
        <div role="alert">
          <Alert>Thời gian làm bài đã hết. Vui lòng nộp các câu trả lời hiện tại.</Alert>
        </div>
      ) : null}

      {questionCount === 0 ? (
        <section className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-gray-600">Bài kiểm tra hiện chưa có câu hỏi.</p>
          <Link className="mt-4 inline-flex items-center justify-center rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800" to="/student">
            Quay lại dashboard
          </Link>
        </section>
      ) : attempt.formatVersion >= 2 ? (
        <div className="space-y-8">
          {groupQuestionsBySkill(attempt.questions).map((group) => {
            const levelRange = getLevelRange(group.questions)
            return (
              <section key={group.skill} className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-gray-200 pb-3">
                  <h2 className="text-xl font-semibold text-gray-900">{getSkillLabel(group.skill)}</h2>
                  <p className="text-sm text-gray-600">
                    {group.questions.length} câu{levelRange ? ` · CEFR ${levelRange}` : ''}
                  </p>
                </div>
                {group.questions.map(renderQuestion)}
              </section>
            )
          })}
        </div>
      ) : (
        <div className="space-y-4">{attempt.questions.map(renderQuestion)}</div>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link className="inline-flex items-center justify-center rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-300" to="/student">
          Quay lại dashboard
        </Link>
        <div className="flex flex-col items-end gap-2">
          {answeredCount < questionCount ? (
            <p className="text-xs text-muted-foreground">
              Bạn còn {questionCount - answeredCount} câu chưa trả lời. Chỉ các câu đã trả lời được gửi đi.
            </p>
          ) : null}
          <Button loading={submitting} disabled={questionCount === 0} onClick={() => void handleSubmit()}>
            Nộp bài
          </Button>
        </div>
      </div>
    </div>
  )
}
