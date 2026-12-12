import { useRef, useState, type FormEvent } from 'react'
import { Ban, CalendarClock, Gift, TriangleAlert, XCircle } from 'lucide-react'
import { getApiErrorMessage } from '../../../lib/api/client'
import {
  adminAssignPlan,
  adminCancelSubscription,
  adminPreviewPlanAssignment,
} from '../../../lib/api/adminPlanApi'
import type {
  AdminPlanAssignmentPreview,
  AdminStudentDetail,
  AdminStudentSubscription,
  PlanCode,
  SubscriptionSource,
} from '../../../lib/api/types'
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
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/shadcn/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/shadcn/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '../../../components/shadcn/ui/field'
import { Input } from '../../../components/shadcn/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/shadcn/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/shadcn/ui/table'
import { Textarea } from '../../../components/shadcn/ui/textarea'

const planLabels: Record<PlanCode, string> = {
  VIP: 'VIP',
  PRO: 'PRO',
  PRO_PLUS: 'Pro+',
}

const planBadgeClassNames: Record<PlanCode, string> = {
  VIP: 'border-amber-200 bg-amber-50 text-amber-800',
  PRO: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  PRO_PLUS: 'border-purple-200 bg-purple-50 text-purple-700',
}

const sourceLabels: Record<SubscriptionSource, string> = {
  PURCHASE: 'Mua',
  ADMIN_GRANT: 'Quản trị viên cấp',
}

const stateLabels: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  UPCOMING: 'Sắp tới',
  EXPIRED: 'Đã hết hạn',
  CANCELLED: 'Đã hủy',
}

const stateBadgeClassNames: Record<string, string> = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  UPCOMING: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  EXPIRED: 'border-gray-200 bg-gray-50 text-gray-600',
  CANCELLED: 'border-red-200 bg-red-50 text-red-700',
}

const MIN_REASON_LENGTH = 3
const MAX_DURATION_DAYS = 365

