import { useEffect, useState } from 'react'
import { AI_QUOTA_EXCEEDED_EVENT } from '../../lib/api/client'
import { Button } from '../shadcn/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../shadcn/ui/dialog'

export function AiQuotaDialog() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const handleQuotaExceeded = () => setOpen(true)
    window.addEventListener(AI_QUOTA_EXCEEDED_EVENT, handleQuotaExceeded)
    return () => window.removeEventListener(AI_QUOTA_EXCEEDED_EVENT, handleQuotaExceeded)
  }, [])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Bạn đã hết lượt sử dụng AI hôm nay</DialogTitle>
          <DialogDescription>
            Bạn đã dùng hết số lượt AI trong ngày. Lượt sử dụng sẽ được làm mới lúc 07:00 (giờ Việt Nam), hoặc bạn có thể nâng cấp gói để dùng thêm.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" onClick={() => setOpen(false)}>
            Đã hiểu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
