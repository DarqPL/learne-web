import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, AlertDescription } from '@/components/shadcn/ui/alert'
import { Button } from '@/components/shadcn/ui/button'
import { Skeleton } from '@/components/shadcn/ui/skeleton'
import { getApiErrorMessage } from '../../../lib/api/client'
import { getTeacherLessonAttempts } from '../../../lib/api/teacherAnalyticsApi'
import type { TeacherLessonAttemptsPage } from '../../../lib/api/types'

export interface LessonAttemptSummaryCardProps {
  courseId: number
  lessonId: number
  revisionId?: number | null
}

export function LessonAttemptSummaryCard({ courseId, lessonId, revisionId }: LessonAttemptSummaryCardProps) {
  const [summary, setSummary] = useState<TeacherLessonAttemptsPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      await Promise.resolve()
      if (cancelled) return

      setSummary(null)
      setError(null)
      setLoading(true)

      try {
        const response = await getTeacherLessonAttempts(
          courseId,
          lessonId,
          revisionId != null ? { revisionId, page: 0, size: 1 } : { page: 0, size: 1 },
        )
        if (cancelled) return
        setSummary(response.data)
      } catch (err) {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Không thể tải tóm tắt bài làm.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [courseId, lessonId, revisionId])

  const searchParams = new URLSearchParams({
    courseId: String(courseId),
    lessonId: String(lessonId),
  })
  if (revisionId != null) searchParams.set('revisionId', String(revisionId))
  const attemptsHref = `/teacher/attempts?${searchParams.toString()}`

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-gray-900">Bài làm của học viên</h2>
          <p className="mt-1 text-sm text-gray-600">
            Theo dõi số học viên đã làm bài và tổng số lượt làm của bài học này.
          </p>
          <div className="mt-3">
            {loading ? (
              <Skeleton className="h-5 w-48" />
            ) : error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : summary ? (
              <p className="text-sm font-medium text-gray-700">
                {summary.totalElements} học viên · {summary.totalAttempts} lượt làm
              </p>
            ) : null}
          </div>
        </div>
        <Button asChild>
          <Link to={attemptsHref}>Xem bài làm học viên</Link>
        </Button>
      </div>
    </section>
  )
}
