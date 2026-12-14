import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/shadcn/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/shadcn/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/shadcn/ui/field'
import { Textarea } from '@/components/shadcn/ui/textarea'
import type { CourseVisibilityRequestType } from '../../../lib/api/types'

const MAX_REASON_LENGTH = 2000
const reasonErrorId = 'course-visibility-request-reason-error'

const visibilityRequestCopy: Record<CourseVisibilityRequestType, { title: string; description: string }> = {
  HIDE: {
    title: 'Ẩn khóa học',
    description: 'Gửi yêu cầu ẩn khóa học khỏi học viên. Quản trị viên sẽ xem xét trước khi khóa học bị ẩn.',
  },
  SHOW: {
    title: 'Yêu cầu hiện lại khóa học',
    description: 'Gửi yêu cầu hiện lại khóa học cho học viên. Quản trị viên sẽ xem xét trước khi khóa học được hiện lại.',
  },
}

export interface CourseVisibilityRequestDialogProps {
  open: boolean
  type: CourseVisibilityRequestType
  courseName: string
  loading?: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (reason: string) => Promise<boolean>
}

export function CourseVisibilityRequestDialog({
  open,
  type,
  courseName,
  loading = false,
  onOpenChange,
  onSubmit,
}: CourseVisibilityRequestDialogProps) {
  const [reason, setReason] = useState('')
  const [validation, setValidation] = useState<string | null>(null)
  const copy = visibilityRequestCopy[type]
  const Icon = type === 'HIDE' ? EyeOff : Eye
  const trimmedReason = reason.trim()

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (loading) return
      setReason('')
      setValidation(null)
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loading) return
    if (!trimmedReason) {
      setValidation('Vui lòng nhập lý do.')
      return
    }
    if (trimmedReason.length > MAX_REASON_LENGTH) {
      setValidation(`Lý do tối đa ${MAX_REASON_LENGTH} ký tự.`)
      return
    }
    setValidation(null)
    // Keep the reason when the page reports a failed submit so the teacher can retry.
    await onSubmit(trimmedReason)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[520px]" showCloseButton={!loading}>
        <DialogHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <Icon className="size-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <DialogTitle>{copy.title}</DialogTitle>
              <DialogDescription>
                Khóa học <span className="font-semibold text-gray-900">{courseName}</span>. {copy.description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Field data-invalid={validation ? true : undefined} data-disabled={loading ? true : undefined}>
            <FieldLabel htmlFor="course-visibility-request-reason">Lý do</FieldLabel>
            <Textarea
              id="course-visibility-request-reason"
              value={reason}
              maxLength={MAX_REASON_LENGTH}
              aria-invalid={validation ? true : undefined}
              aria-describedby={validation ? reasonErrorId : undefined}
              disabled={loading}
              onChange={(event) => {
                setReason(event.target.value)
                if (validation) setValidation(null)
              }}
              placeholder="Nhập lý do gửi quản trị viên xem xét."
            />
            <p className="text-xs text-muted-foreground">
              {trimmedReason.length}/{MAX_REASON_LENGTH} ký tự
            </p>
            {validation ? <FieldError id={reasonErrorId}>{validation}</FieldError> : null}
          </Field>
          <DialogFooter className="mt-4">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={loading}>
                Hủy
              </Button>
            </DialogClose>
            <Button type="submit" loading={loading} disabled={loading || trimmedReason.length === 0}>
              Gửi yêu cầu
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
