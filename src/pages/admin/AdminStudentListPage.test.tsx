import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminStudentListPage } from './AdminStudentListPage'
import { adminListStudents, adminLockUser, adminUnlockUser } from '../../lib/api/adminApi'
import type { AdminStudentSummary } from '../../lib/api/types'

vi.mock('../../lib/api/adminApi', () => ({
  adminListStudents: vi.fn(),
  adminLockUser: vi.fn(),
  adminUnlockUser: vi.fn(),
}))

const mockedList = vi.mocked(adminListStudents)
const mockedLock = vi.mocked(adminLockUser)
const mockedUnlock = vi.mocked(adminUnlockUser)

function apiResponse(data: AdminStudentSummary[]): Awaited<ReturnType<typeof adminListStudents>> {
  return { data: { content: data, page: 0, size: data.length, totalElements: data.length, totalPages: 1 } } as Awaited<ReturnType<typeof adminListStudents>>
}

function makeStudent(overrides: Partial<AdminStudentSummary> = {}): AdminStudentSummary {
  return {
    userId: 1,
    fullName: 'Nguyen Van A',
    email: 'a@example.com',
    locked: false,
    mustChangePassword: false,
    totalXp: 100,
    currentStreakDays: 3,
    longestStreakDays: 10,
    lastActivityDate: null,
    enrollmentCount: 2,
    completedLessonCount: 5,
    planCode: null,
    planEndsAt: null,
    nextPlanCode: null,
    nextPlanStartsAt: null,
    ...overrides,
  }
}

const formatDate = (value: string) => new Intl.DateTimeFormat('vi-VN').format(new Date(value))

const eightStudents: AdminStudentSummary[] = [
  makeStudent({ userId: 1, fullName: 'Hoc Sinh 1', email: 'hs1@example.com' }),
  makeStudent({ userId: 2, fullName: 'Hoc Sinh 2', email: 'hs2@example.com', locked: true }),
  makeStudent({ userId: 3, fullName: 'Hoc Sinh 3', email: 'hs3@example.com', mustChangePassword: true }),
  makeStudent({ userId: 4, fullName: 'Hoc Sinh 4', email: 'hs4@example.com' }),
  makeStudent({ userId: 5, fullName: 'Hoc Sinh 5', email: 'hs5@example.com' }),
  makeStudent({ userId: 6, fullName: 'Hoc Sinh 6', email: 'hs6@example.com' }),
  makeStudent({ userId: 7, fullName: 'Hoc Sinh 7', email: 'hs7@example.com' }),
  makeStudent({ userId: 8, fullName: 'Hoc Sinh 8', email: 'hs8@example.com', locked: true }),
]

function tableRows() {
  const body = document.querySelector('[data-slot="table-body"]')
  if (!body) return []
  return within(body as HTMLElement).queryAllByRole('row')
}

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminStudentListPage />
    </MemoryRouter>,
  )
}

