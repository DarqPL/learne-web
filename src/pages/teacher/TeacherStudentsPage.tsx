import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  TriangleAlert,
  XCircle,
} from 'lucide-react'
import { getApiErrorMessage } from '../../lib/api/client'
import {
  correctTeacherStudentEmail,
  createTeacherStudent,
  listTeacherStudents,
  lockTeacherStudent,
  resendTeacherStudentInvitation,
  unlockTeacherStudent,
} from '../../lib/api/teacherStudentApi'
import type { InvitationDelivery, TeacherStudentSummary } from '../../lib/api/types'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../components/shadcn/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '../../components/shadcn/ui/alert'
import { Badge } from '../../components/shadcn/ui/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '../../components/shadcn/ui/breadcrumb'
import { Button } from '../../components/shadcn/ui/button'
import { Card, CardContent } from '../../components/shadcn/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/shadcn/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '../../components/shadcn/ui/field'
import { Input } from '../../components/shadcn/ui/input'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
} from '../../components/shadcn/ui/pagination'
import { Skeleton } from '../../components/shadcn/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/shadcn/ui/table'
import { validateForm } from '../../lib/validation/validateForm'
import { email as emailValidator, fullName as fullNameValidator, required } from '../../lib/validation/validators'

const PAGE_SIZE = 6

type AccountStatus = 'inactive' | 'locked' | 'mustChange' | 'active'

const accountStatusOf = (student: TeacherStudentSummary): AccountStatus => {
  if (!student.active) return 'inactive'
  if (student.locked) return 'locked'
  if (student.mustChangePassword) return 'mustChange'
  return 'active'
}

const accountStatusLabels: Record<AccountStatus, string> = {
  inactive: 'Ngừng hoạt động',
  locked: 'Bị khóa',
  mustChange: 'Chưa đổi mật khẩu',
  active: 'Đang hoạt động',
}

const accountStatusBadgeClassNames: Record<AccountStatus, string> = {
  inactive: 'border-border bg-muted text-muted-foreground',
  locked: 'border-destructive/30 bg-destructive/10 text-destructive',
  mustChange: 'border-warning/40 bg-warning-background text-warning-foreground',
  active: 'border-success/40 bg-success-background text-success-foreground',
}

type InvitationStatus = 'pending' | 'sent' | 'failed' | 'notRequested' | 'skipped'

const invitationStatusOf = (delivery: InvitationDelivery | null | undefined): InvitationStatus => {
  switch (delivery?.status) {
    case 'QUEUED':
    case 'SENDING':
    case 'RETRYING':
      return 'pending'
    case 'SENT':
      return 'sent'
    case 'FAILED':
      return 'failed'
    case 'SKIPPED':
      return 'skipped'
    default:
      return 'notRequested'
  }
}

const invitationStatusLabels: Record<InvitationStatus, string> = {
  pending: 'Đang gửi',
  sent: 'Đã gửi',
  failed: 'Gửi lỗi',
  notRequested: 'Chưa gửi',
  skipped: 'Đã bỏ qua',
}

const invitationStatusBadgeClassNames: Record<InvitationStatus, string> = {
  pending: 'border-warning/40 bg-warning-background text-warning-foreground',
  sent: 'border-success/40 bg-success-background text-success-foreground',
  failed: 'border-destructive/30 bg-destructive/10 text-destructive',
  notRequested: 'border-border bg-muted text-muted-foreground',
  skipped: 'border-border bg-muted text-muted-foreground',
}

const isInvitationPending = (delivery: InvitationDelivery | null | undefined) =>
  invitationStatusOf(delivery) === 'pending'

const normalizeEmail = (value: string) => value.trim().toLowerCase()

const resendDisabledReason = (student: TeacherStudentSummary) => {
  if (isInvitationPending(student.invitationDelivery)) {
    return 'Lời mời đang được gửi. Vui lòng chờ gửi xong rồi thử lại.'
  }
  if (!student.active) {
    return 'Tài khoản đã ngừng hoạt động nên không thể gửi lại lời mời.'
  }
  if (student.locked) {
    return 'Tài khoản đang bị khóa nên không thể gửi lại lời mời.'
  }
  if (!student.mustChangePassword) {
    return 'Học viên đã đổi mật khẩu nên không thể gửi lại lời mời.'
  }
  if (invitationStatusOf(student.invitationDelivery) === 'sent') {
    return 'Lời mời vừa được gửi gần đây. Vui lòng thử lại sau.'
  }
  return 'Không thể gửi lại lời mời cho tài khoản này.'
}

