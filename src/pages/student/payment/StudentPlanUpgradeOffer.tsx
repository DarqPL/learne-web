import { useState } from 'react'
import { ArrowRight, TriangleAlert } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../components/shadcn/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '../../../components/shadcn/ui/alert'
import { Button } from '../../../components/shadcn/ui/button'
import { getApiErrorMessage } from '../../../lib/api/client'
import { upgradePlanNow } from '../../../lib/api/studentMonetizationApi'
import type { EarlyUpgradeOffer } from '../../../lib/api/types'

const formatPlanDate = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

interface StudentPlanUpgradeOfferProps {
  offer: EarlyUpgradeOffer
  onUpgraded: () => void
}

export function StudentPlanUpgradeOffer({ offer, onUpgraded }: StudentPlanUpgradeOfferProps) {
  const [open, setOpen] = useState(false)
  const [upgrading, setUpgrading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleOpenChange(nextOpen: boolean) {
    if (upgrading) return
    setOpen(nextOpen)
    if (!nextOpen) setError(null)
  }

  async function handleConfirm() {
    if (upgrading) return
    setUpgrading(true)
    setError(null)
    try {
      await upgradePlanNow(offer.subscriptionId)
      setOpen(false)
      onUpgraded()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Không thể kích hoạt PRO sớm.'))
    } finally {
      setUpgrading(false)
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4">
      <div className="flex items-start gap-2 text-sm font-semibold text-red-800">
        <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Chuyển sang PRO ngay</span>
      </div>
      <p className="text-sm leading-6 text-red-700">
        Gói VIP hiện tại kết thúc ngày {formatPlanDate(offer.currentPlanEndsAt)}. Bạn có thể kích hoạt gói PRO đã mua ngay
        bây giờ thay vì chờ đến ngày bắt đầu.
      </p>
      <p className="rounded-xl bg-white/70 px-3 py-2 text-xs font-medium leading-5 text-red-700">
        Phần VIP còn lại sẽ bị hủy và không được hoàn tiền. Thao tác này không thể hoàn tác.
      </p>
      <Button variant="destructive" size="sm" onClick={() => setOpen(true)}>
        Kích hoạt PRO ngay
        <ArrowRight aria-hidden="true" />
      </Button>

      <AlertDialog open={open} onOpenChange={handleOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600">
                <TriangleAlert aria-hidden="true" className="size-5" />
              </div>
              <div className="flex flex-col gap-1">
                <AlertDialogTitle>Kích hoạt PRO ngay và hủy phần VIP còn lại?</AlertDialogTitle>
                <AlertDialogDescription className="space-y-2">
                  <span className="block">
                    Gói VIP hiện tại kết thúc ngày {formatPlanDate(offer.currentPlanEndsAt)}.
                  </span>
                  <span className="block rounded-lg bg-red-50 px-3 py-2 font-medium text-red-700">
                    Phần VIP còn lại sẽ bị hủy và không được hoàn tiền.
                  </span>
                  <span className="block">
                    Gói PRO sẽ bắt đầu ngay và kéo dài đến {formatPlanDate(offer.newEndsAt)}.
                  </span>
                  <span className="block font-medium text-red-700">Thao tác này không thể hoàn tác.</span>
                </AlertDialogDescription>
                {error ? (
                  <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
                    <TriangleAlert aria-hidden="true" />
                    <AlertTitle>Không thể kích hoạt PRO sớm</AlertTitle>
                    <AlertDescription className="text-red-700">{error}</AlertDescription>
                  </Alert>
                ) : null}
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline" disabled={upgrading}>
                Giữ nguyên VIP
              </Button>
            </AlertDialogCancel>
            <Button variant="destructive" loading={upgrading} onClick={() => void handleConfirm()}>
              Xác nhận chuyển sang PRO
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
