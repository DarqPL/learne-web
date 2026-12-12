import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminPlanCatalogPage } from './AdminPlanCatalogPage'
import {
  adminListPlanPriceHistory,
  adminListPlans,
  adminUpdatePlanPrice,
} from '../../../lib/api/adminPlanApi'
import type { AdminPlanCatalogItem, PlanPriceHistory } from '../../../lib/api/types'
import { formatVnd } from '../../student/payment/paymentUtils'

vi.mock('../../../lib/api/adminPlanApi', () => ({
  adminListPlans: vi.fn(),
  adminUpdatePlanPrice: vi.fn(),
  adminListPlanPriceHistory: vi.fn(),
  adminPreviewPlanAssignment: vi.fn(),
  adminAssignPlan: vi.fn(),
  adminCancelSubscription: vi.fn(),
}))

const mockedListPlans = vi.mocked(adminListPlans)
const mockedUpdatePlanPrice = vi.mocked(adminUpdatePlanPrice)
const mockedListPlanPriceHistory = vi.mocked(adminListPlanPriceHistory)

const plans: AdminPlanCatalogItem[] = [
  {
    planCode: 'VIP',
    name: 'Gói VIP',
    priceVnd: 199000,
    updatedAt: '2026-12-01T03:15:00.000Z',
    updatedByName: 'Quản trị viên A',
  },
  {
    planCode: 'PRO',
    name: 'Gói PRO',
    priceVnd: 299000,
    updatedAt: '2026-12-02T04:20:00.000Z',
    updatedByName: 'Quản trị viên B',
  },
  {
    planCode: 'PRO_PLUS',
    name: 'Gói PRO PLUS',
    priceVnd: 499000,
    updatedAt: '2026-12-03T05:25:00.000Z',
    updatedByName: 'Quản trị viên C',
  },
]

const vipHistory: PlanPriceHistory[] = [
  {
    id: 1,
    planCode: 'VIP',
    oldPriceVnd: 199000,
    newPriceVnd: 249000,
    reason: 'Điều chỉnh theo chi phí vận hành',
    changedByName: 'Quản trị viên B',
    changedAt: '2026-12-05T08:30:00.000Z',
  },
]

function apiResponse<T>(data: T) {
  return { data } as never
}

// Intl formats VND with non-breaking spaces; normalize so text queries match.
function priceText(amount: number) {
  return formatVnd(amount).replace(/\s/g, ' ')
}

beforeEach(() => {
  mockedListPlans.mockReset()
  mockedUpdatePlanPrice.mockReset()
  mockedListPlanPriceHistory.mockReset()

  mockedListPlans.mockResolvedValue(apiResponse(plans))
  mockedUpdatePlanPrice.mockResolvedValue(apiResponse(plans[0]))
  mockedListPlanPriceHistory.mockResolvedValue(apiResponse(vipHistory))
})

