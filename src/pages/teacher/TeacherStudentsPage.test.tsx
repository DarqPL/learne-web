import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TeacherStudentsPage } from './TeacherStudentsPage'
import {
  correctTeacherStudentEmail,
  createTeacherStudent,
  listTeacherStudents,
  lockTeacherStudent,
  resendTeacherStudentInvitation,
  unlockTeacherStudent,
} from '../../lib/api/teacherStudentApi'
import type { TeacherStudentSummary } from '../../lib/api/types'

vi.mock('../../lib/api/teacherStudentApi', () => ({
  listTeacherStudents: vi.fn(),
  createTeacherStudent: vi.fn(),
  correctTeacherStudentEmail: vi.fn(),
  lockTeacherStudent: vi.fn(),
  unlockTeacherStudent: vi.fn(),
  resendTeacherStudentInvitation: vi.fn(),
}))

const mockedList = vi.mocked(listTeacherStudents)
const mockedCreate = vi.mocked(createTeacherStudent)
const mockedCorrectEmail = vi.mocked(correctTeacherStudentEmail)
const mockedLock = vi.mocked(lockTeacherStudent)
const mockedUnlock = vi.mocked(unlockTeacherStudent)
const mockedResend = vi.mocked(resendTeacherStudentInvitation)

function apiResponse(data: TeacherStudentSummary[]): Awaited<ReturnType<typeof listTeacherStudents>> {
  return {
    data: { content: data, page: 0, size: data.length, totalElements: data.length, totalPages: 1 },
  } as Awaited<ReturnType<typeof listTeacherStudents>>
}

function makeStudent(overrides: Partial<TeacherStudentSummary> = {}): TeacherStudentSummary {
  return {
    id: 1,
    fullName: 'Học viên A',
    email: 'a@example.com',
    active: true,
    locked: false,
    lockSource: null,
    mustChangePassword: true,
    createdAt: '2026-12-01T10:00:00Z',
    invitationDelivery: {
      status: 'SENT',
      requestedAt: null,
      completedAt: null,
      failureCode: null,
      canResend: true,
    },
    ...overrides,
  }
}

function renderPage() {
  return render(
    <MemoryRouter>
      <TeacherStudentsPage />
    </MemoryRouter>,
  )
}

function tableRows() {
  const body = document.querySelector('[data-slot="table-body"]')
  if (!body) return []
  return within(body as HTMLElement).queryAllByRole('row')
}

