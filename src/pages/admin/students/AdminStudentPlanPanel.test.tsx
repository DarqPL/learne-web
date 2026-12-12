import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminStudentPlanPanel } from './AdminStudentPlanPanel'
import {
  adminAssignPlan,
  adminCancelSubscription,
  adminPreviewPlanAssignment,
} from '../../../lib/api/adminPlanApi'
import type {
  AdminPlanAssignmentPreview,
  AdminStudentDetail,
  AdminStudentSubscription,
} from '../../../lib/api/types'

vi.mock('../../../lib/api/adminPlanApi', () => ({
  adminPreviewPlanAssignment: vi.fn(),
  adminAssignPlan: vi.fn(),
  adminCancelSubscription: vi.fn(),
}))

const mockedPreview = vi.mocked(adminPreviewPlanAssignment)
const mockedAssign = vi.mocked(adminAssignPlan)
const mockedCancel = vi.mocked(adminCancelSubscription)

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))

function makeStudent(overrides: Partial<AdminStudentDetail> = {}): AdminStudentDetail {
  return {
    userId: 42,
    fullName: 'Hoc Sinh Goi',
    email: 'plan@example.com',
    locked: false,
    mustChangePassword: false,
    stats: { totalXp: 10, currentStreakDays: 1, longestStreakDays: 2, lastActivityDate: null },
    enrollments: [],
    recentQuizAttempts: [],
    recentGrammarChecks: [],
    recentAiConversations: [],
    proPlusEligible: false,
    currentPlan: null,
    nextPlan: null,
    subscriptions: [],
    ...overrides,
  }
}

function makeSubscription(overrides: Partial<AdminStudentSubscription> = {}): AdminStudentSubscription {
  return {
    id: 77,
    planCode: 'PRO',
    source: 'ADMIN_GRANT',
    state: 'ACTIVE',
    startsAt: '2026-03-01T00:00:00.000Z',
    endsAt: '2026-03-31T00:00:00.000Z',
    orderPublicId: null,
    grantedByName: 'Quan Tri Vien',
    grantReason: 'Tang hoc vien',
    cancelledByName: null,
    cancelledAt: null,
    cancelReason: null,
    originalStartsAt: null,
    originalEndsAt: null,
    activatedEarlyAt: null,
    activatedEarlyByName: null,
    ...overrides,
  }
}

function makePreview(overrides: Partial<AdminPlanAssignmentPreview> = {}): AdminPlanAssignmentPreview {
  return {
    timelineToken: 'timeline-token-1',
    planCode: 'PRO',
    startsAt: '2026-07-01T00:00:00.000Z',
    endsAt: '2026-07-31T00:00:00.000Z',
    currentPlanCode: null,
    currentPlanEndsAt: null,
    upcomingPlans: [],
    pendingSamePlanOrderCount: 0,
    ...overrides,
  }
}

function renderPanel(student: AdminStudentDetail, onChanged = vi.fn()) {
  render(<AdminStudentPlanPanel student={student} onChanged={onChanged} />)
  return onChanged
}

async function choosePlan(name: 'VIP' | 'PRO' | 'Pro+') {
  fireEvent.click(screen.getByRole('combobox', { name: 'Gói học' }))
  fireEvent.click(await screen.findByRole('option', { name }))
}

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {}
}