describe('AdminPlanCatalogPage', () => {
  it('renders the three current prices and last-updated metadata', async () => {
    render(<AdminPlanCatalogPage />)

    expect(await screen.findByRole('heading', { name: 'Gói học' })).toBeInTheDocument()
    expect(screen.getByText('Gói VIP')).toBeInTheDocument()
    expect(screen.getByText('Gói PRO')).toBeInTheDocument()
    expect(screen.getByText('Gói PRO PLUS')).toBeInTheDocument()

    expect(screen.getByText(priceText(199000))).toBeInTheDocument()
    expect(screen.getByText(priceText(299000))).toBeInTheDocument()
    expect(screen.getByText(priceText(499000))).toBeInTheDocument()

    expect(screen.getByText('Quản trị viên A')).toBeInTheDocument()
    expect(screen.getByText('Quản trị viên B')).toBeInTheDocument()
    expect(screen.getByText('Quản trị viên C')).toBeInTheDocument()
  })

  it('opens the price dialog with the old price and the order impact warning', async () => {
    render(<AdminPlanCatalogPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Sửa giá gói VIP' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Sửa giá gói VIP' })).toBeInTheDocument()
    expect(within(dialog).getByText(priceText(199000))).toBeInTheDocument()
    expect(within(dialog).getByText(/1\.000/)).toBeInTheDocument()
    expect(within(dialog).getByText(/100\.000\.000/)).toBeInTheDocument()
    expect(within(dialog).getByText(/3–500 ký tự/)).toBeInTheDocument()
    expect(within(dialog).getByText(/Chỉ các đơn hàng mới/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/đã thanh toán/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/đang chờ thanh toán/i)).toBeInTheDocument()
  })

  it('disables submit when the price is invalid or the reason is blank', async () => {
    render(<AdminPlanCatalogPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Sửa giá gói VIP' }))
    const dialog = await screen.findByRole('dialog')
    const submit = within(dialog).getByRole('button', { name: 'Lưu giá mới' })
    const priceInput = within(dialog).getByLabelText('Giá mới (VND)')
    const reasonInput = within(dialog).getByLabelText('Lý do thay đổi')

    expect(submit).toBeDisabled()

    fireEvent.change(reasonInput, { target: { value: 'Cập nhật giá' } })
    fireEvent.change(priceInput, { target: { value: '' } })
    expect(submit).toBeDisabled()

    fireEvent.change(priceInput, { target: { value: '0' } })
    expect(submit).toBeDisabled()

    fireEvent.change(priceInput, { target: { value: '999' } })
    expect(submit).toBeDisabled()

    fireEvent.change(priceInput, { target: { value: '100000001' } })
    expect(submit).toBeDisabled()

    fireEvent.change(priceInput, { target: { value: '250000' } })
    expect(submit).toBeEnabled()

    fireEvent.change(reasonInput, { target: { value: '   ' } })
    expect(submit).toBeDisabled()

    fireEvent.change(reasonInput, { target: { value: 'ab' } })
    expect(submit).toBeDisabled()

    fireEvent.change(reasonInput, { target: { value: 'a'.repeat(501) } })
    expect(submit).toBeDisabled()
  })

  it('keeps submit disabled when the price equals the current price', async () => {
    render(<AdminPlanCatalogPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Sửa giá gói VIP' }))
    const dialog = await screen.findByRole('dialog')
    const submit = within(dialog).getByRole('button', { name: 'Lưu giá mới' })

    fireEvent.change(within(dialog).getByLabelText('Lý do thay đổi'), { target: { value: 'Giữ nguyên giá' } })
    fireEvent.change(within(dialog).getByLabelText('Giá mới (VND)'), { target: { value: '199000' } })
    expect(submit).toBeDisabled()

    fireEvent.change(within(dialog).getByLabelText('Giá mới (VND)'), { target: { value: '200000' } })
    expect(submit).toBeEnabled()
  })

  it('submits the exact price and reason through the API', async () => {
    render(<AdminPlanCatalogPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Sửa giá gói VIP' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Giá mới (VND)'), { target: { value: '250000' } })
    fireEvent.change(within(dialog).getByLabelText('Lý do thay đổi'), {
      target: { value: '  Điều chỉnh theo thị trường  ' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu giá mới' }))

    await waitFor(() =>
      expect(mockedUpdatePlanPrice).toHaveBeenCalledWith('VIP', {
        priceVnd: 250000,
        reason: 'Điều chỉnh theo thị trường',
      }),
    )
  })

  it('renders price history rows with old and new prices, reason, and admin', async () => {
    render(<AdminPlanCatalogPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Lịch sử giá gói VIP' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Lịch sử giá gói VIP' })).toBeInTheDocument()
    expect(within(dialog).getByText(priceText(199000))).toBeInTheDocument()
    expect(within(dialog).getByText(priceText(249000))).toBeInTheDocument()
    expect(within(dialog).getByText('Điều chỉnh theo chi phí vận hành')).toBeInTheDocument()
    expect(within(dialog).getByText('Quản trị viên B')).toBeInTheDocument()
    expect(mockedListPlanPriceHistory).toHaveBeenCalledWith('VIP')
  })
})
