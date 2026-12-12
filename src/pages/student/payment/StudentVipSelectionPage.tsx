import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, CheckCircle2, Crown, RefreshCw, XCircle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '../../../components/shadcn/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../components/shadcn/ui/alert-dialog'
import { Badge } from '../../../components/shadcn/ui/badge'
import { Button } from '../../../components/shadcn/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/shadcn/ui/card'
import { Skeleton } from '../../../components/shadcn/ui/skeleton'
import { getApiErrorMessage } from '../../../lib/api/client'
import { getStudentSubscription } from '../../../lib/api/studentMonetizationApi'
import { listStudentCourses } from '../../../lib/api/studentLearningApi'
import { listVipSelections, removeVipSelection, selectVipCourse } from '../../../lib/api/studentVipApi'
import type { StudentCourseSummary, SubscriptionSummaryResponse, VipCourseSelection } from '../../../lib/api/types'
import { formatVnd } from './paymentUtils'

const LEVELS = ['A2', 'B1', 'B2', 'C1', 'C2'] as const
const QUOTAS: Record<string, number> = { A2: 2, B1: 1, B2: 1, C1: 1, C2: 1 }
const PAGE_SIZE = 50

export function StudentVipSelectionPage() {
  const [subscription, setSubscription] = useState<SubscriptionSummaryResponse | null>(null)
  const [selections, setSelections] = useState<VipCourseSelection[]>([])
  const [courses, setCourses] = useState<StudentCourseSummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busyCourseId, setBusyCourseId] = useState<number | null>(null)
  const [replaceTarget, setReplaceTarget] = useState<VipCourseSelection | null>(null)
  const [removeTarget, setRemoveTarget] = useState<VipCourseSelection | null>(null)
  const [removing, setRemoving] = useState(false)

  const refreshSelections = useCallback(async () => {
    const response = await listVipSelections()
    setSelections(response.data)
  }, [])

  const loadCourses = useCallback(async (cursor?: string) => {
    const response = await listStudentCourses({ size: PAGE_SIZE, ...(cursor ? { cursor } : {}) })
    setCourses((current) => (cursor ? [...current, ...response.data.content] : response.data.content))
    setNextCursor(response.data.nextCursor)
    setHasNext(response.data.hasNext)
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const [subscriptionResponse, selectionsResponse, coursesResponse] = await Promise.all([
          getStudentSubscription(),
          listVipSelections(),
          listStudentCourses({ size: PAGE_SIZE }),
        ])
        if (cancelled) return
        setSubscription(subscriptionResponse.data)
        setSelections(selectionsResponse.data)
        setCourses(coursesResponse.data.content)
        setNextCursor(coursesResponse.data.nextCursor)
        setHasNext(coursesResponse.data.hasNext)
      } catch (err) {
        if (!cancelled) setLoadError(getApiErrorMessage(err, 'Không thể tải khóa học VIP.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const selectedCourseIds = new Set(selections.map((selection) => selection.courseId))
  const selectedCountByLevel = selections.reduce<Record<string, number>>((counts, selection) => {
    counts[selection.level] = (counts[selection.level] ?? 0) + 1
    return counts
  }, {})

  const eligibleCourses = courses.filter(
    (course) =>
      course.pricingType === 'PAID' &&
      course.level !== 'A1' &&
      QUOTAS[course.level] !== undefined &&
      course.accessStatus !== 'OWNED' &&
      !selectedCourseIds.has(course.id),
  )

  function levelIsFull(level: string): boolean {
    return (selectedCountByLevel[level] ?? 0) >= (QUOTAS[level] ?? 0)
  }

  function canPick(course: StudentCourseSummary): boolean {
    if (!replaceTarget) return !levelIsFull(course.level)
    return replaceTarget.level === course.level || !levelIsFull(course.level)
  }

  async function handlePick(course: StudentCourseSummary) {
    if (busyCourseId !== null) return
    setBusyCourseId(course.id)
    setActionError(null)
    setInfo(null)
    try {
      await selectVipCourse(course.id, replaceTarget?.id)
      setInfo(replaceTarget ? `Đã đổi sang khóa ${course.name}.` : `Đã chọn khóa ${course.name}.`)
      setReplaceTarget(null)
      await refreshSelections()
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Không thể cập nhật khóa học VIP.'))
    } finally {
      setBusyCourseId(null)
    }
  }

  async function handleRemove() {
    if (!removeTarget || removing) return
    setRemoving(true)
    setActionError(null)
    setInfo(null)
    try {
      await removeVipSelection(removeTarget.id)
      setInfo(`Đã bỏ chọn khóa ${removeTarget.courseName}.`)
      if (replaceTarget?.id === removeTarget.id) setReplaceTarget(null)
      setRemoveTarget(null)
      await refreshSelections()
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Không thể bỏ chọn khóa VIP.'))
    } finally {
      setRemoving(false)
    }
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return
    setLoadingMore(true)
    setActionError(null)
    try {
      await loadCourses(nextCursor)
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Không thể tải thêm khóa học.'))
    } finally {
      setLoadingMore(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-60 w-full" />
      </div>
    )
  }

  if (loadError) {
    return (
      <Alert variant="destructive">
        <XCircle aria-hidden="true" />
        <AlertTitle>Không thể tải khóa học VIP</AlertTitle>
        <AlertDescription>{loadError}</AlertDescription>
      </Alert>
    )
  }

  const hasActiveVip = subscription?.planCode === 'VIP'

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-amber-100 bg-gradient-to-br from-white via-amber-50 to-orange-50 p-6 shadow-sm sm:p-8">
        <Badge variant="secondary">
          <Crown aria-hidden="true" />
          Gói VIP
        </Badge>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Khóa học VIP</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Chọn khóa học trả phí theo hạn mức từng trình độ. A2 được chọn tối đa 2 khóa; mỗi trình độ B1, B2, C1, C2
          được chọn tối đa 1 khóa.
        </p>
        {subscription?.endsAt ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Hiệu lực đến {new Date(subscription.endsAt).toLocaleDateString('vi-VN')}.
          </p>
        ) : null}
      </section>

      {!hasActiveVip ? (
        <Alert>
          <Crown aria-hidden="true" />
          <AlertTitle>Gói VIP chưa hoạt động</AlertTitle>
          <AlertDescription>
            Bạn cần mua hoặc gia hạn gói VIP để chọn khóa học.{' '}
            <Link className="font-semibold underline underline-offset-4" to="/student/subscription">
              Xem các gói học
            </Link>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {info ? (
            <Alert variant="success">
              <CheckCircle2 aria-hidden="true" />
              <AlertTitle>Đã cập nhật</AlertTitle>
              <AlertDescription>{info}</AlertDescription>
            </Alert>
          ) : null}
          {actionError ? (
            <Alert variant="destructive">
              <XCircle aria-hidden="true" />
              <AlertTitle>Không thể cập nhật khóa VIP</AlertTitle>
              <AlertDescription>{actionError}</AlertDescription>
            </Alert>
          ) : null}

          <section className="grid gap-3 sm:grid-cols-5" aria-label="Hạn mức khóa VIP">
            {LEVELS.map((level) => (
              <Card key={level}>
                <CardContent className="space-y-1 pt-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Trình độ {level}</p>
                  <p className="text-2xl font-bold text-foreground">
                    {selectedCountByLevel[level] ?? 0}/{QUOTAS[level]}
                  </p>
                  <p className="text-xs text-muted-foreground">khóa đã chọn</p>
                </CardContent>
              </Card>
            ))}
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">Khóa học đã chọn</h2>
              <p className="text-sm text-muted-foreground">
                Chỉ có thể đổi hoặc bỏ chọn khóa chưa phát sinh hoạt động học.
              </p>
            </div>
            {selections.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
                  <BookOpen className="size-8 text-muted-foreground" aria-hidden="true" />
                  <p className="font-semibold text-foreground">Chưa chọn khóa học nào</p>
                  <p className="text-sm text-muted-foreground">Chọn khóa trả phí bên dưới để bắt đầu học với VIP.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {selections.map((selection) => (
                  <Card key={selection.id}>
                    <CardHeader className="gap-2">
                      <div className="flex items-start justify-between gap-3">
                        <CardTitle className="text-base">{selection.courseName}</CardTitle>
                        <Badge variant="secondary">{selection.level}</Badge>
                      </div>
                      <CardDescription>
                        Đã chọn {new Date(selection.selectedAt).toLocaleDateString('vi-VN')}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3">
                      <Badge variant={selection.canChange ? 'success' : 'secondary'}>
                        {selection.canChange ? 'Có thể đổi khóa' : 'Đã có hoạt động học'}
                      </Badge>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!selection.canChange}
                          title={selection.canChange ? undefined : 'Khóa đã có hoạt động học nên không thể đổi.'}
                          onClick={() => setReplaceTarget(selection)}
                        >
                          Đổi khóa
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={!selection.canChange}
                          title={selection.canChange ? undefined : 'Khóa đã có hoạt động học nên không thể bỏ chọn.'}
                          onClick={() => setRemoveTarget(selection)}
                        >
                          Bỏ chọn
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {replaceTarget ? (
            <Alert>
              <RefreshCw aria-hidden="true" />
              <AlertTitle>Đang đổi khóa {replaceTarget.courseName}</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                <span>Chọn một khóa bên dưới để thay thế. Khóa cũ sẽ mất quyền truy cập ngay sau khi đổi.</span>
                <Button variant="outline" size="sm" onClick={() => setReplaceTarget(null)}>
                  Hủy đổi
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">Khóa học có thể chọn</h2>
              <p className="text-sm text-muted-foreground">Chỉ hiển thị khóa trả phí đã duyệt từ A2 trở lên.</p>
            </div>
            {eligibleCourses.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  Không còn khóa học phù hợp để chọn.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {eligibleCourses.map((course) => {
                  const disabled = !canPick(course)
                  const busy = busyCourseId === course.id
                  return (
                    <Card key={course.id}>
                      <CardHeader className="gap-2">
                        <div className="flex items-start justify-between gap-3">
                          <CardTitle className="text-base">{course.name}</CardTitle>
                          <Badge variant="secondary">{course.level}</Badge>
                        </div>
                        <CardDescription>{course.teacherName}</CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-wrap items-center justify-between gap-3">
                        <p className="font-semibold text-primary">
                          {course.priceAmountVnd != null ? formatVnd(course.priceAmountVnd) : '—'}
                        </p>
                        <Button
                          size="sm"
                          loading={busy}
                          disabled={disabled || busyCourseId !== null}
                          title={disabled ? `Đã đủ hạn mức cho trình độ ${course.level}.` : undefined}
                          onClick={() => void handlePick(course)}
                        >
                          {replaceTarget ? 'Đổi sang khóa này' : 'Chọn khóa này'}
                        </Button>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
            {hasNext ? (
              <div className="flex justify-center">
                <Button variant="outline" loading={loadingMore} onClick={() => void handleLoadMore()}>
                  Tải thêm khóa học
                </Button>
              </div>
            ) : null}
          </section>
        </>
      )}

      <AlertDialog open={removeTarget !== null} onOpenChange={(open) => (!open ? setRemoveTarget(null) : undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bỏ chọn khóa VIP?</AlertDialogTitle>
            <AlertDialogDescription>
              Khóa {removeTarget?.courseName} sẽ bị bỏ khỏi gói VIP và mất quyền truy cập. Bạn có thể chọn khóa khác
              nếu còn hạn mức.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Hủy</AlertDialogCancel>
            <Button variant="destructive" loading={removing} onClick={() => void handleRemove()}>
              Bỏ chọn
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