const formatPlanDateTime = (value: string | null | undefined) => {
  if (!value) return 'Chưa có dữ liệu'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Chưa có dữ liệu'
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

const isConflictError = (error: unknown) => {
  if (typeof error !== 'object' || error === null || !('response' in error)) return false
  return (error as { response?: { status?: number } }).response?.status === 409
}

const startsInFuture = (value: string) => new Date(value).getTime() > Date.now()

interface AssignPlanDialogProps {
  student: AdminStudentDetail
  open: boolean
  onOpenChange: (open: boolean) => void
  onAssigned: () => void
}

function AssignPlanDialog({ student, open, onOpenChange, onAssigned }: AssignPlanDialogProps) {
  const [planCode, setPlanCode] = useState<PlanCode | ''>('')
  const [durationInput, setDurationInput] = useState('30')
  const [reason, setReason] = useState('')
  const [preview, setPreview] = useState<AdminPlanAssignmentPreview | null>(null)
  const [previewStartsInFuture, setPreviewStartsInFuture] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [conflictNotice, setConflictNotice] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const previewSeq = useRef(0)

  const durationDays = Number(durationInput)
  const durationValid =
    durationInput.trim() !== '' &&
    Number.isInteger(durationDays) &&
    durationDays >= 1 &&
    durationDays <= MAX_DURATION_DAYS

  async function requestPreview(nextPlanCode: PlanCode, nextDurationInput: string) {
    const nextDurationDays = Number(nextDurationInput)
    const nextDurationValid =
      nextDurationInput.trim() !== '' &&
      Number.isInteger(nextDurationDays) &&
      nextDurationDays >= 1 &&
      nextDurationDays <= MAX_DURATION_DAYS
    if (!nextDurationValid) {
      previewSeq.current += 1
      setPreview(null)
      setPreviewStartsInFuture(false)
      setPreviewError(null)
      setPreviewLoading(false)
      return
    }

    const seq = previewSeq.current + 1
    previewSeq.current = seq
    setPreviewLoading(true)
    setPreviewError(null)
    try {
      const response = await adminPreviewPlanAssignment(student.userId, {
        planCode: nextPlanCode,
        durationDays: nextDurationDays,
      })
      if (previewSeq.current === seq) {
        setPreview(response.data)
        setPreviewStartsInFuture(startsInFuture(response.data.startsAt))
      }
    } catch (err) {
      if (previewSeq.current === seq) {
        setPreview(null)
        setPreviewStartsInFuture(false)
        setPreviewError(getApiErrorMessage(err, 'Không thể xem trước lịch gói học.'))
      }
    } finally {
      if (previewSeq.current === seq) setPreviewLoading(false)
    }
  }

  const canSubmit =
    preview !== null &&
    durationValid &&
    reason.trim().length >= MIN_REASON_LENGTH &&
    !previewLoading &&
    !submitting

  const previewDescription = preview
    ? previewStartsInFuture
      ? `Cấp hoặc gia hạn gói cho ${student.fullName}. Gói mới sẽ được xếp lịch từ ${formatPlanDateTime(preview.startsAt)}.`
      : `Cấp hoặc gia hạn gói cho ${student.fullName}. Lịch áp dụng do máy chủ tính toán và có hiệu lực ngay.`
    : `Cấp hoặc gia hạn gói cho ${student.fullName}. Lịch áp dụng do máy chủ tính toán trước khi xác nhận.`

  const effectWarning = !preview
    ? {
        title: 'Kiểm tra lịch trước khi xác nhận',
        description:
          'Lịch áp dụng sẽ theo kết quả xem trước từ máy chủ. Kiểm tra kỹ gói, thời hạn và ngày bắt đầu trước khi xác nhận. Thao tác này không thể hoàn tác.',
      }
    : previewStartsInFuture
      ? {
          title: 'Gói mới sẽ được xếp lịch',
          description: `Gói mới sẽ bắt đầu từ ${formatPlanDateTime(preview.startsAt)}; quyền lợi hiện tại không thay đổi. Kiểm tra kỹ gói, thời hạn và ngày bắt đầu trước khi xác nhận. Thao tác này không thể hoàn tác.`,
        }
      : {
          title: 'Thay đổi có hiệu lực ngay',
          description:
            'Học viên nhận quyền lợi mới ngay khi gán. Kiểm tra kỹ gói, thời hạn và ngày bắt đầu trước khi xác nhận. Thao tác này không thể hoàn tác.',
        }

  function handleOpenChange(next: boolean) {
    if (submitting) return
    onOpenChange(next)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit || preview === null || !planCode) return

    setSubmitting(true)
    setSubmitError(null)
    setConflictNotice(false)
    void (async () => {
      try {
        await adminAssignPlan(student.userId, {
          planCode,
          durationDays,
          reason: reason.trim(),
          timelineToken: preview.timelineToken,
        })
        onOpenChange(false)
        onAssigned()
      } catch (err) {
        if (isConflictError(err)) {
          setConflictNotice(true)
          await requestPreview(planCode, durationInput)
        } else {
          setSubmitError(getApiErrorMessage(err, 'Không thể gán gói học.'))
        }
      } finally {
        setSubmitting(false)
      }
    })()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gán gói học</DialogTitle>
          <DialogDescription>{previewDescription}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <FieldGroup className="gap-4">
            {submitError ? (
              <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
                <XCircle aria-hidden="true" data-icon="inline-start" />
                <AlertTitle>Không thể gán gói học</AlertTitle>
                <AlertDescription className="text-red-700">{submitError}</AlertDescription>
              </Alert>
            ) : null}

            {conflictNotice ? (
              <Alert variant="warning">
                <TriangleAlert aria-hidden="true" />
                <AlertTitle>Lịch gói đã thay đổi</AlertTitle>
                <AlertDescription>
                  Lịch áp dụng mới đã được cập nhật. Vui lòng kiểm tra lại ngày bắt đầu và kết thúc trước khi xác nhận.
                </AlertDescription>
              </Alert>
            ) : null}

            <Field>
              <FieldLabel htmlFor="admin-plan-code">Gói học</FieldLabel>
              <Select
                value={planCode || undefined}
                onValueChange={(value) => {
                  setConflictNotice(false)
                  setPlanCode(value as PlanCode)
                  void requestPreview(value as PlanCode, durationInput)
                }}
                disabled={submitting}
              >
                <SelectTrigger id="admin-plan-code" aria-label="Gói học" className="w-full">
                  <SelectValue placeholder="Chọn gói cần gán" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="VIP">VIP</SelectItem>
                  <SelectItem value="PRO">PRO</SelectItem>
                  <SelectItem value="PRO_PLUS" disabled={!student.proPlusEligible}>
                    Pro+
                  </SelectItem>
                </SelectContent>
              </Select>
              {!student.proPlusEligible ? (
                <FieldDescription>Pro+ chỉ dành cho học viên do giảng viên tạo.</FieldDescription>
              ) : null}
            </Field>

            <Field>
              <FieldLabel htmlFor="admin-plan-duration">Thời hạn (ngày)</FieldLabel>
              <Input
                id="admin-plan-duration"
                type="number"
                min={1}
                max={MAX_DURATION_DAYS}
                value={durationInput}
                disabled={submitting}
                onChange={(event) => {
                  const nextDuration = event.target.value
                  setConflictNotice(false)
                  setDurationInput(nextDuration)
                  if (planCode) {
                    void requestPreview(planCode, nextDuration)
                  } else {
                    setPreview(null)
                  }
                }}
              />
              <FieldDescription>Từ 1 đến {MAX_DURATION_DAYS} ngày. Mặc định là 30 ngày.</FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="admin-plan-reason">Lý do</FieldLabel>
              <Textarea
                id="admin-plan-reason"
                value={reason}
                disabled={submitting}
                maxLength={500}
                placeholder="VD: Tặng gói dùng thử cho học viên"
                onChange={(event) => setReason(event.target.value)}
              />
              <FieldDescription>Lý do được lưu vào lịch sử cấp gói và không thể sửa sau khi gán.</FieldDescription>
            </Field>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4" aria-live="polite">
              <div className="flex items-center gap-2">
                <CalendarClock className="size-4 text-indigo-600" aria-hidden="true" />
                <p className="text-sm font-semibold text-indigo-800">Lịch áp dụng</p>
              </div>
              {!planCode ? (
                <p className="mt-2 text-sm text-gray-600">Chọn gói để xem trước lịch áp dụng.</p>
              ) : !durationValid ? (
                <p className="mt-2 text-sm text-gray-600">Nhập thời hạn hợp lệ để xem trước lịch áp dụng.</p>
              ) : previewLoading ? (
                <p className="mt-2 text-sm text-gray-600">Đang tính lịch áp dụng...</p>
              ) : previewError ? (
                <Alert variant="destructive" className="mt-3 border-red-200 bg-red-50 text-red-800">
                  <XCircle aria-hidden="true" data-icon="inline-start" />
                  <AlertTitle>Không thể xem trước lịch gói học</AlertTitle>
                  <AlertDescription className="text-red-700">{previewError}</AlertDescription>
                </Alert>
              ) : preview ? (
                <div className="mt-2 flex flex-col gap-2 text-sm text-gray-700">
                  <p>Bắt đầu: {formatPlanDateTime(preview.startsAt)}</p>
                  <p>Kết thúc: {formatPlanDateTime(preview.endsAt)}</p>
                  {preview.currentPlanCode ? (
                    <p>
                      Gói hiện tại: {planLabels[preview.currentPlanCode]} (kết thúc{' '}
                      {formatPlanDateTime(preview.currentPlanEndsAt)})
                    </p>
                  ) : null}
                  {preview.upcomingPlans.length > 0 ? (
                    <p>
                      Các gói đang xếp lịch:{' '}
                      {preview.upcomingPlans
                        .map(
                          (plan) =>
                            `${planLabels[plan.planCode]} từ ${formatPlanDateTime(plan.startsAt)} đến ${formatPlanDateTime(plan.endsAt)}`,
                        )
                        .join('; ')}
                    </p>
                  ) : null}
                  {preview.pendingSamePlanOrderCount > 0 ? (
                    <Alert variant="warning">
                      <TriangleAlert aria-hidden="true" />
                      <AlertTitle>Đơn hàng đang chờ</AlertTitle>
                      <AlertDescription>
                        Có {preview.pendingSamePlanOrderCount} đơn hàng cùng gói đang chờ thanh toán. Gói mới sẽ bắt đầu
                        sau các gói hiện có.
                      </AlertDescription>
                    </Alert>
                  ) : null}
                </div>
              ) : null}
            </div>

            <Alert variant="warning">
              <TriangleAlert aria-hidden="true" />
              <AlertTitle>{effectWarning.title}</AlertTitle>
              <AlertDescription>{effectWarning.description}</AlertDescription>
            </Alert>
          </FieldGroup>

          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" disabled={submitting} onClick={() => handleOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={!canSubmit} loading={submitting}>
              Xác nhận gán gói
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface CancelSubscriptionDialogProps {
  studentId: number
  subscription: AdminStudentSubscription
  open: boolean
  onOpenChange: (open: boolean) => void
  onCancelled: () => void
}

function CancelSubscriptionDialog({
  studentId,
  subscription,
  open,
  onOpenChange,
  onCancelled,
}: CancelSubscriptionDialogProps) {
  const [reason, setReason] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const canSubmit = reason.trim().length >= MIN_REASON_LENGTH && !cancelling
  const isUpcoming = subscription.state === 'UPCOMING'

  function handleOpenChange(next: boolean) {
    if (cancelling) return
    onOpenChange(next)
  }

  function handleConfirm() {
    if (!canSubmit) return
    setCancelling(true)
    setSubmitError(null)
    void (async () => {
      try {
        await adminCancelSubscription(studentId, subscription.id, { reason: reason.trim() })
        onOpenChange(false)
        onCancelled()
      } catch (err) {
        setSubmitError(getApiErrorMessage(err, 'Không thể hủy gói học.'))
      } finally {
        setCancelling(false)
      }
    })()
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600">
              <TriangleAlert className="size-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <AlertDialogTitle>Hủy gói {planLabels[subscription.planCode]}?</AlertDialogTitle>
              <AlertDialogDescription>
                Gói {planLabels[subscription.planCode]} của học viên{' '}
                {isUpcoming ? 'đã được lên lịch' : 'sẽ bị thu hồi'} từ{' '}
                {formatPlanDateTime(subscription.startsAt)} đến {formatPlanDateTime(subscription.endsAt)}.
                <span className="mt-2 block rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                  {isUpcoming
                    ? 'Gói đã lên lịch sẽ bị hủy; không ảnh hưởng quyền lợi hiện tại.'
                    : 'Quyền truy cập sẽ bị thu hồi ngay lập tức. Thao tác này không thể hoàn tác.'}
                </span>
                {isUpcoming ? (
                  <span className="mt-1 block text-sm font-medium text-red-700">
                    Thao tác này không thể hoàn tác.
                  </span>
                ) : null}
              </AlertDialogDescription>
              {submitError ? (
                <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
                  <XCircle aria-hidden="true" data-icon="inline-start" />
                  <AlertTitle>Không thể hủy gói học</AlertTitle>
                  <AlertDescription className="text-red-700">{submitError}</AlertDescription>
                </Alert>
              ) : null}
              <Field className="mt-2">
                <FieldLabel htmlFor="admin-cancel-reason">Lý do hủy</FieldLabel>
                <Textarea
                  id="admin-cancel-reason"
                  value={reason}
                  disabled={cancelling}
                  maxLength={500}
                  placeholder="VD: Thu hồi gói cấp nhầm"
                  onChange={(event) => setReason(event.target.value)}
                />
                <FieldDescription>Bắt buộc nhập lý do để lưu vào lịch sử gói.</FieldDescription>
              </Field>
            </div>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline" disabled={cancelling}>
              Không hủy
            </Button>
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={!canSubmit}
            loading={cancelling}
            onClick={() => handleConfirm()}
          >
            Xác nhận hủy
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

interface AdminStudentPlanPanelProps {
  student: AdminStudentDetail
  onChanged: () => void
}

export function AdminStudentPlanPanel({ student, onChanged }: AdminStudentPlanPanelProps) {
  const [assignOpen, setAssignOpen] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<AdminStudentSubscription | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const currentPlan = student.currentPlan

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>Gói học</CardTitle>
          <p className="text-sm text-gray-600">Gói hiện tại, lịch sắp tới và lịch sử cấp gói của học viên.</p>
        </div>
        <Button size="sm" onClick={() => setAssignOpen(true)}>
          <Gift aria-hidden="true" />
          Gán gói
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {info ? (
          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800">
            <AlertTitle>Thành công</AlertTitle>
            <AlertDescription className="text-emerald-700">{info}</AlertDescription>
          </Alert>
        ) : null}

        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-indigo-700">Gói hiện tại</p>
            {currentPlan ? (
              <Badge variant="outline" className={planBadgeClassNames[currentPlan.planCode]}>
                {planLabels[currentPlan.planCode]}
              </Badge>
            ) : (
              <Badge variant="outline" className="border-gray-200 bg-gray-50 text-gray-600">
                Miễn phí
              </Badge>
            )}
          </div>
          {currentPlan ? (
            <div className="mt-2 flex flex-col gap-1 text-sm text-gray-700">
              <p>Bắt đầu: {formatPlanDateTime(currentPlan.startsAt)}</p>
              <p>Kết thúc: {formatPlanDateTime(currentPlan.endsAt)}</p>
              <p>Nguồn: {sourceLabels[currentPlan.source]}</p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-gray-600">Học viên chưa có gói trả phí đang hoạt động.</p>
          )}
          {student.nextPlan ? (
            <p className="mt-2 text-sm font-medium text-indigo-700">
              Sắp tới: {planLabels[student.nextPlan.planCode]} từ {formatPlanDateTime(student.nextPlan.startsAt)}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-gray-900">Lịch sử gói học</h3>
          {student.subscriptions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-200 bg-white p-6 text-center text-sm text-gray-600">
              Chưa có lịch sử gói học.
            </p>
          ) : (
            <div className="rounded-xl border border-gray-200 [&>[data-slot=table-container]]:max-h-[50vh] [&>[data-slot=table-container]]:overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 [&_th]:bg-gray-50">
                  <TableRow>
                    <TableHead>Gói</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Nguồn</TableHead>
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Đơn hàng</TableHead>
                    <TableHead>Cấp bởi / lý do</TableHead>
                    <TableHead>Kích hoạt sớm</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {student.subscriptions.map((subscription) => {
                    const canCancel =
                      subscription.source === 'ADMIN_GRANT' &&
                      (subscription.state === 'ACTIVE' || subscription.state === 'UPCOMING')
                    return (
                      <TableRow key={subscription.id}>
                        <TableCell>
                          <Badge variant="outline" className={planBadgeClassNames[subscription.planCode]}>
                            {planLabels[subscription.planCode]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              stateBadgeClassNames[subscription.state] ?? 'border-gray-200 bg-gray-50 text-gray-600'
                            }
                          >
                            {stateLabels[subscription.state] ?? subscription.state}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{sourceLabels[subscription.source]}</TableCell>
                        <TableCell className="whitespace-normal text-sm text-gray-600">
                          <p>{formatPlanDateTime(subscription.startsAt)}</p>
                          <p>đến {formatPlanDateTime(subscription.endsAt)}</p>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-gray-600">
                          {subscription.orderPublicId ?? '—'}
                        </TableCell>
                        <TableCell className="whitespace-normal text-sm text-gray-600">
                          <p className="font-medium text-gray-800">{subscription.grantedByName ?? '—'}</p>
                          {subscription.grantReason ? <p>{subscription.grantReason}</p> : null}
                          {subscription.cancelReason ? (
                            <p className="text-red-600">Lý do hủy: {subscription.cancelReason}</p>
                          ) : null}
                        </TableCell>
                        <TableCell className="whitespace-normal text-sm text-gray-600">
                          {subscription.activatedEarlyAt ? (
                            <>
                              <p>Kích hoạt sớm: {formatPlanDateTime(subscription.activatedEarlyAt)}</p>
                              <p>Bởi: {subscription.activatedEarlyByName ?? 'Không rõ'}</p>
                              {subscription.originalStartsAt || subscription.originalEndsAt ? (
                                <p>
                                  Trước đó: {formatPlanDateTime(subscription.originalStartsAt)} đến{' '}
                                  {formatPlanDateTime(subscription.originalEndsAt)}
                                </p>
                              ) : null}
                            </>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end">
                            {canCancel ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                aria-label={`Hủy gói ${planLabels[subscription.planCode]}`}
                                onClick={() => setCancelTarget(subscription)}
                              >
                                <Ban aria-hidden="true" />
                                Hủy gói
                              </Button>
                            ) : (
                              <span className="text-sm text-gray-400">—</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </CardContent>

      {assignOpen ? (
        <AssignPlanDialog
          student={student}
          open
          onOpenChange={(next) => {
            if (!next) setAssignOpen(false)
          }}
          onAssigned={() => {
            setAssignOpen(false)
            setInfo('Đã gán gói học cho học viên.')
            onChanged()
          }}
        />
      ) : null}

      {cancelTarget ? (
        <CancelSubscriptionDialog
          studentId={student.userId}
          subscription={cancelTarget}
          open
          onOpenChange={(next) => {
            if (!next) setCancelTarget(null)
          }}
          onCancelled={() => {
            setCancelTarget(null)
            setInfo('Đã hủy gói học của học viên.')
            onChanged()
          }}
        />
      ) : null}
    </Card>
  )
}
