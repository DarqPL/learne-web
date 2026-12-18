import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Alert, AlertDescription } from '@/components/shadcn/ui/alert'
import { Badge } from '@/components/shadcn/ui/badge'
import { Button } from '@/components/shadcn/ui/button'
import { Input } from '@/components/shadcn/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/shadcn/ui/sheet'
import { Skeleton } from '@/components/shadcn/ui/skeleton'
import { Spinner } from '@/components/shadcn/ui/spinner'
import { getApiErrorMessage } from '../../../lib/api/client'
import { getTeacherLessonAttempts, getTeacherQuizAttemptDetail } from '../../../lib/api/teacherAnalyticsApi'
import type {
  TeacherAttemptResultFilter,
  TeacherLessonAttemptsPage,
  TeacherQuizAnswerDetail,
  TeacherQuizAttemptDetail,
} from '../../../lib/api/types'
import { questionTypeLabels } from '../content/contentLabels'
import {
  formatDurationSeconds,
  formatVietnamDateTime,
  getVietnamMonthRangeIso,
  getVietnamTodayIso,
} from '../content/lessonAttemptAnalyticsUtils'

const PAGE_SIZE = 10
const LIST_ERROR_FALLBACK = 'Không thể tải dữ liệu làm bài kiểm tra.'
const DETAIL_ERROR_FALLBACK = 'Không thể tải câu trả lời.'
const FILTERS_ID = 'lesson-attempt-filters'

interface LessonAttemptAnalyticsPanelProps {
  courseId: number
  lessonId: number
  revisionId?: number | null
  courseName?: string | null
  lessonTitle?: string | null
}

type DetailCacheEntry = TeacherQuizAttemptDetail | 'loading' | { error: string }

function isDetailErrorEntry(entry: DetailCacheEntry): entry is { error: string } {
  return typeof entry === 'object' && 'error' in entry
}

function isDetailLoadedEntry(entry: DetailCacheEntry | undefined): entry is TeacherQuizAttemptDetail {
  return typeof entry === 'object' && entry !== null && !('error' in entry)
}

function getSubmittedAnswerText(answer: TeacherQuizAnswerDetail): string {
  const answerText = answer.answerText?.trim()
  if (answerText) return answerText
  const optionText = answer.selectedOptionText?.trim()
  if (optionText) return optionText
  return 'Không có câu trả lời'
}

function getCorrectAnswerText(answer: TeacherQuizAnswerDetail): string {
  const answerText = answer.correctAnswer?.trim()
  if (answerText) return answerText
  const optionText = answer.correctOptionText?.trim()
  if (optionText) return optionText
  return 'Không có đáp án hiển thị'
}

