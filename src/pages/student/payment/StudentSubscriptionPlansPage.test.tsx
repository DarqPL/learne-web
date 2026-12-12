import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StudentSubscriptionPlansPage } from './StudentSubscriptionPlansPage'
import { checkoutPlan, getStudentPlans, getStudentSubscription } from '../../../lib/api/studentMonetizationApi'
import type { EarlyUpgradeOffer, OrderResponse, StudentPlan, SubscriptionSummaryResponse } from '../../../lib/api/types'
import { formatVnd } from './paymentUtils'

vi.mock('../../../lib/api/studentMonetizationApi', () => ({
  checkoutPlan: vi.fn(),
  getStudentPlans: vi.fn(),
  getStudentSubscription: vi.fn(),
  upgradePlanNow: vi.fn(),
}))

const mockedCheckoutPlan = vi.mocked(checkoutPlan)
const mockedGetStudentPlans = vi.mocked(getStudentPlans)
const mockedGetStudentSubscription = vi.mocked(getStudentSubscription)

function checkoutApiResponse(data: OrderResponse): Awaited<ReturnType<typeof checkoutPlan>> {
  return { data } as Awaited<ReturnType<typeof checkoutPlan>>
}

function makeOrder(overrides: Partial<OrderResponse> = {}): OrderResponse {
  return {
    id: 77,
    publicId: '22222222-2222-4222-8222-222222222222',
    orderType: 'PLAN_SUBSCRIPTION',
    status: 'PENDING_PAYMENT',
    originalAmountVnd: 500000,
    discountAmountVnd: 0,
    finalAmountVnd: 500000,
    couponId: null,
    paymentProvider: 'SEPAY',
    paymentReference: 'LEPLAN77',
    upgradeNow: false,
    paidAt: null,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    items: [],
    paymentInstructions: null,
    ...overrides,
  }
}

function subscriptionApiResponse(data: SubscriptionSummaryResponse): Awaited<ReturnType<typeof getStudentSubscription>> {
  return { data } as Awaited<ReturnType<typeof getStudentSubscription>>
}

function plansApiResponse(data: StudentPlan[]): Awaited<ReturnType<typeof getStudentPlans>> {
  return { data } as Awaited<ReturnType<typeof getStudentPlans>>
}

function makeSubscription(overrides: Partial<SubscriptionSummaryResponse> = {}): SubscriptionSummaryResponse {
  return {
    planCode: null,
    aiDailyLimit: 50,
    aiUsedToday: 0,
    startsAt: null,
    endsAt: null,
    proPlusEligible: false,
    activePlans: [],
    upcomingPlans: [],
    timelineEnd: null,
    canUpgradeVipToProOnCheckout: false,
    upgradeOffer: null,
    ...overrides,
  }
}

const catalog: StudentPlan[] = [
  { planCode: 'VIP', name: 'VIP', priceVnd: 200000 },
  { planCode: 'PRO', name: 'PRO', priceVnd: 500000 },
  { planCode: 'PRO_PLUS', name: 'Pro+', priceVnd: 350000 },
]

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
}

function makeOffer(overrides: Partial<EarlyUpgradeOffer> = {}): EarlyUpgradeOffer {
  return {
    subscriptionId: 321,
    targetPlanCode: 'PRO',
    targetStartsAt: '2027-02-01T00:00:00Z',
    targetEndsAt: '2027-03-03T00:00:00Z',
    currentPlanEndsAt: '2027-01-15T00:00:00Z',
    newStartsAt: '2026-12-12T00:00:00Z',
    newEndsAt: '2027-01-11T00:00:00Z',
    ...overrides,
  }
}