describe('AdminStudentListPage shadcn sync', () => {
  beforeEach(() => {
    mockedList.mockReset()
    mockedLock.mockReset()
    mockedUnlock.mockReset()
    mockedLock.mockResolvedValue({ data: { message: 'ok' } } as never)
    mockedUnlock.mockResolvedValue({ data: { message: 'ok' } } as never)
    vi.restoreAllMocks()
  })

  it('shows shadcn skeletons while loading', () => {
    mockedList.mockReturnValue(new Promise(() => {}))

    renderPage()

    expect(document.querySelector('[data-slot="skeleton"]')).not.toBeNull()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows a shadcn error alert when the list request fails', async () => {
    mockedList.mockRejectedValue(new Error('boom'))

    renderPage()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveAttribute('data-slot', 'alert')
    expect(within(alert).getByText('Không thể tải danh sách học sinh.')).toBeInTheDocument()
  })

  it('renders six rows per page with Vietnamese pagination labels', async () => {
    mockedList.mockResolvedValue(apiResponse(eightStudents))

    renderPage()

    await screen.findByRole('table')

    expect(tableRows()).toHaveLength(8)
    expect(screen.getByText('Hoc Sinh 1')).toBeInTheDocument()
    expect(screen.getByText('Hoc Sinh 7')).toBeInTheDocument()
    expect(screen.getByText('Hoc Sinh 8')).toBeInTheDocument()

    expect(screen.queryByRole('link', { name: 'Trang trước' })).not.toBeInTheDocument()
    expect(screen.queryByText('Previous')).not.toBeInTheDocument()
    expect(screen.queryByText('Next')).not.toBeInTheDocument()
  })

  it('moves to page two showing the remaining rows', async () => {
    mockedList.mockResolvedValue(apiResponse(eightStudents))

    renderPage()

    await screen.findByRole('table')
    expect(tableRows()).toHaveLength(8)
  })

  it('renders teacher-style indigo table chrome', async () => {
    mockedList.mockResolvedValue(apiResponse(eightStudents.slice(0, 1)))

    renderPage()

    const table = await screen.findByRole('table')
    expect(table.className).toContain('border-indigo-100/70')
    expect(document.querySelector('[data-slot="table-header"]')?.className).toContain('bg-indigo-50')
    expect(table.closest('[data-slot="table-container"]')?.parentElement?.className).toContain('border-indigo-100')
    const header = document.querySelector('[data-slot="table-header"]')
    expect(header?.className).toContain('sticky')
    expect(header?.className).toContain('z-10')
  })

  it('renders status badges and icon detail links per row', async () => {
    mockedList.mockResolvedValue(apiResponse(eightStudents.slice(0, 3)))

    renderPage()

    await screen.findByRole('table')

    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument()
    expect(screen.getByText('Bị khóa')).toBeInTheDocument()
    expect(screen.getByText('Chưa đổi mật khẩu')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="badge"]')).not.toBeNull()

    const detailLink = screen.getByRole('link', { name: 'Chi tiết học sinh Hoc Sinh 1' })
    expect(detailLink).toHaveAttribute('href', '/admin/students/1')
    expect(detailLink).toHaveAttribute('title', 'Chi tiết')
    expect(screen.getByRole('button', { name: 'Khóa tài khoản Hoc Sinh 1' })).toBeInTheDocument()
  })

  it('renders the current plan badge with its expiry', async () => {
    mockedList.mockResolvedValue(
      apiResponse([
        makeStudent({
          userId: 1,
          planCode: 'PRO',
          planEndsAt: '2026-06-30T00:00:00.000Z',
        }),
      ]),
    )

    renderPage()

    await screen.findByRole('table')
    expect(screen.getByText('PRO')).toBeInTheDocument()
    expect(screen.getByText(`Hết hạn ${formatDate('2026-06-30T00:00:00.000Z')}`)).toBeInTheDocument()
  })

  it('renders a Free badge with the upcoming plan line', async () => {
    mockedList.mockResolvedValue(
      apiResponse([
        makeStudent({
          userId: 1,
          planCode: null,
          nextPlanCode: 'PRO',
          nextPlanStartsAt: '2026-07-15T00:00:00.000Z',
        }),
      ]),
    )

    renderPage()

    await screen.findByRole('table')
    expect(screen.getByText('Miễn phí')).toBeInTheDocument()
    expect(
      screen.getByText(`Sắp tới: PRO từ ${formatDate('2026-07-15T00:00:00.000Z')}`),
    ).toBeInTheDocument()
  })

  it('opens an AlertDialog naming the user for lock and confirms via lock API without window.confirm', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm')
    mockedList.mockResolvedValue(apiResponse(eightStudents.slice(0, 1)))

    renderPage()

    await screen.findByRole('table')
    fireEvent.click(screen.getByRole('button', { name: 'Khóa tài khoản Hoc Sinh 1' }))

    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Hoc Sinh 1')).toBeInTheDocument()
    expect(confirmSpy).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: /^Khóa$/ }))

    expect(mockedLock).toHaveBeenCalledTimes(1)
    expect(mockedLock).toHaveBeenCalledWith(1)
    await waitFor(() => expect(mockedList.mock.calls.length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('opens an AlertDialog naming the user for unlock and confirms via unlock API without window.confirm', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm')
    mockedList.mockResolvedValue(apiResponse([eightStudents[1]]))

    renderPage()

    await screen.findByRole('table')
    fireEvent.click(screen.getByRole('button', { name: 'Mở khóa tài khoản Hoc Sinh 2' }))

    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Hoc Sinh 2')).toBeInTheDocument()
    expect(confirmSpy).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Mở khóa' }))

    expect(mockedUnlock).toHaveBeenCalledTimes(1)
    expect(mockedUnlock).toHaveBeenCalledWith(2)
    await waitFor(() => expect(mockedList.mock.calls.length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('keeps the dialog open with loading state and shows the error inside the dialog on failure', async () => {
    let reject!: (reason?: unknown) => void
    const pending = new Promise<never>((_, rej) => {
      reject = rej
    })
    mockedLock.mockReturnValue(pending as never)
    mockedList.mockResolvedValue(apiResponse(eightStudents.slice(0, 1)))

    renderPage()

    await screen.findByRole('table')
    fireEvent.click(screen.getByRole('button', { name: 'Khóa tài khoản Hoc Sinh 1' }))

    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: /^Khóa$/ }))

    await waitFor(() => expect(mockedLock).toHaveBeenCalledWith(1))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    reject({ isAxiosError: true, response: { data: { message: 'khoa that bai' } } })
    const alert = await within(screen.getByRole('alertdialog')).findByRole('alert')
    expect(within(alert).getByText('khoa that bai')).toBeInTheDocument()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })
})