export function LessonAttemptAnalyticsPanel({
  courseId,
  lessonId,
  revisionId,
  courseName,
  lessonTitle,
}: LessonAttemptAnalyticsPanelProps) {
  const [page, setPage] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [appliedQuery, setAppliedQuery] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [resultFilter, setResultFilter] = useState<TeacherAttemptResultFilter>('ALL')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)

  const [data, setData] = useState<TeacherLessonAttemptsPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [detailCache, setDetailCache] = useState<Record<number, DetailCacheEntry>>({})
  const [openAttemptId, setOpenAttemptId] = useState<number | null>(null)
  const detailContextVersionRef = useRef(0)
  const detailContextMountedRef = useRef(false)

  const rangeInvalid = Boolean(fromDate && toDate && fromDate > toDate)

  useEffect(() => {
    const isContextChange = detailContextMountedRef.current
    detailContextMountedRef.current = true
    let cancelled = false
    if (isContextChange) {
      void (async () => {
        await Promise.resolve()
        if (cancelled) return
        setOpenAttemptId(null)
        setDetailCache({})
      })()
    }
    return () => {
      cancelled = true
      detailContextVersionRef.current += 1
    }
  }, [courseId, lessonId, revisionId])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      await Promise.resolve()
      if (cancelled) return
      if (rangeInvalid) {
        setLoading(false)
        setError(null)
        setData(null)
        return
      }

      setLoading(true)
      setError(null)

      const params: {
        revisionId?: number
        q?: string
        from?: string
        to?: string
        result?: TeacherAttemptResultFilter
        page?: number
        size?: number
      } = { page, size: PAGE_SIZE }
      if (revisionId != null) params.revisionId = revisionId
      if (appliedQuery) params.q = appliedQuery
      if (fromDate) params.from = fromDate
      if (toDate) params.to = toDate
      if (resultFilter !== 'ALL') params.result = resultFilter

      try {
        const response = await getTeacherLessonAttempts(courseId, lessonId, params)
        if (cancelled) return
        setData(response.data)
      } catch (err) {
        if (!cancelled) {
          setError(getApiErrorMessage(err, LIST_ERROR_FALLBACK))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [courseId, lessonId, revisionId, page, appliedQuery, fromDate, toDate, resultFilter, reloadToken, rangeInvalid])

  const loadAttemptDetail = async (attemptId: number) => {
    const contextVersion = detailContextVersionRef.current
    setDetailCache((current) => ({ ...current, [attemptId]: 'loading' }))
    try {
      const response = await getTeacherQuizAttemptDetail(attemptId)
      if (contextVersion !== detailContextVersionRef.current) return
      setDetailCache((current) => ({ ...current, [attemptId]: response.data }))
    } catch (err) {
      if (contextVersion !== detailContextVersionRef.current) return
      setDetailCache((current) => ({
        ...current,
        [attemptId]: { error: getApiErrorMessage(err, DETAIL_ERROR_FALLBACK) },
      }))
    }
  }

  const handleOpenDetail = (attemptId: number) => {
    setOpenAttemptId(attemptId)
    const cached = detailCache[attemptId]
    if (cached === undefined || isDetailErrorEntry(cached)) {
      void loadAttemptDetail(attemptId)
    }
  }

  const handleSearch = (event: FormEvent) => {
    event.preventDefault()
    setAppliedQuery(searchInput.trim())
    setPage(0)
  }

  const handleFromDateChange = (value: string) => {
    setFromDate(value)
    setPage(0)
  }

  const handleToDateChange = (value: string) => {
    setToDate(value)
    setPage(0)
  }

  const handleResultChange = (value: TeacherAttemptResultFilter) => {
    setResultFilter(value)
    setPage(0)
  }

  const handleToday = () => {
    const today = getVietnamTodayIso()
    setFromDate(today)
    setToDate(today)
    setPage(0)
  }

  const handleThisMonth = () => {
    const range = getVietnamMonthRangeIso()
    setFromDate(range.from)
    setToDate(range.to)
    setPage(0)
  }

  const handleResetFilters = () => {
    setSearchInput('')
    setAppliedQuery('')
    setFromDate('')
    setToDate('')
    setResultFilter('ALL')
    setPage(0)
  }

  const hasActiveFilters = appliedQuery !== '' || fromDate !== '' || toDate !== '' || resultFilter !== 'ALL'
  const activeFilterCount = [appliedQuery !== '', fromDate !== '', toDate !== '', resultFilter !== 'ALL'].filter(
    Boolean,
  ).length

  const openDetailEntry = openAttemptId === null ? undefined : detailCache[openAttemptId]
  const openAttemptDetail = isDetailLoadedEntry(openDetailEntry) ? openDetailEntry : null
  const openStudent =
    openAttemptId === null
      ? null
      : (data?.content.find((student) => student.attempts.some((attempt) => attempt.attemptId === openAttemptId)) ??
        null)
  const openAttemptSummary =
    openAttemptId === null
      ? null
      : (openStudent?.attempts.find((attempt) => attempt.attemptId === openAttemptId) ?? null)
  const sheetAttemptNumber = openAttemptDetail?.attemptNumber ?? openAttemptSummary?.attemptNumber ?? null
  const sheetStudentName = openAttemptDetail?.studentFullName ?? openStudent?.fullName ?? null
  const sheetStudentEmail = openAttemptDetail?.studentEmail ?? openStudent?.email ?? null
  const sheetSummary = openAttemptDetail ?? openAttemptSummary
  const lessonContextLabel = lessonTitle?.trim() || `Bài học #${lessonId}`
  const courseContextLabel = courseName?.trim()
  const sheetDescription = [
    courseContextLabel ? `${courseContextLabel} · ${lessonContextLabel}` : lessonContextLabel,
    sheetStudentEmail,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="space-y-3">
          <div className="flex min-w-0 flex-wrap items-end gap-2">
            <form className="flex min-w-0 flex-1 flex-wrap items-end gap-2" role="search" onSubmit={handleSearch}>
              <div className="min-w-[220px] flex-1">
                <label htmlFor="lesson-attempt-search" className="sr-only">
                  Tìm học viên
                </label>
                <Input
                  id="lesson-attempt-search"
                  placeholder="Tìm theo tên hoặc email học viên"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                />
              </div>
              <Button type="submit" variant="outline">
                Tìm kiếm
              </Button>
            </form>
            <Button
              type="button"
              variant="outline"
              aria-expanded={filtersOpen}
              aria-controls={filtersOpen ? FILTERS_ID : undefined}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              Bộ lọc
              {activeFilterCount > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-xs font-semibold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </Button>
          </div>

          {filtersOpen ? (
            <div id={FILTERS_ID} className="flex flex-wrap items-end gap-2 border-t border-gray-100 pt-3">
              <div>
                <label htmlFor="lesson-attempt-from" className="mb-1 block text-xs font-medium text-gray-600">
                  Từ ngày
                </label>
                <Input
                  id="lesson-attempt-from"
                  type="date"
                  className="w-40"
                  value={fromDate}
                  onChange={(event) => handleFromDateChange(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="lesson-attempt-to" className="mb-1 block text-xs font-medium text-gray-600">
                  Đến ngày
                </label>
                <Input
                  id="lesson-attempt-to"
                  type="date"
                  className="w-40"
                  value={toDate}
                  onChange={(event) => handleToDateChange(event.target.value)}
                />
              </div>
              <Button type="button" variant="outline" onClick={handleToday}>
                Hôm nay
              </Button>
              <Button type="button" variant="outline" onClick={handleThisMonth}>
                Tháng này
              </Button>
              <Button type="button" variant="outline" onClick={handleResetFilters}>
                Xóa lọc
              </Button>
              <div>
                <label htmlFor="lesson-attempt-result" className="mb-1 block text-xs font-medium text-gray-600">
                  Kết quả
                </label>
                <select
                  id="lesson-attempt-result"
                  className="h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  value={resultFilter}
                  onChange={(event) => handleResultChange(event.target.value as TeacherAttemptResultFilter)}
                >
                  <option value="ALL">Tất cả kết quả</option>
                  <option value="PASSED">Đạt</option>
                  <option value="FAILED">Chưa đạt</option>
                </select>
              </div>
            </div>
          ) : null}

          {rangeInvalid ? (
            <Alert variant="destructive">
              <AlertDescription>Từ ngày không được sau Đến ngày.</AlertDescription>
            </Alert>
          ) : null}
        </div>
      </div>

      {rangeInvalid ? null : error ? (
        <Alert variant="destructive">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <AlertDescription>{error}</AlertDescription>
            <Button type="button" variant="outline" size="sm" onClick={() => setReloadToken((token) => token + 1)}>
              Thử lại
            </Button>
          </div>
        </Alert>
      ) : data === null ? (
        <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-20 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-gray-700">
              {data.totalElements} học viên · {data.totalAttempts} lượt làm
            </p>
            <div className="flex items-center gap-2">
              {loading ? <Spinner /> : null}
              <p className="text-xs text-gray-500">Số liệu theo bộ lọc hiện tại.</p>
            </div>
          </div>

          {data.content.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-600">
              {hasActiveFilters
                ? 'Không tìm thấy lượt làm phù hợp với bộ lọc.'
                : 'Chưa có học viên nào làm bài kiểm tra này.'}
            </div>
          ) : (
            <div className="space-y-3">
              {data.content.map((student) => (
                <article key={student.studentId} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-gray-900">{student.fullName}</h3>
                      <p className="mt-0.5 text-sm text-gray-600">{student.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Số lần làm</p>
                        <p className="text-sm font-semibold text-gray-900">{student.attemptCount}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Điểm cao nhất</p>
                        <p className="text-sm font-semibold text-gray-900">{student.bestScorePercent}%</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Kết quả mới nhất</p>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-sm font-semibold text-gray-900">{student.latestScorePercent}%</span>
                          <Badge variant={student.latestPassed ? 'success' : 'destructive'}>
                            {student.latestPassed ? 'Đạt' : 'Chưa đạt'}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {student.attempts.map((attempt) => (
                      <div
                        key={attempt.attemptId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-700">
                          <span className="font-semibold text-gray-900">Lần {attempt.attemptNumber}</span>
                          <span>{formatVietnamDateTime(attempt.submittedAt)}</span>
                          <span className="inline-flex items-center gap-1 text-gray-500">
                            Thời gian
                            <span className="text-gray-700">{formatDurationSeconds(attempt.durationSeconds)}</span>
                          </span>
                          <span className="font-medium text-gray-900">{attempt.scorePercent}%</span>
                          <span className="text-xs font-medium text-gray-500">+{attempt.earnedXp} XP</span>
                          <Badge variant={attempt.passed ? 'success' : 'destructive'}>
                            {attempt.passed ? 'Đạt' : 'Chưa đạt'}
                          </Badge>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-haspopup="dialog"
                          onClick={() => handleOpenDetail(attempt.attemptId)}
                        >
                          Xem chi tiết
                        </Button>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}

          {data.totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 0}
                onClick={() => setPage((current) => Math.max(0, current - 1))}
              >
                Trang trước
              </Button>
              <span className="text-sm text-gray-600">
                Trang {data.page + 1} / {data.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= data.totalPages - 1}
                onClick={() => setPage((current) => current + 1)}
              >
                Trang sau
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Sheet
        open={openAttemptId !== null}
        onOpenChange={(open) => {
          if (!open) setOpenAttemptId(null)
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col overflow-hidden sm:max-w-3xl">
          <SheetHeader className="shrink-0 border-b border-gray-200 p-4 pr-10">
            <SheetTitle className="text-lg">
              {sheetAttemptNumber !== null && sheetStudentName
                ? `Lần ${sheetAttemptNumber} · ${sheetStudentName}`
                : 'Chi tiết lượt làm bài'}
            </SheetTitle>
            <SheetDescription>{sheetDescription}</SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {sheetSummary ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
                <span>{formatVietnamDateTime(sheetSummary.submittedAt)}</span>
                <span className="inline-flex items-center gap-1 text-gray-500">
                  Thời gian
                  <span className="text-gray-700">{formatDurationSeconds(sheetSummary.durationSeconds)}</span>
                </span>
                <span className="font-semibold text-gray-900">{sheetSummary.scorePercent}%</span>
                <Badge variant={sheetSummary.passed ? 'success' : 'destructive'}>
                  {sheetSummary.passed ? 'Đạt' : 'Chưa đạt'}
                </Badge>
                <span className="text-xs font-medium text-gray-500">+{sheetSummary.earnedXp} XP</span>
              </div>
            ) : null}

            {openAttemptId === null ? null : openDetailEntry === undefined || openDetailEntry === 'loading' ? (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Spinner />
                <span>Đang tải câu trả lời...</span>
              </div>
            ) : isDetailErrorEntry(openDetailEntry) ? (
              <Alert variant="destructive">
                <div className="space-y-2">
                  <AlertDescription>{openDetailEntry.error}</AlertDescription>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void loadAttemptDetail(openAttemptId)}
                  >
                    Thử lại
                  </Button>
                </div>
              </Alert>
            ) : openAttemptDetail ? (
              openAttemptDetail.answers.length === 0 ? (
                <p className="text-sm text-gray-600">Chưa có câu trả lời nào để hiển thị.</p>
              ) : (
                <div className="space-y-3">
                  {openAttemptDetail.answers.map((answer, index) => (
                    <article key={`${answer.questionId}-${index}`} className="rounded-xl border border-gray-200 bg-white p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                          <Badge variant={answer.correct ? 'success' : 'destructive'}>
                            {answer.correct ? 'Đúng' : 'Chưa đúng'}
                          </Badge>
                          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-gray-700">
                            {questionTypeLabels[answer.type]}
                          </span>
                          <span className="text-gray-500">Câu {index + 1}</span>
                        </div>
                        <div className="text-right text-sm">
                          <span className="font-semibold text-gray-900">{answer.scorePercent}%</span>
                          <span className="ml-2 text-xs font-medium text-gray-500">+{answer.earnedXp} XP</span>
                        </div>
                      </div>

                      <h4 className="mt-3 whitespace-pre-wrap text-base font-semibold text-gray-900">
                        {answer.questionText}
                      </h4>

                      <div className="mt-3 grid gap-3 lg:grid-cols-2">
                        <div className="rounded-lg bg-gray-50 p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Câu trả lời của học viên
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm font-medium text-gray-900">
                            {getSubmittedAnswerText(answer)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Đáp án đúng</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm font-medium text-gray-900">
                            {getCorrectAnswerText(answer)}
                          </p>
                        </div>
                      </div>

                      {answer.feedback || answer.explanation ? (
                        <div className="mt-3 space-y-2">
                          {answer.feedback ? (
                            <div className="rounded-lg border border-indigo-100 bg-indigo-50 p-3">
                              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                                Phản hồi
                              </p>
                              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-indigo-900">
                                {answer.feedback}
                              </p>
                            </div>
                          ) : null}
                          {answer.explanation ? (
                            <div className="rounded-lg border border-amber-100 bg-amber-50 p-3">
                              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                                Giải thích
                              </p>
                              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-amber-900">
                                {answer.explanation}
                              </p>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              )
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </section>
  )
}