const formatCreatedAt = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN')
}

export function TeacherStudentsPage() {
  const [students, setStudents] = useState<TeacherStudentSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<{ title: string; message: string } | null>(null)
  const [info, setInfo] = useState<{ variant: 'success' | 'info'; title: string; message: string } | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [query, setQuery] = useState('')

  const [lockTarget, setLockTarget] = useState<TeacherStudentSummary | null>(null)
  const [lockError, setLockError] = useState<string | null>(null)
  const [lockProcessing, setLockProcessing] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [createName, setCreateName] = useState('')
  const [createEmail, setCreateEmail] = useState('')
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({})
  const [createError, setCreateError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const [emailTarget, setEmailTarget] = useState<TeacherStudentSummary | null>(null)
  const [newEmail, setNewEmail] = useState('')
  const [emailFieldError, setEmailFieldError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [emailSaving, setEmailSaving] = useState(false)

  const [resendTarget, setResendTarget] = useState<TeacherStudentSummary | null>(null)
  const [resendingId, setResendingId] = useState<number | null>(null)

  const loadStudents = useCallback(async (targetPage: number, targetQuery: string) => {
    try {
      const trimmedQuery = targetQuery.trim()
      const response = await listTeacherStudents({
        page: Math.max(0, targetPage - 1),
        size: PAGE_SIZE,
        q: trimmedQuery === '' ? undefined : trimmedQuery,
      })
      setStudents(response.data.content)
      setPage(response.data.page + 1)
      setTotalPages(Math.max(1, response.data.totalPages))
      setError(null)
      setActionError(null)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Không thể tải danh sách học viên.'))
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const response = await listTeacherStudents({ page: 0, size: PAGE_SIZE })
        if (cancelled) return
        setStudents(response.data.content)
        setPage(response.data.page + 1)
        setTotalPages(Math.max(1, response.data.totalPages))
        setError(null)
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err, 'Không thể tải danh sách học viên.'))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const safePage = Math.min(Math.max(1, page), totalPages)

  const handleSearch = (event: FormEvent) => {
    event.preventDefault()
    const nextQuery = searchInput.trim()
    setQuery(nextQuery)
    void loadStudents(1, nextQuery)
  }

  const resetCreateForm = () => {
    setCreateName('')
    setCreateEmail('')
    setCreateFieldErrors({})
    setCreateError(null)
  }

  const handleOpenCreate = () => {
    resetCreateForm()
    setCreateOpen(true)
  }

  const handleCreate = (event: FormEvent) => {
    event.preventDefault()
    if (creating) return
    const fieldErrors = validateForm(
      { fullName: createName, email: createEmail },
      {
        fullName: [fullNameValidator()],
        email: [required(), emailValidator()],
      },
    )
    if (Object.keys(fieldErrors).length > 0) {
      setCreateFieldErrors(fieldErrors)
      return
    }
    setCreateFieldErrors({})
    setCreateError(null)
    setCreating(true)
    void (async () => {
      try {
        await createTeacherStudent({ fullName: createName.trim(), email: createEmail.trim() })
        setCreateOpen(false)
        resetCreateForm()
        setActionError(null)
        setInfo({
          variant: 'success',
          title: 'Thành công',
          message:
            'Đã tạo tài khoản học viên và xếp hàng gửi lời mời. Vui lòng kiểm tra email trước khi học viên đổi mật khẩu tạm.',
        })
        await loadStudents(1, query)
      } catch (err) {
        setCreateError(getApiErrorMessage(err, 'Không thể tạo tài khoản học viên.'))
      } finally {
        setCreating(false)
      }
    })()
  }

  const handleOpenEmail = (student: TeacherStudentSummary) => {
    setEmailTarget(student)
    setNewEmail(student.email)
    setEmailFieldError(null)
    setEmailError(null)
  }

  const handleCorrectEmail = (event: FormEvent) => {
    event.preventDefault()
    if (!emailTarget || emailSaving) return
    const fieldErrors = validateForm(
      { email: newEmail },
      { email: [required(), emailValidator()] },
    )
    if (fieldErrors.email) {
      setEmailFieldError(fieldErrors.email)
      return
    }
    setEmailFieldError(null)
    setEmailError(null)
    if (normalizeEmail(newEmail) === normalizeEmail(emailTarget.email)) {
      setEmailTarget(null)
      setActionError(null)
      setInfo({ variant: 'info', title: 'Không có thay đổi', message: 'Email không thay đổi.' })
      return
    }
    setEmailSaving(true)
    void (async () => {
      try {
        await correctTeacherStudentEmail(emailTarget.id, { email: newEmail.trim() })
        setEmailTarget(null)
        setActionError(null)
        setInfo({
          variant: 'success',
          title: 'Thành công',
          message: 'Đã cập nhật email học viên và xếp hàng gửi lại lời mời.',
        })
        await loadStudents(page, query)
      } catch (err) {
        setEmailError(getApiErrorMessage(err, 'Không thể cập nhật email học viên.'))
      } finally {
        setEmailSaving(false)
      }
    })()
  }

  const handleOpenLock = (student: TeacherStudentSummary) => {
    if (student.locked && student.lockSource === 'ADMIN') return
    setLockError(null)
    setLockTarget(student)
  }

  const handleConfirmLock = () => {
    if (!lockTarget || lockProcessing) return
    if (lockTarget.lockSource === 'ADMIN') {
      setLockError('Tài khoản đang bị khóa bởi quản trị viên.')
      return
    }
    setLockProcessing(true)
    setLockError(null)
    void (async () => {
      try {
        if (lockTarget.locked) {
          await unlockTeacherStudent(lockTarget.id)
        } else {
          await lockTeacherStudent(lockTarget.id)
        }
        setActionError(null)
        setInfo({
          variant: 'success',
          title: 'Thành công',
          message: lockTarget.locked ? 'Đã mở khóa tài khoản học viên.' : 'Đã khóa tài khoản học viên.',
        })
        await loadStudents(page, query)
        setLockTarget(null)
      } catch (err) {
        setLockError(getApiErrorMessage(err, 'Không thể cập nhật trạng thái tài khoản.'))
      } finally {
        setLockProcessing(false)
      }
    })()
  }

  const handleOpenResend = (student: TeacherStudentSummary) => {
    if (resendingId !== null || !student.invitationDelivery?.canResend) return
    setResendTarget(student)
  }

  const handleConfirmResend = () => {
    if (!resendTarget || resendingId !== null) return
    const student = resendTarget
    setResendingId(student.id)
    setActionError(null)
    setInfo(null)
    void (async () => {
      try {
        await resendTeacherStudentInvitation(student.id)
        setInfo({
          variant: 'success',
          title: 'Thành công',
          message: 'Yêu cầu gửi lại lời mời đã được tiếp nhận.',
        })
        setResendTarget(null)
        await loadStudents(page, query)
      } catch (err) {
        setResendTarget(null)
        setActionError({
          title: 'Không thể gửi lại lời mời',
          message: getApiErrorMessage(err, 'Không thể gửi lại lời mời. Vui lòng thử lại.'),
        })
      } finally {
        setResendingId(null)
      }
    })()
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="flex flex-col gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>Học viên</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Học viên của tôi</h1>
            <p className="text-sm text-muted-foreground">
              Tạo và quản lý tài khoản học viên do bạn phụ trách, theo dõi trạng thái tài khoản và lời mời đăng nhập.
            </p>
          </div>
          <Button onClick={handleOpenCreate}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Tạo học viên
          </Button>
        </div>
      </section>

      <form className="flex min-w-0 flex-wrap items-center gap-2" role="search" onSubmit={handleSearch}>
        <Input
          aria-label="Tìm học viên"
          className="max-w-sm"
          placeholder="Tìm theo tên hoặc email"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <Button type="submit" variant="outline">
          Tìm
        </Button>
      </form>

      {info ? (
        <Alert variant={info.variant}>
          <AlertTitle>{info.title}</AlertTitle>
          <AlertDescription className={info.variant === 'success' ? 'text-success-foreground' : 'text-info-foreground'}>
            {info.message}
          </AlertDescription>
        </Alert>
      ) : null}

      {actionError ? (
        <Alert variant="destructive">
          <XCircle aria-hidden="true" data-icon="inline-start" />
          <AlertTitle>{actionError.title}</AlertTitle>
          <AlertDescription className="text-destructive">{actionError.message}</AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <XCircle aria-hidden="true" data-icon="inline-start" />
          <AlertTitle>Không thể tải danh sách học viên</AlertTitle>
          <AlertDescription className="text-destructive">{error}</AlertDescription>
        </Alert>
      ) : students === null ? (
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </div>
      ) : students.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-sm">
          Chưa có học viên nào.
        </div>
      ) : (
        <>
          <Card className="gap-0 overflow-hidden py-0">
            <CardContent className="p-0">
              <div className="[&>[data-slot=table-container]]:max-h-[60vh] [&>[data-slot=table-container]]:overflow-y-auto">
                <Table className="[&_tr]:border-border">
                  <TableHeader className="sticky top-0 z-10 [&_th]:bg-muted">
                    <TableRow>
                      <TableHead>Họ và tên</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead>Lời mời</TableHead>
                      <TableHead>Ngày tạo</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student) => {
                      const accountStatus = accountStatusOf(student)
                      const invitationStatus = invitationStatusOf(student.invitationDelivery)
                      const adminLocked = student.locked && student.lockSource === 'ADMIN'
                      const canCorrectEmail = student.active && student.mustChangePassword && !student.locked
                      const canResend = student.invitationDelivery?.canResend === true
                      const resending = resendingId === student.id
                      return (
                        <TableRow key={student.id}>
                          <TableCell className="font-medium">{student.fullName}</TableCell>
                          <TableCell>{student.email}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={accountStatusBadgeClassNames[accountStatus]}>
                              {accountStatusLabels[accountStatus]}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={invitationStatusBadgeClassNames[invitationStatus]}>
                              {invitationStatusLabels[invitationStatus]}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatCreatedAt(student.createdAt)}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {canCorrectEmail ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  aria-label={`Sửa email ${student.fullName}`}
                                  onClick={() => handleOpenEmail(student)}
                                >
                                  <Pencil aria-hidden="true" />
                                  Sửa email
                                </Button>
                              ) : null}
                              <Button
                                variant="outline"
                                size="sm"
                                loading={resending}
                                disabled={resending || !canResend}
                                aria-label={`Gửi lại lời mời ${student.fullName}`}
                                title={canResend ? undefined : resendDisabledReason(student)}
                                onClick={() => handleOpenResend(student)}
                              >
                                {resending ? 'Đang gửi...' : 'Gửi lại lời mời'}
                              </Button>
                              {adminLocked ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled
                                  aria-label={`Mở khóa ${student.fullName}`}
                                  title="Tài khoản bị khóa bởi quản trị viên."
                                >
                                  <LockOpen aria-hidden="true" />
                                  Mở khóa
                                </Button>
                              ) : (
                                <Button
                                  variant={student.locked ? 'secondary' : 'outline'}
                                  size="sm"
                                  aria-label={`${student.locked ? 'Mở khóa' : 'Khóa'} ${student.fullName}`}
                                  onClick={() => handleOpenLock(student)}
                                >
                                  {student.locked ? <LockOpen aria-hidden="true" /> : <Lock aria-hidden="true" />}
                                  {student.locked ? 'Mở khóa' : 'Khóa'}
                                </Button>
                              )}
                            </div>
                            {adminLocked ? (
                              <p className="mt-1 text-right text-xs text-muted-foreground">
                                Tài khoản bị khóa bởi quản trị viên.
                              </p>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {totalPages > 1 ? (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationLink
                    href="#"
                    size="default"
                    className="gap-1 px-2.5 sm:pl-2.5 aria-disabled:opacity-50 aria-disabled:pointer-events-none"
                    aria-label="Trang trước"
                    onClick={(event) => {
                      event.preventDefault()
                      void loadStudents(Math.max(1, safePage - 1), query)
                    }}
                    aria-disabled={safePage === 1}
                  >
                    <ChevronLeft aria-hidden="true" />
                    <span>Trang trước</span>
                  </PaginationLink>
                </PaginationItem>
                {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                  <PaginationItem key={pageNumber}>
                    <PaginationLink
                      href="#"
                      isActive={pageNumber === safePage}
                      onClick={(event) => {
                        event.preventDefault()
                        void loadStudents(pageNumber, query)
                      }}
                    >
                      {pageNumber}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationLink
                    href="#"
                    size="default"
                    className="gap-1 px-2.5 sm:pr-2.5 aria-disabled:opacity-50 aria-disabled:pointer-events-none"
                    aria-label="Trang sau"
                    onClick={(event) => {
                      event.preventDefault()
                      void loadStudents(Math.min(totalPages, safePage + 1), query)
                    }}
                    aria-disabled={safePage === totalPages}
                  >
                    <span>Trang sau</span>
                    <ChevronRight aria-hidden="true" />
                  </PaginationLink>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          ) : null}
        </>
      )}

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          if (creating) return
          setCreateOpen(open)
          if (!open) resetCreateForm()
        }}
      >
        <DialogContent showCloseButton={!creating}>
          <DialogHeader>
            <DialogTitle>Tạo tài khoản học viên</DialogTitle>
            <DialogDescription>
              Học viên sẽ nhận email chứa mật khẩu tạm và phải đổi mật khẩu khi đăng nhập lần đầu.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} noValidate>
            <FieldGroup className="gap-4">
              <Field data-invalid={createFieldErrors.fullName ? true : undefined}>
                <FieldLabel htmlFor="teacher-student-fullName">Họ và tên</FieldLabel>
                <Input
                  id="teacher-student-fullName"
                  value={createName}
                  disabled={creating}
                  aria-invalid={createFieldErrors.fullName ? true : undefined}
                  onChange={(event) => setCreateName(event.target.value)}
                  autoComplete="off"
                  required
                />
                {createFieldErrors.fullName ? <FieldError>{createFieldErrors.fullName}</FieldError> : null}
              </Field>
              <Field data-invalid={createFieldErrors.email ? true : undefined}>
                <FieldLabel htmlFor="teacher-student-email">Email</FieldLabel>
                <Input
                  id="teacher-student-email"
                  type="email"
                  value={createEmail}
                  disabled={creating}
                  aria-invalid={createFieldErrors.email ? true : undefined}
                  onChange={(event) => setCreateEmail(event.target.value)}
                  autoComplete="off"
                  placeholder="hocvien@example.com"
                  required
                />
                {createFieldErrors.email ? <FieldError>{createFieldErrors.email}</FieldError> : null}
                <FieldDescription>
                  Vui lòng kiểm tra kỹ email. Bạn chỉ có thể sửa email trước khi học viên đổi mật khẩu tạm.
                </FieldDescription>
              </Field>
              {createError ? (
                <Alert variant="destructive">
                  <XCircle aria-hidden="true" data-icon="inline-start" />
                  <AlertTitle>Không thể tạo tài khoản học viên</AlertTitle>
                  <AlertDescription className="text-destructive">{createError}</AlertDescription>
                </Alert>
              ) : null}
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" disabled={creating} onClick={() => setCreateOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" loading={creating} disabled={creating}>
                Tạo tài khoản
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={emailTarget !== null}
        onOpenChange={(open) => {
          if (emailSaving) return
          if (!open) setEmailTarget(null)
        }}
      >
        <DialogContent showCloseButton={!emailSaving}>
          <DialogHeader>
            <DialogTitle>Sửa email học viên</DialogTitle>
            <DialogDescription>
              Hệ thống sẽ gửi lại lời mời đến địa chỉ mới. Email cũ sẽ không còn nhận được thông tin đăng nhập.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCorrectEmail} noValidate>
            <FieldGroup className="gap-4">
              <Field data-invalid={emailFieldError ? true : undefined}>
                <FieldLabel htmlFor="teacher-student-new-email">Email mới</FieldLabel>
                <Input
                  id="teacher-student-new-email"
                  type="email"
                  value={newEmail}
                  disabled={emailSaving}
                  aria-invalid={emailFieldError ? true : undefined}
                  onChange={(event) => setNewEmail(event.target.value)}
                  autoComplete="off"
                  required
                />
                {emailFieldError ? <FieldError>{emailFieldError}</FieldError> : null}
              </Field>
              {emailError ? (
                <Alert variant="destructive">
                  <XCircle aria-hidden="true" data-icon="inline-start" />
                  <AlertTitle>Không thể cập nhật email học viên</AlertTitle>
                  <AlertDescription className="text-destructive">{emailError}</AlertDescription>
                </Alert>
              ) : null}
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" disabled={emailSaving} onClick={() => setEmailTarget(null)}>
                Hủy
              </Button>
              <Button type="submit" loading={emailSaving} disabled={emailSaving}>
                Lưu email
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={resendTarget !== null}
        onOpenChange={(open) => {
          if (resendingId !== null) return
          if (!open) setResendTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-warning-background text-warning-foreground">
                <TriangleAlert className="size-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <AlertDialogTitle>Gửi lại lời mời cho {resendTarget?.fullName}</AlertDialogTitle>
                <AlertDialogDescription>
                  Hệ thống sẽ tạo mật khẩu tạm mới và gửi lời mời đến{' '}
                  <span className="font-semibold text-foreground">{resendTarget?.email}</span>.
                  <span className="mt-2 block rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
                    Mật khẩu tạm trước đó sẽ ngừng hoạt động ngay sau khi bạn xác nhận.
                  </span>
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline" disabled={resendingId !== null}>
                Hủy
              </Button>
            </AlertDialogCancel>
            <Button
              loading={resendingId === resendTarget?.id}
              disabled={resendingId !== null}
              onClick={handleConfirmResend}
            >
              Gửi lại lời mời
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={lockTarget !== null}
        onOpenChange={(open) => {
          if (lockProcessing) return
          if (!open) {
            setLockTarget(null)
            setLockError(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <TriangleAlert className="size-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <AlertDialogTitle>
                  {lockTarget?.locked ? `Mở khóa tài khoản ${lockTarget?.fullName}` : `Khóa tài khoản ${lockTarget?.fullName}`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {lockTarget?.locked ? (
                    <>
                      Mở khóa tài khoản <span className="font-semibold text-foreground">{lockTarget?.fullName}</span> (
                      {lockTarget?.email})?
                      <span className="mt-2 block rounded-lg bg-success-background px-3 py-2 text-sm font-medium text-success-foreground">
                        Học viên sẽ có thể đăng nhập trở lại.
                      </span>
                    </>
                  ) : (
                    <>
                      Khóa tài khoản <span className="font-semibold text-foreground">{lockTarget?.fullName}</span> (
                      {lockTarget?.email})?
                      <span className="mt-2 block rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
                        Học viên sẽ không thể đăng nhập cho đến khi được mở khóa và lời mời đang chờ sẽ bị hủy.
                      </span>
                    </>
                  )}
                </AlertDialogDescription>
                {lockError ? (
                  <Alert variant="destructive">
                    <XCircle aria-hidden="true" data-icon="inline-start" />
                    <AlertTitle>Không thể cập nhật trạng thái tài khoản</AlertTitle>
                    <AlertDescription className="text-destructive">{lockError}</AlertDescription>
                  </Alert>
                ) : null}
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline" disabled={lockProcessing}>
                Hủy
              </Button>
            </AlertDialogCancel>
            {lockTarget?.locked ? (
              <Button variant="secondary" loading={lockProcessing} disabled={lockProcessing} onClick={handleConfirmLock}>
                Mở khóa
              </Button>
            ) : (
              <Button variant="destructive" loading={lockProcessing} disabled={lockProcessing} onClick={handleConfirmLock}>
                Khóa
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