describe('AdminStudentPlanPanel', () => {
  beforeEach(() => {
    mockedPreview.mockReset()
    mockedAssign.mockReset()
    mockedCancel.mockReset()
  })

  it('shows the current plan, source and history states', () => {
    renderPanel(
      makeStudent({
        currentPlan: {
          planCode: 'PRO',
          startsAt: '2026-03-01T00:00:00.000Z',
          endsAt: '2026-03-31T00:00:00.000Z',
          source: 'PURCHASE',
        },
        nextPlan: {
          planCode: 'VIP',
          startsAt: '2026-04-01T00:00:00.000Z',
          endsAt: '2026-05-01T00:00:00.000Z',
        },
        subscriptions: [
          makeSubscription({ id: 77, source: 'ADMIN_GRANT', state: 'ACTIVE' }),
          makeSubscription({
            id: 78,
            planCode: 'VIP',
            source: 'PURCHASE',
            state: 'UPCOMING',
            orderPublicId: 'ORDER-123',
            grantedByName: null,
            grantReason: null,
            originalStartsAt: '2026-04-01T00:00:00.000Z',
            originalEndsAt: '2026-05-01T00:00:00.000Z',
            activatedEarlyAt: '2026-03-20T00:00:00.000Z',
            activatedEarlyByName: 'Nguoi Kich Hoat',
          }),
          makeSubscription({
            id: 79,
            state: 'CANCELLED',
            grantedByName: null,
            grantReason: null,
            cancelReason: 'Sai goi',
          }),
        ],
      }),
    )

    expect(screen.getByText('Gói học')).toBeInTheDocument()
    expect(screen.getAllByText('PRO').length).toBeGreaterThan(0)
    expect(screen.getByText('Nguồn: Mua')).toBeInTheDocument()
    expect(screen.getByText(/^Bắt đầu: /)).toBeInTheDocument()
    expect(screen.getByText(`Sắp tới: VIP từ ${formatDateTime('2026-04-01T00:00:00.000Z')}`)).toBeInTheDocument()
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument()
    expect(screen.getByText('Sắp tới')).toBeInTheDocument()
    expect(screen.getByText('Đã hủy')).toBeInTheDocument()
    expect(screen.getByText('ORDER-123')).toBeInTheDocument()
    expect(screen.getByText('Quan Tri Vien')).toBeInTheDocument()
    expect(screen.getByText('Tang hoc vien')).toBeInTheDocument()
    expect(screen.getByText(/Sai goi/)).toBeInTheDocument()
    expect(screen.getByText(/Kích hoạt sớm: /)).toBeInTheDocument()
    expect(screen.getByText(/Trước đó: /)).toBeInTheDocument()
  })

  it('shows Free when the student has no current plan', () => {
    renderPanel(
      makeStudent({
        nextPlan: { planCode: 'PRO', startsAt: '2026-04-01T00:00:00.000Z', endsAt: '2026-05-01T00:00:00.000Z' },
      }),
    )

    expect(screen.getByText('Miễn phí')).toBeInTheDocument()
    expect(screen.getByText('Học viên chưa có gói trả phí đang hoạt động.')).toBeInTheDocument()
    expect(screen.getByText(`Sắp tới: PRO từ ${formatDateTime('2026-04-01T00:00:00.000Z')}`)).toBeInTheDocument()
  })

  it('fetches the server preview and shows exact dates with the pending-order warning', async () => {
    mockedPreview.mockResolvedValue({
      data: makePreview({ pendingSamePlanOrderCount: 1 }),
    } as never)
    renderPanel(
      makeStudent({
        currentPlan: {
          planCode: 'VIP',
          startsAt: '2026-03-01T00:00:00.000Z',
          endsAt: '2026-06-30T00:00:00.000Z',
          source: 'PURCHASE',
        },
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Gán gói' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Gán gói học' })).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Thời hạn (ngày)')).toHaveValue(30)

    await choosePlan('PRO')

    await waitFor(() =>
      expect(mockedPreview).toHaveBeenCalledWith(42, { planCode: 'PRO', durationDays: 30 }),
    )
    expect(await within(dialog).findByText(`Bắt đầu: ${formatDateTime('2026-07-01T00:00:00.000Z')}`)).toBeInTheDocument()
    expect(within(dialog).getByText(`Kết thúc: ${formatDateTime('2026-07-31T00:00:00.000Z')}`)).toBeInTheDocument()
    expect(within(dialog).getByText(/1 đơn hàng cùng gói đang chờ thanh toán/)).toBeInTheDocument()
  })

  it('describes a future preview as queued and keeps current benefits unchanged', async () => {
    mockedPreview.mockResolvedValue({
      data: makePreview({
        startsAt: '2099-01-01T00:00:00.000Z',
        endsAt: '2099-01-31T00:00:00.000Z',
      }),
    } as never)
    renderPanel(makeStudent())

    fireEvent.click(screen.getByRole('button', { name: 'Gán gói' }))
    const dialog = await screen.findByRole('dialog')
    await choosePlan('PRO')

    expect(
      await within(dialog).findByText(
        `Cấp hoặc gia hạn gói cho Hoc Sinh Goi. Gói mới sẽ được xếp lịch từ ${formatDateTime('2099-01-01T00:00:00.000Z')}.`,
      ),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('Gói mới sẽ được xếp lịch')).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        `Gói mới sẽ bắt đầu từ ${formatDateTime('2099-01-01T00:00:00.000Z')}; quyền lợi hiện tại không thay đổi. Kiểm tra kỹ gói, thời hạn và ngày bắt đầu trước khi xác nhận. Thao tác này không thể hoàn tác.`,
      ),
    ).toBeInTheDocument()
    expect(within(dialog).queryByText('Thay đổi có hiệu lực ngay')).not.toBeInTheDocument()
  })

  it('describes an immediate preview as effective now', async () => {
    mockedPreview.mockResolvedValue({
      data: makePreview({
        startsAt: '2000-01-01T00:00:00.000Z',
        endsAt: '2000-01-31T00:00:00.000Z',
      }),
    } as never)
    renderPanel(makeStudent())

    fireEvent.click(screen.getByRole('button', { name: 'Gán gói' }))
    const dialog = await screen.findByRole('dialog')
    await choosePlan('PRO')

    expect(
      await within(dialog).findByText(
        'Cấp hoặc gia hạn gói cho Hoc Sinh Goi. Lịch áp dụng do máy chủ tính toán và có hiệu lực ngay.',
      ),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('Thay đổi có hiệu lực ngay')).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        'Học viên nhận quyền lợi mới ngay khi gán. Kiểm tra kỹ gói, thời hạn và ngày bắt đầu trước khi xác nhận. Thao tác này không thể hoàn tác.',
      ),
    ).toBeInTheDocument()
  })

  it('disables Pro+ for a non-eligible student with an explanation', async () => {
    renderPanel(makeStudent({ proPlusEligible: false }))

    fireEvent.click(screen.getByRole('button', { name: 'Gán gói' }))
    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).getByText('Pro+ chỉ dành cho học viên do giảng viên tạo.'),
    ).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('combobox', { name: 'Gói học' }))
    const proPlusOption = await screen.findByRole('option', { name: 'Pro+' })
    expect(proPlusOption).toHaveAttribute('data-disabled')
  })

  it('disables submit and ignores a stale preview when the duration is invalid', async () => {
    let resolvePreview: ((value: { data: AdminPlanAssignmentPreview }) => void) | undefined
    const pendingPreview = new Promise<{ data: AdminPlanAssignmentPreview }>((resolve) => {
      resolvePreview = resolve
    })
    mockedPreview.mockReturnValue(pendingPreview as never)
    renderPanel(makeStudent())

    fireEvent.click(screen.getByRole('button', { name: 'Gán gói' }))
    const dialog = await screen.findByRole('dialog')
    await choosePlan('PRO')
    await waitFor(() => expect(mockedPreview).toHaveBeenCalledTimes(1))

    fireEvent.change(within(dialog).getByLabelText('Thời hạn (ngày)'), { target: { value: '0' } })
    fireEvent.change(within(dialog).getByLabelText('Lý do'), { target: { value: 'Tặng gói' } })
    expect(within(dialog).getByText('Nhập thời hạn hợp lệ để xem trước lịch áp dụng.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Xác nhận gán gói' })).toBeDisabled()

    await act(async () => {
      resolvePreview?.({ data: makePreview() })
      await Promise.resolve()
    })

    expect(within(dialog).queryByText(`Bắt đầu: ${formatDateTime('2026-07-01T00:00:00.000Z')}`)).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Xác nhận gán gói' })).toBeDisabled()
    expect(mockedAssign).not.toHaveBeenCalled()
  })

  it('submits the preview timeline token and notifies the parent', async () => {
    const onChanged = vi.fn()
    mockedPreview.mockResolvedValue({
      data: makePreview({ timelineToken: 'preview-token-abc' }),
    } as never)
    mockedAssign.mockResolvedValue({ data: { currentPlan: null, nextPlan: null, subscriptions: [] } } as never)
    renderPanel(makeStudent(), onChanged)

    fireEvent.click(screen.getByRole('button', { name: 'Gán gói' }))
    const dialog = await screen.findByRole('dialog')
    await choosePlan('PRO')
    await within(dialog).findByText(`Bắt đầu: ${formatDateTime('2026-07-01T00:00:00.000Z')}`)

    fireEvent.change(within(dialog).getByLabelText('Lý do'), { target: { value: '  Tặng gói dùng thử  ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận gán gói' }))

    await waitFor(() =>
      expect(mockedAssign).toHaveBeenCalledWith(42, {
        planCode: 'PRO',
        durationDays: 30,
        reason: 'Tặng gói dùng thử',
        timelineToken: 'preview-token-abc',
      }),
    )
    expect(onChanged).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('refreshes the preview and shows the new dates on a 409 conflict', async () => {
    mockedPreview
      .mockResolvedValueOnce({ data: makePreview({ timelineToken: 'old-token' }) } as never)
      .mockResolvedValueOnce({
        data: makePreview({
          timelineToken: 'new-token',
          startsAt: '2026-08-01T00:00:00.000Z',
          endsAt: '2026-08-31T00:00:00.000Z',
        }),
      } as never)
    mockedAssign.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { message: 'Plan timeline changed.' } },
    })
    renderPanel(makeStudent())

    fireEvent.click(screen.getByRole('button', { name: 'Gán gói' }))
    const dialog = await screen.findByRole('dialog')
    await choosePlan('PRO')
    await within(dialog).findByText(`Bắt đầu: ${formatDateTime('2026-07-01T00:00:00.000Z')}`)

    fireEvent.change(within(dialog).getByLabelText('Lý do'), { target: { value: 'Tặng gói' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận gán gói' }))

    await waitFor(() => expect(mockedPreview).toHaveBeenCalledTimes(2))
    expect(
      await within(dialog).findByText(`Bắt đầu: ${formatDateTime('2026-08-01T00:00:00.000Z')}`),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('Lịch gói đã thay đổi')).toBeInTheDocument()
    expect(mockedAssign).toHaveBeenCalledTimes(1)
  })

  it('offers cancel only for Admin grants', () => {
    renderPanel(
      makeStudent({
        subscriptions: [
          makeSubscription({ id: 77, source: 'ADMIN_GRANT', state: 'ACTIVE' }),
          makeSubscription({ id: 78, source: 'PURCHASE', state: 'ACTIVE' }),
          makeSubscription({ id: 79, source: 'ADMIN_GRANT', state: 'CANCELLED' }),
        ],
      }),
    )

    expect(screen.getAllByRole('button', { name: /^Hủy gói / })).toHaveLength(1)
  })

  it('requires a reason and calls the cancel API for an Admin grant', async () => {
    const onChanged = vi.fn()
    mockedCancel.mockResolvedValue({ data: { currentPlan: null, nextPlan: null, subscriptions: [] } } as never)
    renderPanel(makeStudent({ subscriptions: [makeSubscription({ id: 77, source: 'ADMIN_GRANT' })] }), onChanged)

    fireEvent.click(screen.getByRole('button', { name: 'Hủy gói PRO' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(
      within(dialog).getByText('Quyền truy cập sẽ bị thu hồi ngay lập tức. Thao tác này không thể hoàn tác.'),
    ).toBeInTheDocument()
    const confirm = within(dialog).getByRole('button', { name: 'Xác nhận hủy' })
    expect(confirm).toBeDisabled()

    fireEvent.change(within(dialog).getByLabelText('Lý do hủy'), { target: { value: 'Thu hồi gói' } })
    expect(confirm).toBeEnabled()
    fireEvent.click(confirm)

    await waitFor(() =>
      expect(mockedCancel).toHaveBeenCalledWith(42, 77, { reason: 'Thu hồi gói' }),
    )
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('uses scheduled-plan copy when cancelling an upcoming Admin grant', async () => {
    renderPanel(
      makeStudent({
        subscriptions: [
          makeSubscription({
            id: 77,
            source: 'ADMIN_GRANT',
            state: 'UPCOMING',
            startsAt: '2099-01-01T00:00:00.000Z',
            endsAt: '2099-01-31T00:00:00.000Z',
          }),
        ],
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Hủy gói PRO' }))
    const dialog = await screen.findByRole('alertdialog')

    expect(
      within(dialog).getByText('Gói đã lên lịch sẽ bị hủy; không ảnh hưởng quyền lợi hiện tại.'),
    ).toBeInTheDocument()
    expect(within(dialog).queryByText(/thu hồi ngay lập tức/i)).not.toBeInTheDocument()
  })
})