describe('TeacherStudentsPage', () => {
  beforeEach(() => {
    mockedList.mockReset()
    mockedCreate.mockReset()
    mockedCorrectEmail.mockReset()
    mockedLock.mockReset()
    mockedUnlock.mockReset()
    mockedResend.mockReset()
    mockedLock.mockResolvedValue({ data: { message: 'ok' } } as never)
    mockedUnlock.mockResolvedValue({ data: { message: 'ok' } } as never)
  })

  it('loads and renders owned students without sending an owner id', async () => {
    mockedList.mockResolvedValue(
      apiResponse([
        makeStudent(),
        makeStudent({ id: 2, fullName: 'Học viên B', email: 'b@example.com', mustChangePassword: false }),
      ]),
    )

    renderPage()

    expect(await screen.findByText('Học viên A')).toBeInTheDocument()
    expect(screen.getByText('Học viên B')).toBeInTheDocument()
    expect(screen.getByText('a@example.com')).toBeInTheDocument()
    expect(screen.getByText('b@example.com')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Học viên của tôi' })).toBeInTheDocument()
    expect(tableRows()).toHaveLength(2)

    expect(mockedList).toHaveBeenCalledWith(expect.objectContaining({ page: 0, size: 6 }))
    expect(mockedList.mock.calls[0][0]).not.toHaveProperty('teacherId')
    expect(mockedList.mock.calls[0][0]).not.toHaveProperty('ownerTeacherId')
  })

  it('opens the create dialog, trims name and email, calls the API, and refreshes the list', async () => {
    mockedList.mockResolvedValue(apiResponse([makeStudent()]))
    mockedCreate.mockResolvedValue({ data: makeStudent({ id: 3, fullName: 'Học viên mới' }) } as never)

    renderPage()
    await screen.findByText('Học viên A')

    fireEvent.click(screen.getByRole('button', { name: 'Tạo học viên' }))
    const dialog = await screen.findByRole('dialog')

    fireEvent.change(within(dialog).getByLabelText('Họ và tên'), { target: { value: '  Học viên mới  ' } })
    fireEvent.change(within(dialog).getByLabelText('Email'), { target: { value: '  new@example.com  ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tạo tài khoản' }))

    await waitFor(() => expect(mockedCreate).toHaveBeenCalledWith({ fullName: 'Học viên mới', email: 'new@example.com' }))
    expect(mockedCreate.mock.calls[0][0]).not.toHaveProperty('teacherId')
    await waitFor(() => expect(mockedList.mock.calls.length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText(/Đã tạo tài khoản học viên/)).toBeInTheDocument()
  })

  it('validates a blank name and an invalid email before calling the API', async () => {
    mockedList.mockResolvedValue(apiResponse([makeStudent()]))

    renderPage()
    await screen.findByText('Học viên A')

    fireEvent.click(screen.getByRole('button', { name: 'Tạo học viên' }))
    const dialog = await screen.findByRole('dialog')

    fireEvent.change(within(dialog).getByLabelText('Email'), { target: { value: 'not-an-email' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tạo tài khoản' }))

    expect(within(dialog).getByText('Vui lòng nhập họ và tên.')).toBeInTheDocument()
    expect(within(dialog).getByText('Email không hợp lệ.')).toBeInTheDocument()
    expect(mockedCreate).not.toHaveBeenCalled()
  })

  it('shows the duplicate-email error inside the create dialog', async () => {
    mockedList.mockResolvedValue(apiResponse([makeStudent()]))
    mockedCreate.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { message: 'Email đã được sử dụng.' } },
    })

    renderPage()
    await screen.findByText('Học viên A')

    fireEvent.click(screen.getByRole('button', { name: 'Tạo học viên' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Họ và tên'), { target: { value: 'Học viên mới' } })
    fireEvent.change(within(dialog).getByLabelText('Email'), { target: { value: 'taken@example.com' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tạo tài khoản' }))

    const alert = await within(dialog).findByRole('alert')
    expect(within(alert).getByText('Email đã được sử dụng.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('locks and unlocks through the confirmation dialog and refreshes the list', async () => {
    mockedList.mockResolvedValue(
      apiResponse([
        makeStudent(),
        makeStudent({ id: 2, fullName: 'Học viên B', email: 'b@example.com', locked: true, lockSource: 'TEACHER' }),
      ]),
    )

    renderPage()
    await screen.findByText('Học viên A')

    fireEvent.click(screen.getByRole('button', { name: 'Khóa Học viên A' }))
    let dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByRole('heading', { name: 'Khóa tài khoản Học viên A' })).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Khóa' }))

    await waitFor(() => expect(mockedLock).toHaveBeenCalledWith(1))
    await waitFor(() => expect(mockedList.mock.calls.length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Mở khóa Học viên B' }))
    dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mở khóa' }))

    await waitFor(() => expect(mockedUnlock).toHaveBeenCalledWith(2))
    await waitFor(() => expect(mockedList.mock.calls.length).toBeGreaterThanOrEqual(3))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('disables unlock for an admin-locked row and explains why', async () => {
    mockedList.mockResolvedValue(
      apiResponse([makeStudent({ id: 4, fullName: 'Học viên bị quản trị khóa', locked: true, lockSource: 'ADMIN', mustChangePassword: false })]),
    )

    renderPage()
    await screen.findByText('Học viên bị quản trị khóa')

    const unlockButton = screen.getByRole('button', { name: 'Mở khóa Học viên bị quản trị khóa' })
    expect(unlockButton).toBeDisabled()
    expect(screen.getByText('Tài khoản bị khóa bởi quản trị viên.')).toBeInTheDocument()

    fireEvent.click(unlockButton)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(mockedUnlock).not.toHaveBeenCalled()
  })

  it('confirms a resend before calling the API and shows the pending disabled state', async () => {
    mockedList.mockResolvedValue(
      apiResponse([
        makeStudent({
          invitationDelivery: {
            status: 'FAILED',
            requestedAt: null,
            completedAt: null,
            failureCode: 'SMTP_ERROR',
            canResend: true,
          },
        }),
      ]),
    )
    let resolveResend!: (value: Awaited<ReturnType<typeof resendTeacherStudentInvitation>>) => void
    mockedResend.mockReturnValue(
      new Promise((resolve) => {
        resolveResend = resolve
      }) as never,
    )

    renderPage()
    await screen.findByText('Học viên A')

    fireEvent.click(screen.getByRole('button', { name: 'Gửi lại lời mời Học viên A' }))

    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByRole('heading', { name: 'Gửi lại lời mời cho Học viên A' })).toBeInTheDocument()
    expect(within(dialog).getByText(/Mật khẩu tạm trước đó sẽ ngừng hoạt động/)).toBeInTheDocument()
    expect(mockedResend).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Gửi lại lời mời' }))

    await waitFor(() => expect(mockedResend).toHaveBeenCalledWith(1))
    expect(within(dialog).getByRole('button', { name: 'Gửi lại lời mời' })).toBeDisabled()

    resolveResend({
      data: { status: 'QUEUED', requestedAt: null, completedAt: null, failureCode: null, canResend: false },
    } as Awaited<ReturnType<typeof resendTeacherStudentInvitation>>)

    await waitFor(() => expect(mockedList.mock.calls.length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByText(/Yêu cầu gửi lại lời mời đã được tiếp nhận/)).toBeInTheDocument()
  })

  it('renders disabled resend controls with reasons for pending, cooldown, and ineligible rows', async () => {
    mockedList.mockResolvedValue(
      apiResponse([
        makeStudent({
          id: 1,
          fullName: 'Đang gửi lời mời',
          invitationDelivery: { status: 'QUEUED', requestedAt: null, completedAt: null, failureCode: null, canResend: false },
        }),
        makeStudent({
          id: 2,
          fullName: 'Vừa gửi lời mời',
          invitationDelivery: { status: 'SENT', requestedAt: null, completedAt: null, failureCode: null, canResend: false },
        }),
        makeStudent({
          id: 3,
          fullName: 'Đã ngừng hoạt động',
          active: false,
          mustChangePassword: false,
          invitationDelivery: { status: 'NOT_REQUESTED', requestedAt: null, completedAt: null, failureCode: null, canResend: false },
        }),
      ]),
    )

    renderPage()
    await screen.findByText('Đang gửi lời mời')

    const pendingButton = screen.getByRole('button', { name: 'Gửi lại lời mời Đang gửi lời mời' })
    const cooldownButton = screen.getByRole('button', { name: 'Gửi lại lời mời Vừa gửi lời mời' })
    const ineligibleButton = screen.getByRole('button', { name: 'Gửi lại lời mời Đã ngừng hoạt động' })

    expect(pendingButton).toBeDisabled()
    expect(pendingButton).toHaveAttribute('title', 'Lời mời đang được gửi. Vui lòng chờ gửi xong rồi thử lại.')
    expect(cooldownButton).toBeDisabled()
    expect(cooldownButton).toHaveAttribute('title', 'Lời mời vừa được gửi gần đây. Vui lòng thử lại sau.')
    expect(ineligibleButton).toBeDisabled()
    expect(ineligibleButton).toHaveAttribute('title', 'Tài khoản đã ngừng hoạt động nên không thể gửi lại lời mời.')

    fireEvent.click(pendingButton)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(mockedResend).not.toHaveBeenCalled()
  })

  it('shows a resend failure as an action error while keeping the table visible', async () => {
    mockedList.mockResolvedValue(
      apiResponse([
        makeStudent({
          invitationDelivery: {
            status: 'FAILED',
            requestedAt: null,
            completedAt: null,
            failureCode: 'SMTP_ERROR',
            canResend: true,
          },
        }),
      ]),
    )
    mockedResend.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { message: 'Lời mời vừa được gửi gần đây. Vui lòng thử lại sau.' } },
    })

    renderPage()
    await screen.findByText('Học viên A')

    fireEvent.click(screen.getByRole('button', { name: 'Gửi lại lời mời Học viên A' }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Gửi lại lời mời' }))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Không thể gửi lại lời mời')).toBeInTheDocument()
    expect(within(alert).getByText('Lời mời vừa được gửi gần đây. Vui lòng thử lại sau.')).toBeInTheDocument()
    expect(screen.queryByText('Không thể tải danh sách học viên')).not.toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByText('Học viên A')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gửi lại lời mời Học viên A' })).toBeEnabled()
  })

  it('corrects an email through the dialog and refreshes the row', async () => {
    mockedList.mockResolvedValue(apiResponse([makeStudent()]))
    mockedCorrectEmail.mockResolvedValue({ data: makeStudent({ email: 'corrected@example.com' }) } as never)

    renderPage()
    await screen.findByText('Học viên A')

    fireEvent.click(screen.getByRole('button', { name: 'Sửa email Học viên A' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Sửa email học viên')).toBeInTheDocument()

    const emailInput = within(dialog).getByLabelText('Email mới')
    expect(emailInput).toHaveValue('a@example.com')
    fireEvent.change(emailInput, { target: { value: '  corrected@example.com  ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu email' }))

    await waitFor(() => expect(mockedCorrectEmail).toHaveBeenCalledWith(1, { email: 'corrected@example.com' }))
    await waitFor(() => expect(mockedList.mock.calls.length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText(/Đã cập nhật email học viên/)).toBeInTheDocument()
  })

  it('reports an unchanged normalized email without calling the API or claiming a resend', async () => {
    mockedList.mockResolvedValue(apiResponse([makeStudent()]))

    renderPage()
    await screen.findByText('Học viên A')

    fireEvent.click(screen.getByRole('button', { name: 'Sửa email Học viên A' }))
    const dialog = await screen.findByRole('dialog')

    fireEvent.change(within(dialog).getByLabelText('Email mới'), { target: { value: '  A@EXAMPLE.COM  ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu email' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedCorrectEmail).not.toHaveBeenCalled()
    expect(screen.getByText('Email không thay đổi.')).toBeInTheDocument()
    expect(screen.queryByText(/Đã cập nhật email học viên/)).not.toBeInTheDocument()
    expect(mockedList).toHaveBeenCalledTimes(1)
  })

  it('hides email correction after onboarding and while locked', async () => {
    mockedList.mockResolvedValue(
      apiResponse([
        makeStudent({ id: 1, fullName: 'Đã đổi mật khẩu', mustChangePassword: false }),
        makeStudent({ id: 2, fullName: 'Đang bị khóa', locked: true, lockSource: 'TEACHER' }),
      ]),
    )

    renderPage()
    await screen.findByText('Đã đổi mật khẩu')

    expect(screen.queryByRole('button', { name: 'Sửa email Đã đổi mật khẩu' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sửa email Đang bị khóa' })).not.toBeInTheDocument()
  })

  it('renders the brief account and invitation status labels', async () => {
    mockedList.mockResolvedValue(
      apiResponse([
        makeStudent({ id: 1, fullName: 'Học viên hoạt động', mustChangePassword: false, invitationDelivery: { status: 'SENT', requestedAt: null, completedAt: null, failureCode: null, canResend: true } }),
        makeStudent({ id: 2, fullName: 'Học viên bị khóa', locked: true, lockSource: 'TEACHER', invitationDelivery: { status: 'FAILED', requestedAt: null, completedAt: null, failureCode: 'SMTP_ERROR', canResend: true } }),
        makeStudent({ id: 3, fullName: 'Học viên chưa đổi mật khẩu', invitationDelivery: { status: 'QUEUED', requestedAt: null, completedAt: null, failureCode: null, canResend: false } }),
        makeStudent({ id: 4, fullName: 'Học viên ngừng hoạt động', active: false, mustChangePassword: false, invitationDelivery: { status: 'SKIPPED', requestedAt: null, completedAt: null, failureCode: null, canResend: false } }),
        makeStudent({ id: 5, fullName: 'Học viên chưa gửi', mustChangePassword: false, invitationDelivery: { status: 'NOT_REQUESTED', requestedAt: null, completedAt: null, failureCode: null, canResend: false } }),
      ]),
    )

    renderPage()
    await screen.findByText('Học viên hoạt động')

    for (const label of ['Đang hoạt động', 'Bị khóa', 'Chưa đổi mật khẩu', 'Ngừng hoạt động']) {
      expect(screen.getAllByText(label)[0]).toHaveAttribute('data-slot', 'badge')
    }
    for (const label of ['Đã gửi', 'Gửi lỗi', 'Đang gửi', 'Đã bỏ qua', 'Chưa gửi']) {
      expect(screen.getAllByText(label)[0]).toHaveAttribute('data-slot', 'badge')
    }
  })

  it('shows the empty state', async () => {
    mockedList.mockResolvedValue(apiResponse([]))

    renderPage()

    expect(await screen.findByText('Chưa có học viên nào.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tạo học viên' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
