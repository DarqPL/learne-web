import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Clock, Pencil, TriangleAlert, XCircle } from 'lucide-react'
import { getApiErrorMessage } from '../../../lib/api/client'
import {
  adminListPlanPriceHistory,
  adminListPlans,
  adminUpdatePlanPrice,
} from '../../../lib/api/adminPlanApi'
import type { AdminPlanCatalogItem, PlanPriceHistory } from '../../../lib/api/types'
import { Alert, AlertDescription, AlertTitle } from '../../../components/shadcn/ui/alert'
import { Button } from '../../../components/shadcn/ui/button'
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
import { Skeleton } from '../../../components/shadcn/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/shadcn/ui/table'
import { Textarea } from '../../../components/shadcn/ui/textarea'
import { formatStudentLearningDate } from '../../student/learning/studentLearningUtils'
import { formatVnd } from '../../student/payment/paymentUtils'

const MIN_PRICE_VND = 1_000
const MAX_PRICE_VND = 100_000_000
const MIN_REASON_LENGTH = 3
const MAX_REASON_LENGTH = 500

interface PriceEditDialogProps {
  plan: AdminPlanCatalogItem
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

function PriceEditDialog({ plan, open, onOpenChange, onSaved }: PriceEditDialogProps) {
  const [priceInput, setPriceInput] = useState(() => String(plan.priceVnd))
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const parsedPrice = Number(priceInput)
  const priceValid =
    priceInput.trim() !== '' &&
    Number.isInteger(parsedPrice) &&
    parsedPrice >= MIN_PRICE_VND &&
    parsedPrice <= MAX_PRICE_VND
  const priceChanged = parsedPrice !== plan.priceVnd
  const normalizedReason = reason.trim()
  const reasonValid =
    normalizedReason.length >= MIN_REASON_LENGTH && normalizedReason.length <= MAX_REASON_LENGTH
  const canSubmit = priceValid && priceChanged && reasonValid && !saving

  function handleOpenChange(next: boolean) {
    if (saving) return
    onOpenChange(next)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return

    setSaving(true)
    setSubmitError(null)
    void (async () => {
      try {
        await adminUpdatePlanPrice(plan.planCode, {
          priceVnd: parsedPrice,
          reason: reason.trim(),
        })
        onOpenChange(false)
        onSaved()
      } catch (err) {
        setSubmitError(getApiErrorMessage(err, 'Không thể cập nhật giá gói học.'))
      } finally {
        setSaving(false)
      }
    })()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Sửa giá gói {plan.planCode}</DialogTitle>
          <DialogDescription>
            Cập nhật giá niêm yết cho {plan.name}. Mọi thay đổi được ghi lại trong lịch sử giá.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <FieldGroup className="gap-4">
            {submitError ? (
              <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
                <XCircle aria-hidden="true" data-icon="inline-start" />
                <AlertTitle>Không thể cập nhật giá</AlertTitle>
                <AlertDescription className="text-red-700">{submitError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-indigo-500">Giá hiện tại</p>
              <p className="mt-1 text-xl font-bold text-indigo-700">{formatVnd(plan.priceVnd)}</p>
            </div>

            <Field>
              <FieldLabel htmlFor="admin-plan-price">Giá mới (VND)</FieldLabel>
              <Input
                id="admin-plan-price"
                inputMode="numeric"
                value={priceInput}
                disabled={saving}
                placeholder="VD: 250000"
                onChange={(event) => setPriceInput(event.target.value.replace(/\D/g, ''))}
              />
              <FieldDescription>
                Giá phải là số nguyên từ {formatVnd(MIN_PRICE_VND)} đến {formatVnd(MAX_PRICE_VND)} VND và khác giá hiện
                tại.
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="admin-plan-price-reason">Lý do thay đổi</FieldLabel>
              <Textarea
                id="admin-plan-price-reason"
                value={reason}
                disabled={saving}
                maxLength={MAX_REASON_LENGTH}
                placeholder="VD: Điều chỉnh theo chi phí vận hành"
                onChange={(event) => setReason(event.target.value)}
              />
              <FieldDescription>
                Lý do bắt buộc ({MIN_REASON_LENGTH}–{MAX_REASON_LENGTH} ký tự) để lưu lịch sử thay đổi giá.
              </FieldDescription>
            </Field>

            <Alert variant="warning">
              <TriangleAlert aria-hidden="true" />
              <AlertTitle>Ảnh hưởng đến đơn hàng</AlertTitle>
              <AlertDescription>
                Chỉ các đơn hàng mới phát sinh sau khi lưu áp dụng giá mới. Các đơn hàng đã thanh toán, gói đang hoạt
                động và đơn đang chờ thanh toán không bị thay đổi giá.
              </AlertDescription>
            </Alert>
          </FieldGroup>

          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" disabled={saving} onClick={() => handleOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={!canSubmit} loading={saving}>
              Lưu giá mới
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface PriceHistoryDialogProps {
  plan: AdminPlanCatalogItem
  open: boolean
  onOpenChange: (open: boolean) => void
}

function PriceHistoryDialog({ plan, open, onOpenChange }: PriceHistoryDialogProps) {
  const [history, setHistory] = useState<PlanPriceHistory[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const response = await adminListPlanPriceHistory(plan.planCode)
        if (!cancelled) setHistory(response.data)
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err, 'Không thể tải lịch sử giá.'))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [plan.planCode])

  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Lịch sử giá gói {plan.planCode}</DialogTitle>
          <DialogDescription>50 lần thay đổi giá gần nhất của {plan.name}.</DialogDescription>
        </DialogHeader>

        {error ? (
          <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
            <XCircle aria-hidden="true" data-icon="inline-start" />
            <AlertTitle>Không thể tải lịch sử giá</AlertTitle>
            <AlertDescription className="text-red-700">{error}</AlertDescription>
          </Alert>
        ) : history === null ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 bg-white p-8 text-center text-sm text-gray-600">
            <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Clock aria-hidden="true" className="size-5" />
            </span>
            Chưa có lịch sử thay đổi giá.
          </div>
        ) : (
          <div className="rounded-xl border border-indigo-100 bg-white shadow-sm [&>[data-slot=table-container]]:max-h-[55vh] [&>[data-slot=table-container]]:overflow-y-auto">
            <Table className="[&_tr]:border-indigo-100/70">
              <TableHeader className="sticky top-0 z-10 [&_th]:bg-indigo-50">
                <TableRow>
                  <TableHead>Giá cũ</TableHead>
                  <TableHead>Giá mới</TableHead>
                  <TableHead>Lý do</TableHead>
                  <TableHead>Người thay đổi</TableHead>
                  <TableHead>Thời gian</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap text-gray-600">{formatVnd(entry.oldPriceVnd)}</TableCell>
                    <TableCell className="whitespace-nowrap font-medium text-gray-950">
                      {formatVnd(entry.newPriceVnd)}
                    </TableCell>
                    <TableCell className="whitespace-normal">{entry.reason}</TableCell>
                    <TableCell className="whitespace-normal">{entry.changedByName ?? 'Không rõ'}</TableCell>
                    <TableCell className="whitespace-nowrap text-gray-600">
                      {formatStudentLearningDate(entry.changedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AdminPlanCatalogPage() {
  const [plans, setPlans] = useState<AdminPlanCatalogItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editTarget, setEditTarget] = useState<AdminPlanCatalogItem | null>(null)
  const [historyTarget, setHistoryTarget] = useState<AdminPlanCatalogItem | null>(null)

  const loadPlans = useCallback(async () => {
    setPlans(null)
    setError(null)
    try {
      const response = await adminListPlans()
      setPlans(response.data)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Không thể tải danh sách gói học.'))
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const response = await adminListPlans()
        if (!cancelled) setPlans(response.data)
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err, 'Không thể tải danh sách gói học.'))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-gray-950">Gói học</h1>
          <p className="text-sm text-gray-600">Quản lý giá bán của các gói thành viên và theo dõi lịch sử thay đổi.</p>
        </div>
      </section>

      {error ? (
        <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
          <XCircle aria-hidden="true" data-icon="inline-start" />
          <AlertTitle>Không thể tải danh sách gói học</AlertTitle>
          <AlertDescription className="text-red-700">{error}</AlertDescription>
        </Alert>
      ) : plans === null ? (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        </div>
      ) : plans.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white p-8 text-center text-sm text-gray-600 shadow-sm">
          Chưa có gói học nào.
        </div>
      ) : (
        <div className="rounded-xl border border-indigo-100 bg-white shadow-sm">
          <Table className="[&_tr]:border-indigo-100/70">
            <TableHeader className="[&_th]:bg-indigo-50">
              <TableRow>
                <TableHead>Gói học</TableHead>
                <TableHead>Giá hiện tại</TableHead>
                <TableHead>Cập nhật gần nhất</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plans.map((plan) => (
                <TableRow key={plan.planCode}>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-gray-950">{plan.name}</span>
                      <span className="text-xs uppercase tracking-wide text-gray-500">{plan.planCode}</span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-base font-semibold text-indigo-700">
                    {formatVnd(plan.priceVnd)}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-col gap-0.5 text-sm text-gray-600">
                      <span>{plan.updatedAt ? `Cập nhật ${formatStudentLearningDate(plan.updatedAt)}` : 'Chưa cập nhật'}</span>
                      <span className="font-medium text-gray-800">{plan.updatedByName ?? 'Không rõ'}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Sửa giá gói ${plan.planCode}`}
                        onClick={() => setEditTarget(plan)}
                      >
                        <Pencil aria-hidden="true" />
                        Sửa giá
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Lịch sử giá gói ${plan.planCode}`}
                        onClick={() => setHistoryTarget(plan)}
                      >
                        <Clock aria-hidden="true" />
                        Lịch sử giá
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editTarget ? (
        <PriceEditDialog
          plan={editTarget}
          open
          onOpenChange={(next) => {
            if (!next) setEditTarget(null)
          }}
          onSaved={() => {
            setEditTarget(null)
            void loadPlans()
          }}
        />
      ) : null}

      {historyTarget ? (
        <PriceHistoryDialog
          plan={historyTarget}
          open
          onOpenChange={(next) => {
            if (!next) setHistoryTarget(null)
          }}
        />
      ) : null}
    </div>
  )
}
