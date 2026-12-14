import { useEffect, useRef, useState } from 'react'
import { BadgeCheck, XCircle } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/shadcn/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/shadcn/ui/alert'
import { Badge } from '@/components/shadcn/ui/badge'
import { Button } from '@/components/shadcn/ui/button'
import { Skeleton } from '@/components/shadcn/ui/skeleton'
import { getApiErrorMessage } from '../../../lib/api/client'
import {
  approveCourseVisibilityRequest,
  listPendingCourseVisibilityRequests,
  rejectCourseVisibilityRequest,
} from '../../../lib/api/adminReviewApi'
import type { AdminCourseVisibilityRequest } from '../../../lib/api/types'
import { RejectCourseForm } from './RejectCourseForm'
import { reviewCourseTypeLabels, reviewStatusLabels, reviewStatusStyles } from './adminReviewLabels'
import { formatReviewDate } from './adminReviewUtils'

const visibilityRequestTypeLabels = {
  HIDE: 'Ẩn khóa học',
  SHOW: 'Hiện khóa học',
} as const

const visibilityApproveCopy = {
  HIDE: {
    title: 'Duyệt yêu cầu ẩn khóa học',
    confirmLabel: 'Duyệt yêu cầu ẩn',
    description: 'Khóa học sẽ bị ẩn khỏi học viên sau khi duyệt.',
    resultLabel: 'ẩn',
  },
  SHOW: {
    title: 'Duyệt yêu cầu hiện khóa học',
    confirmLabel: 'Duyệt yêu cầu hiện',
    description: 'Khóa học sẽ được hiện lại cho học viên sau khi duyệt.',
    resultLabel: 'hiện',
  },
} as const

function formatVnd(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Chưa có giá'
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value)
}

function pricingLabel(pricingType: AdminCourseVisibilityRequest['pricingType']): string {
  return pricingType === 'PAID' ? 'Trả phí' : 'Miễn phí'
}

