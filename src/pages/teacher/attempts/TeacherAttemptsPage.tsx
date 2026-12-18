import { useEffect, useState, type ChangeEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alert, AlertDescription, AlertTitle } from '@/components/shadcn/ui/alert'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '@/components/shadcn/ui/breadcrumb'
import { Button } from '@/components/shadcn/ui/button'
import { Card, CardContent } from '@/components/shadcn/ui/card'
import { Skeleton } from '@/components/shadcn/ui/skeleton'
import { Spinner } from '@/components/shadcn/ui/spinner'
import { getApiErrorMessage } from '../../../lib/api/client'
import { getTeacherCourse, listTeacherCourses } from '../../../lib/api/teacherContentApi'
import type { TeacherCourse } from '../../../lib/api/types'
import { isRevisionBackedCourse } from '../content/contentUtils'
import { LessonAttemptAnalyticsPanel } from './LessonAttemptAnalyticsPanel'

const COURSE_PAGE_SIZE = 50
const MAX_COURSE_PAGES = 100

function parsePositiveInt(value: string | null | undefined): number | null {
  if (!value) return null
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

async function loadAllCourses(): Promise<TeacherCourse[]> {
  const courses: TeacherCourse[] = []
  const seenCursors = new Set<string>()
  let cursor: string | undefined

  for (let page = 0; page < MAX_COURSE_PAGES; page += 1) {
    const response = await listTeacherCourses({ size: COURSE_PAGE_SIZE, cursor })
    courses.push(...response.data.content)

    const nextCursor = response.data.nextCursor
    if (!response.data.hasNext || !nextCursor) break
    if (seenCursors.has(nextCursor)) break

    seenCursors.add(nextCursor)
    cursor = nextCursor
  }

  return courses
}

function getNonPlacementLessons(course: TeacherCourse) {
  return course.topics.flatMap((topic) => topic.lessons.filter((lesson) => !lesson.placementTest))
}

export function TeacherAttemptsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [courses, setCourses] = useState<TeacherCourse[] | null>(null)
  const [coursesError, setCoursesError] = useState<string | null>(null)
  const [coursesReloadToken, setCoursesReloadToken] = useState(0)

  const [courseDetail, setCourseDetail] = useState<TeacherCourse | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<{ courseId: number; message: string } | null>(null)
  const [detailReloadToken, setDetailReloadToken] = useState(0)

  const queryCourseId = parsePositiveInt(searchParams.get('courseId'))
  const queryLessonId = parsePositiveInt(searchParams.get('lessonId'))
  const effectiveCourseId =
    courses === null
      ? null
      : (courses.find((course) => course.id === queryCourseId)?.id ?? courses[0]?.id ?? null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      await Promise.resolve()
      if (cancelled) return

      setCourses(null)
      setCoursesError(null)

      try {
        const loadedCourses = await loadAllCourses()
        if (!cancelled) setCourses(loadedCourses)
      } catch (err) {
        if (!cancelled) {
          setCourses([])
          setCoursesError(getApiErrorMessage(err, 'Không thể tải danh sách khóa học.'))
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [coursesReloadToken])

  useEffect(() => {
    if (courses === null || effectiveCourseId === null || queryCourseId === effectiveCourseId) return

    let cancelled = false
    void (async () => {
      await Promise.resolve()
      if (cancelled) return

      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('courseId', String(effectiveCourseId))
          return next
        },
        { replace: true },
      )
    })()

    return () => {
      cancelled = true
    }
  }, [courses, effectiveCourseId, queryCourseId, setSearchParams])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      await Promise.resolve()
      if (cancelled) return

      setCourseDetail(null)
      setDetailError(null)

      if (effectiveCourseId === null) {
        setDetailLoading(false)
        return
      }

      setDetailLoading(true)
      try {
        const response = await getTeacherCourse(effectiveCourseId)
        if (!cancelled) {
          setCourseDetail(response.data)
          setDetailLoading(false)
        }
      } catch (err) {
        if (!cancelled) {
          setDetailError({
            courseId: effectiveCourseId,
            message: getApiErrorMessage(err, 'Không thể tải khóa học.'),
          })
          setDetailLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [effectiveCourseId, detailReloadToken])

  const currentCourse =
    courseDetail !== null && courseDetail.id === effectiveCourseId ? courseDetail : null
  const currentDetailError =
    detailError !== null && detailError.courseId === effectiveCourseId ? detailError.message : null
  const lessons = currentCourse ? getNonPlacementLessons(currentCourse) : []
  const selectedLessonId = currentCourse
    ? (lessons.find((lesson) => lesson.id === queryLessonId)?.id ?? lessons[0]?.id ?? null)
    : null
  const selectedLesson =
    selectedLessonId === null ? null : (lessons.find((lesson) => lesson.id === selectedLessonId) ?? null)
  const revisionId =
    currentCourse && isRevisionBackedCourse(currentCourse) ? currentCourse.latestRevisionId : null
  const lessonSelectPlaceholder = currentDetailError
    ? 'Không tải được bài học'
    : detailLoading || currentCourse === null
      ? 'Đang tải bài học...'
      : 'Chưa có bài học'

  useEffect(() => {
    if (effectiveCourseId === null || currentCourse === null) return
    if (queryCourseId !== effectiveCourseId) return

    const desiredLessonParam = selectedLessonId === null ? null : String(selectedLessonId)
    const desiredRevisionParam = revisionId === null ? null : String(revisionId)
    if (
      searchParams.get('lessonId') === desiredLessonParam &&
      searchParams.get('revisionId') === desiredRevisionParam
    ) {
      return
    }

    let cancelled = false
    void (async () => {
      await Promise.resolve()
      if (cancelled) return

      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (selectedLessonId === null) next.delete('lessonId')
          else next.set('lessonId', String(selectedLessonId))
          if (revisionId === null) next.delete('revisionId')
          else next.set('revisionId', String(revisionId))
          return next
        },
        { replace: true },
      )
    })()

    return () => {
      cancelled = true
    }
  }, [currentCourse, effectiveCourseId, queryCourseId, revisionId, searchParams, selectedLessonId, setSearchParams])

  const handleCourseChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextCourseId = parsePositiveInt(event.target.value)
    if (nextCourseId === null) return

    setCourseDetail(null)
    setDetailError(null)
    setDetailLoading(true)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('courseId', String(nextCourseId))
        next.delete('lessonId')
        next.delete('revisionId')
        return next
      },
      { replace: true },
    )
  }

  const handleLessonChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextLessonId = parsePositiveInt(event.target.value)
    if (nextLessonId === null || effectiveCourseId === null) return

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('courseId', String(effectiveCourseId))
        next.set('lessonId', String(nextLessonId))
        if (revisionId === null) next.delete('revisionId')
        else next.set('revisionId', String(revisionId))
        return next
      },
      { replace: true },
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="flex flex-col gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>Bài làm</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Bài làm học viên</h1>
            <p className="text-sm text-muted-foreground">
              Theo dõi kết quả làm bài của học viên theo từng khóa học và bài học.
            </p>
          </div>
        </div>
      </section>

      {coursesError ? (
        <Alert variant="destructive">
          <AlertTitle>Không thể tải danh sách khóa học</AlertTitle>
          <AlertDescription className="text-destructive">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{coursesError}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCoursesReloadToken((token) => token + 1)}
              >
                Thử lại
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : courses === null ? (
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-sm">
          Chưa có khóa học nào.
        </div>
      ) : (
        <>
          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <label htmlFor="teacher-attempts-course" className="text-sm font-medium text-foreground">
                    Khóa học
                  </label>
                  <select
                    id="teacher-attempts-course"
                    className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    value={effectiveCourseId ?? ''}
                    onChange={handleCourseChange}
                  >
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <label htmlFor="teacher-attempts-lesson" className="text-sm font-medium text-foreground">
                    Bài học
                  </label>
                  <select
                    id="teacher-attempts-lesson"
                    className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    value={selectedLessonId ?? ''}
                    disabled={detailLoading || selectedLessonId === null}
                    onChange={handleLessonChange}
                  >
                    {selectedLessonId === null ? (
                      <option value="">{lessonSelectPlaceholder}</option>
                    ) : null}
                    {lessons.map((lesson) => (
                      <option key={lesson.id} value={lesson.id}>
                        {lesson.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {currentDetailError ? (
            <Alert variant="destructive">
              <AlertTitle>Không thể tải khóa học</AlertTitle>
              <AlertDescription className="text-destructive">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>{currentDetailError}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDetailError(null)
                      setDetailLoading(true)
                      setDetailReloadToken((token) => token + 1)
                    }}
                  >
                    Thử lại
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : detailLoading || currentCourse === null ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white p-8 text-sm text-muted-foreground shadow-sm">
              <Spinner />
              <span>Đang tải dữ liệu khóa học...</span>
            </div>
          ) : selectedLessonId === null ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-sm">
              Khóa học này chưa có bài học.
            </div>
          ) : (
            <LessonAttemptAnalyticsPanel
              key={`${currentCourse.id}:${selectedLessonId}:${revisionId ?? 'live'}`}
              courseId={currentCourse.id}
              lessonId={selectedLessonId}
              revisionId={revisionId}
              courseName={currentCourse.name}
              lessonTitle={selectedLesson?.title ?? null}
            />
          )}
        </>
      )}
    </div>
  )
}
