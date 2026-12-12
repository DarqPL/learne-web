import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StudentPlanUpgradeOffer } from './StudentPlanUpgradeOffer'
import { upgradePlanNow } from '../../../lib/api/studentMonetizationApi'
import type { EarlyUpgradeOffer } from '../../../lib/api/types'

vi.mock('../../../lib/api/studentMonetizationApi', () => ({
  upgradePlanNow: vi.fn(),
}))

const mockedUpgradePlanNow = vi.mocked(upgradePlanNow)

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

function renderOffer(onUpgraded = vi.fn(), offer = makeOffer()) {
  return render(<StudentPlanUpgradeOffer offer={offer} onUpgraded={onUpgraded} />)
}

function apiError(message: string) {
  return Object.assign(new Error(message), {
    isAxiosError: true,
    response: { data: { message } },
  })
}

describe('StudentPlanUpgradeOffer', () => {
  beforeEach(() => {
    mockedUpgradePlanNow.mockReset()
  })

  it('opens a destructive warning dialog with the VIP end date, forfeiture, and no-refund text', async () => {
    renderOffer()

    fireEvent.click(screen.getByRole('button', { name: 'Kích hoạt PRO ngay' }))

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).getByText(/15\/01\/2027/)).toBeInTheDocument()
    expect(within(dialog).getByText(/phần VIP còn lại sẽ bị hủy và không được hoàn tiền/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/không thể hoàn tác/i)).toBeInTheDocument()
  })

  it('calls upgradePlanNow with the target subscription id and notifies on success', async () => {
    const onUpgraded = vi.fn()
    mockedUpgradePlanNow.mockResolvedValue({ data: {} } as Awaited<ReturnType<typeof upgradePlanNow>>)
    renderOffer(onUpgraded)

    fireEvent.click(screen.getByRole('button', { name: 'Kích hoạt PRO ngay' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận chuyển sang PRO' }))

    await waitFor(() => expect(mockedUpgradePlanNow).toHaveBeenCalledWith(321))
    await waitFor(() => expect(onUpgraded).toHaveBeenCalledTimes(1))
  })

  it('shows the API error and does not notify when the upgrade fails', async () => {
    const onUpgraded = vi.fn()
    mockedUpgradePlanNow.mockRejectedValue(apiError('Máy chủ từ chối kích hoạt sớm.'))
    renderOffer(onUpgraded)

    fireEvent.click(screen.getByRole('button', { name: 'Kích hoạt PRO ngay' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận chuyển sang PRO' }))

    expect(await screen.findByText('Máy chủ từ chối kích hoạt sớm.')).toBeInTheDocument()
    expect(onUpgraded).not.toHaveBeenCalled()
  })
})