function renderPlansPage() {
  return render(
    <MemoryRouter initialEntries={['/student/subscription']}>
      <Routes>
        <Route path="/student/subscription" element={<StudentSubscriptionPlansPage />} />
        <Route path="/student/payment/orders/22222222-2222-4222-8222-222222222222" element={<div>Payment order route</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function waitForCatalog() {
  await waitFor(() => expect(mockedGetStudentPlans).toHaveBeenCalled())
  await waitFor(() => expect(screen.getByRole('button', { name: 'Chọn gói PRO' })).toBeEnabled())
}

describe('StudentSubscriptionPlansPage', () => {
  beforeEach(() => {
    mockedCheckoutPlan.mockReset()
    mockedGetStudentPlans.mockReset()
    mockedGetStudentSubscription.mockReset()
    mockedGetStudentPlans.mockResolvedValue(plansApiResponse(catalog))
    mockedGetStudentSubscription.mockResolvedValue(subscriptionApiResponse(makeSubscription()))
  })

  it('renders live plan prices from the catalog', async () => {
    mockedGetStudentPlans.mockResolvedValue(
      plansApiResponse([
        { planCode: 'VIP', name: 'VIP', priceVnd: 111000 },
        { planCode: 'PRO', name: 'PRO', priceVnd: 222000 },
        { planCode: 'PRO_PLUS', name: 'Pro+', priceVnd: 333000 },
      ]),
    )

    renderPlansPage()

    expect(await screen.findByText(/111\.000/)).toBeInTheDocument()
    expect(screen.getByText(/222\.000/)).toBeInTheDocument()
    expect(screen.queryByText(/333\.000/)).not.toBeInTheDocument()
  })

  it('hides all plan prices while the catalog is loading and keeps checkout disabled', () => {
    mockedGetStudentPlans.mockReturnValue(new Promise(() => {}))

    renderPlansPage()

    expect(screen.queryByText(formatVnd(200000))).not.toBeInTheDocument()
    expect(screen.queryByText(formatVnd(500000))).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chọn gói VIP' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Chọn gói PRO' })).toBeDisabled()
  })

  it('hides all plan prices after a catalog error and keeps checkout disabled', async () => {
    mockedGetStudentPlans.mockRejectedValue(new Error('catalog failed'))

    renderPlansPage()

    expect((await screen.findAllByText(/không thể tải giá gói học/i)).length).toBeGreaterThan(0)
    expect(screen.queryByText(formatVnd(200000))).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chọn gói VIP' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Chọn gói PRO' })).toBeDisabled()
  })

  it('disables a queued plan card with a purchased label', async () => {
    mockedGetStudentSubscription.mockResolvedValue(
      subscriptionApiResponse(
        makeSubscription({
          planCode: 'VIP',
          activePlans: [{ planCode: 'VIP', startsAt: daysFromNow(-10), endsAt: daysFromNow(20) }],
          upcomingPlans: [{ planCode: 'PRO', startsAt: daysFromNow(21), endsAt: daysFromNow(51) }],
        }),
      ),
    )

    renderPlansPage()

    const queuedButton = await screen.findByRole('button', { name: /Đã mua, bắt đầu/ })
    expect(queuedButton).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Đang dùng VIP' })).toBeDisabled()
  })

  it('shows the PRO upgrade checkbox only when allowed and sends upgradeNow on checkout', async () => {
    mockedGetStudentSubscription.mockResolvedValue(
      subscriptionApiResponse(
        makeSubscription({
          planCode: 'VIP',
          startsAt: daysFromNow(-10),
          endsAt: '2027-01-15T00:00:00.000Z',
          activePlans: [{ planCode: 'VIP', startsAt: daysFromNow(-10), endsAt: '2027-01-15T00:00:00.000Z' }],
          canUpgradeVipToProOnCheckout: true,
        }),
      ),
    )
    mockedCheckoutPlan.mockResolvedValue(checkoutApiResponse(makeOrder({ upgradeNow: true })))

    renderPlansPage()
    await waitForCatalog()

    const checkbox = screen.getByRole('checkbox', { name: /kích hoạt PRO ngay khi thanh toán/i })
    expect(
      screen.getByText(/gói VIP hiện tại kết thúc ngày 15\/01\/2027 sẽ bị hủy và không được hoàn tiền/i),
    ).toBeInTheDocument()
    fireEvent.click(checkbox)
    fireEvent.click(screen.getByRole('button', { name: 'Chọn gói PRO' }))

    await waitFor(() => expect(mockedCheckoutPlan).toHaveBeenCalledWith('PRO', { upgradeNow: true }))
  })

  it('hides the PRO upgrade checkbox and the red offer button when no offer is available', async () => {
    mockedGetStudentSubscription.mockResolvedValue(
      subscriptionApiResponse(
        makeSubscription({
          planCode: 'VIP',
          activePlans: [{ planCode: 'VIP', startsAt: daysFromNow(-10), endsAt: daysFromNow(20) }],
        }),
      ),
    )

    renderPlansPage()
    await waitForCatalog()

    expect(screen.queryByRole('checkbox', { name: /kích hoạt PRO ngay khi thanh toán/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Kích hoạt PRO ngay' })).not.toBeInTheDocument()
  })

  it('shows the red early-upgrade button only when an upgrade offer exists', async () => {
    mockedGetStudentSubscription.mockResolvedValue(
      subscriptionApiResponse(
        makeSubscription({
          planCode: 'VIP',
          activePlans: [{ planCode: 'VIP', startsAt: daysFromNow(-10), endsAt: daysFromNow(20) }],
          upcomingPlans: [{ planCode: 'PRO', startsAt: daysFromNow(21), endsAt: daysFromNow(51) }],
          upgradeOffer: makeOffer(),
        }),
      ),
    )

    const view = renderPlansPage()

    expect(await screen.findByRole('button', { name: 'Kích hoạt PRO ngay' })).toBeInTheDocument()
    expect(screen.getByText(/gói VIP hiện tại kết thúc ngày 15\/01\/2027/i)).toBeInTheDocument()

    view.unmount()
    mockedGetStudentSubscription.mockResolvedValue(
      subscriptionApiResponse(
        makeSubscription({
          planCode: 'VIP',
          activePlans: [{ planCode: 'VIP', startsAt: daysFromNow(-10), endsAt: daysFromNow(20) }],
          upcomingPlans: [{ planCode: 'PRO', startsAt: daysFromNow(21), endsAt: daysFromNow(51) }],
        }),
      ),
    )

    renderPlansPage()
    await screen.findByText(/200\.000/)

    expect(screen.queryByRole('button', { name: 'Kích hoạt PRO ngay' })).not.toBeInTheDocument()
  })

  it('redirects pending SEPAY plan checkout orders to the payment page', async () => {
    mockedCheckoutPlan.mockResolvedValue(checkoutApiResponse(makeOrder()))

    renderPlansPage()
    await waitForCatalog()

    fireEvent.click(screen.getByRole('button', { name: 'Chọn gói PRO' }))

    await waitFor(() => expect(mockedCheckoutPlan).toHaveBeenCalledWith('PRO', {}))
    expect(await screen.findByText('Payment order route')).toBeInTheDocument()
  })

  it('shows activated state when plan checkout is already paid', async () => {
    mockedCheckoutPlan.mockResolvedValue(checkoutApiResponse(makeOrder({ status: 'PAID', paidAt: new Date().toISOString(), paymentInstructions: null })))

    renderPlansPage()
    await waitForCatalog()

    fireEvent.click(screen.getByRole('button', { name: 'Chọn gói PRO' }))

    await waitFor(() => expect(mockedCheckoutPlan).toHaveBeenCalledWith('PRO', {}))
    expect(await screen.findByText('Gói học đã được kích hoạt.')).toBeInTheDocument()
  })

  it('shows the current active subscription and disables the active plan', async () => {
    mockedGetStudentSubscription.mockResolvedValue(
      subscriptionApiResponse(
        makeSubscription({
          planCode: 'PRO',
          aiDailyLimit: 100,
          aiUsedToday: 12,
          startsAt: new Date().toISOString(),
          endsAt: daysFromNow(30),
          activePlans: [{ planCode: 'PRO', startsAt: new Date().toISOString(), endsAt: daysFromNow(30) }],
        }),
      ),
    )

    renderPlansPage()

    expect(await screen.findByText(/gói hiện tại/i)).toBeInTheDocument()
    expect(screen.getAllByText('PRO').length).toBeGreaterThan(0)
    const activeButton = screen.getByRole('button', { name: /Đang dùng/i })
    expect(activeButton).toBeDisabled()
    expect(activeButton).toHaveTextContent('PRO')
  })

  it('sends coupon code when checking out a plan', async () => {
    mockedCheckoutPlan.mockResolvedValue(checkoutApiResponse(makeOrder()))

    renderPlansPage()
    await waitForCatalog()

    fireEvent.change(screen.getByLabelText(/mã giảm giá cho vip/i), { target: { value: ' vip10 ' } })
    fireEvent.click(screen.getByRole('button', { name: /chọn gói vip/i }))

    await waitFor(() => expect(mockedCheckoutPlan).toHaveBeenCalledWith('VIP', { couponCode: 'vip10' }))
  })

  it('hides Pro+ when proPlusEligible is false', async () => {
    mockedGetStudentSubscription.mockResolvedValue(subscriptionApiResponse(makeSubscription({ proPlusEligible: false })))

    renderPlansPage()

    expect(await screen.findByRole('button', { name: 'Chọn gói VIP' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chọn gói PRO' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Chọn gói Pro+' })).not.toBeInTheDocument()
    expect(screen.queryByText('Pro+')).not.toBeInTheDocument()
  })

  it('shows Pro+ when proPlusEligible is true', async () => {
    mockedGetStudentSubscription.mockResolvedValue(subscriptionApiResponse(makeSubscription({ proPlusEligible: true })))

    renderPlansPage()

    expect(await screen.findByRole('button', { name: 'Chọn gói Pro+' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chọn gói VIP' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chọn gói PRO' })).toBeInTheDocument()
  })

  it('still shows VIP and PRO while the summary is loading or failed', async () => {
    mockedGetStudentSubscription.mockReturnValue(new Promise(() => {}))

    const loadingView = renderPlansPage()

    expect(screen.getByRole('button', { name: 'Chọn gói VIP' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chọn gói PRO' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Chọn gói Pro+' })).not.toBeInTheDocument()

    loadingView.unmount()

    mockedGetStudentSubscription.mockRejectedValue(new Error('summary failed'))

    renderPlansPage()

    expect(await screen.findByText(/Không thể tải gói đang hoạt động\./)).toBeInTheDocument()
    expect(screen.getByText(/trạng thái gói học chưa xác định nên bạn chưa thể tạo đơn/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chọn gói VIP' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chọn gói VIP' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Chọn gói PRO' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Chọn gói Pro+' })).not.toBeInTheDocument()
  })
})