export function AdminCourseVisibilityRequestPanel({ onPendingChanged }: { onPendingChanged?: () => void }) {
  const [requests, setRequests] = useState<AdminCourseVisibilityRequest[] | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [action, setAction] = useState<'approve' | 'reject' | null>(null)
  const [approveOpen, setApproveOpen] = useState(false)
  const [approveError, setApproveError] = useState<string | null>(null)
  const [approveProcessing, setApproveProcessing] = useState(false)
  const [showRejectForm, setShowRejectForm] = useState(false)
  const mountedRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true
    void (async () => {
      try {
        const response = await listPendingCourseVisibilityRequests()
        if (!mountedRef.current) return
        setRequests(response.data)
        setSelectedId(response.data[0]?.id ?? null)
      } catch (loadError) {
        if (!mountedRef.current) return
        setError(getApiErrorMessage(loadError, 'Không thể tải yêu cầu ẩn/hiện khóa học.'))
        setRequests([])
        setSelectedId(null)
      }
    })()
    return () => {
      mountedRef.current = false
    }
  }, [])

  const loadQueue = async () => {
    try {
      const response = await listPendingCourseVisibilityRequests()
      if (!mountedRef.current) return
      const pendingRequests = response.data
      setRequests(pendingRequests)
      setSelectedId((current) => {
        if (current !== null && pendingRequests.some((request) => request.id === current)) return current
        return pendingRequests[0]?.id ?? null
      })
    } catch (loadError) {
      if (mountedRef.current) {
        setError(getApiErrorMessage(loadError, 'Không thể tải yêu cầu ẩn/hiện khóa học.'))
      }
    }
  }

  const selected = requests?.find((request) => request.id === selectedId) ?? null
  const busy = action !== null || approveProcessing

  const handleSelect = (requestId: number) => {
    if (busy) return
    setSelectedId(requestId)
    setError(null)
    setInfo(null)
    setShowRejectForm(false)
    setApproveOpen(false)
    setApproveError(null)
  }

  const handleOpenApprove = () => {
    if (!selected || busy) return
    setApproveError(null)
    setApproveOpen(true)
  }

  const handleConfirmApprove = () => {
    if (!selected || approveProcessing) return
    const copy = visibilityApproveCopy[selected.type]
    setApproveProcessing(true)
    setApproveError(null)
    setAction('approve')
    setError(null)
    setInfo(null)
    void (async () => {
      try {
        await approveCourseVisibilityRequest(selected.id)
        if (!mountedRef.current) return
        setInfo(`Đã duyệt yêu cầu ${copy.resultLabel} khóa học.`)
        setShowRejectForm(false)
        setApproveOpen(false)
        await loadQueue()
        onPendingChanged?.()
      } catch (approveFailure) {
        if (mountedRef.current) {
          setApproveError(getApiErrorMessage(approveFailure, 'Không thể xử lý yêu cầu ẩn/hiện khóa học.'))
        }
      } finally {
        if (mountedRef.current) {
          setApproveProcessing(false)
          setAction(null)
        }
      }
    })()
  }

  const handleReject = async (reason: string) => {
    if (!selected) return
    const copy = visibilityApproveCopy[selected.type]
    setAction('reject')
    setError(null)
    setInfo(null)
    try {
      await rejectCourseVisibilityRequest(selected.id, { reason })
      if (!mountedRef.current) return
      setInfo(`Đã từ chối yêu cầu ${copy.resultLabel} khóa học.`)
      setShowRejectForm(false)
      await loadQueue()
      onPendingChanged?.()
    } catch (rejectFailure) {
      if (mountedRef.current) {
        setError(getApiErrorMessage(rejectFailure, 'Không thể xử lý yêu cầu ẩn/hiện khóa học.'))
      }
    } finally {
      if (mountedRef.current) setAction(null)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Yêu cầu ẩn/hiện khóa học</h2>
        {requests !== null ? (
          <p className="mt-1 text-sm text-gray-600">{requests.length} yêu cầu đang chờ</p>
        ) : null}
      </div>

      {error ? (
        <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
          <XCircle aria-hidden="true" data-icon="inline-start" />
          <AlertTitle>Không thể xử lý yêu cầu</AlertTitle>
          <AlertDescription className="text-red-700">{error}</AlertDescription>
        </Alert>
      ) : null}
      {info ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800">
          <AlertTitle>Thành công</AlertTitle>
          <AlertDescription className="text-emerald-700">{info}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <aside className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm lg:sticky lg:top-24 lg:self-start">
          <div className="sticky top-0 z-10 border-b border-gray-200 bg-white px-5 py-4">
            <h3 className="text-lg font-semibold text-gray-900">Yêu cầu chờ xử lý</h3>
          </div>
          <div className="p-4">
            {requests === null ? (
              <div className="flex flex-col gap-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} className="h-24 w-full" />
                ))}
              </div>
            ) : requests.length === 0 ? (
              <p className="px-1 py-4 text-sm text-gray-600">Không có yêu cầu ẩn/hiện khóa học nào đang chờ.</p>
            ) : (
              <div className="max-h-[60vh] overflow-y-auto pr-1">
                <div className="flex flex-col gap-2">
                  {requests.map((request) => {
                    const isSelected = selected?.id === request.id
                    return (
                      <button
                        key={request.id}
                        type="button"
                        className={`w-full rounded-lg border p-3 text-left transition-colors ${
                          isSelected ? 'border-indigo-300 bg-indigo-50' : 'border-gray-200 bg-white hover:border-indigo-200 hover:bg-gray-50'
                        }`}
                        disabled={busy}
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => handleSelect(request.id)}
                      >
                        <span className="block truncate text-sm font-medium text-gray-900">{request.courseName}</span>
                        <span className="mt-0.5 block truncate text-xs text-gray-500">{request.teacherName}</span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline">{visibilityRequestTypeLabels[request.type]}</Badge>
                          <span className="text-xs text-gray-500">{formatReviewDate(request.requestedAt)}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </aside>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          {requests === null ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-7 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : selected === null ? (
            <p className="text-sm text-gray-600">Chọn một yêu cầu để xem chi tiết.</p>
          ) : (
            <div data-testid="visibility-request-detail" className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-semibold text-gray-900">{selected.courseName}</h3>
                  <Badge variant="outline">{visibilityRequestTypeLabels[selected.type]}</Badge>
                  <Badge variant="outline" className={reviewStatusStyles[selected.courseStatus]}>
                    {reviewStatusLabels[selected.courseStatus]}
                  </Badge>
                </div>
                <p className="text-sm text-gray-600">
                  {selected.teacherName} · {selected.teacherEmail}
                </p>
                <dl className="grid gap-x-6 gap-y-1 text-sm text-gray-600 sm:grid-cols-2">
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-medium text-gray-900">Cấp độ</dt>
                    <dd>{selected.courseLevel}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-medium text-gray-900">Loại khóa học</dt>
                    <dd>{reviewCourseTypeLabels[selected.courseType]}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-medium text-gray-900">Hình thức</dt>
                    <dd>
                      {pricingLabel(selected.pricingType)}
                      {selected.pricingType === 'PAID' ? ` · ${formatVnd(selected.priceAmountVnd)}` : ''}
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="shrink-0 font-medium text-gray-900">Thời gian yêu cầu</dt>
                    <dd>{formatReviewDate(selected.requestedAt)}</dd>
                  </div>
                </dl>
                {selected.courseDescription ? (
                  <p className="text-sm leading-6 text-gray-700">{selected.courseDescription}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1 rounded-lg border border-gray-200 bg-gray-50 p-4">
                <h4 className="text-sm font-semibold text-gray-900">Lý do yêu cầu</h4>
                <p className="whitespace-pre-line text-sm leading-6 text-gray-700">{selected.reason}</p>
              </div>

              <div className="sticky top-0 z-10 flex flex-col gap-3 border-y border-gray-200 bg-white py-3">
                <p className="text-sm text-gray-600">
                  Trạng thái khóa học hiện tại: {reviewStatusLabels[selected.courseStatus]}
                </p>
                <div className="flex flex-row gap-2">
                  <Button disabled={busy} onClick={handleOpenApprove}>
                    Duyệt yêu cầu
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    aria-expanded={showRejectForm}
                    onClick={() => {
                      setShowRejectForm((value) => !value)
                      setError(null)
                    }}
                  >
                    Từ chối yêu cầu
                  </Button>
                </div>
                {showRejectForm ? (
                  <RejectCourseForm
                    key={selected.id}
                    loading={action === 'reject'}
                    disabled={busy}
                    onSubmit={handleReject}
                  />
                ) : null}
              </div>
            </div>
          )}
        </section>
      </div>

      <AlertDialog
        open={approveOpen}
        onOpenChange={(open) => {
          if (approveProcessing) return
          if (!open) {
            setApproveOpen(false)
            setApproveError(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                <BadgeCheck className="size-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <AlertDialogTitle>
                  {selected ? visibilityApproveCopy[selected.type].title : 'Duyệt yêu cầu ẩn/hiện khóa học'}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Xác nhận duyệt yêu cầu cho khóa học{' '}
                  <span className="font-semibold text-gray-900">{selected?.courseName}</span>?
                  {selected ? (
                    <span className="mt-2 block rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
                      {visibilityApproveCopy[selected.type].description}
                    </span>
                  ) : null}
                </AlertDialogDescription>
                {approveError ? (
                  <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
                    <XCircle aria-hidden="true" data-icon="inline-start" />
                    <AlertTitle>Không thể duyệt yêu cầu</AlertTitle>
                    <AlertDescription className="text-red-700">{approveError}</AlertDescription>
                  </Alert>
                ) : null}
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline" disabled={approveProcessing}>
                Hủy
              </Button>
            </AlertDialogCancel>
            <Button loading={approveProcessing} disabled={approveProcessing} onClick={handleConfirmApprove}>
              {selected ? visibilityApproveCopy[selected.type].confirmLabel : 'Duyệt'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
