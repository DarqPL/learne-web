import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AI_QUOTA_EXCEEDED_EVENT } from '../../lib/api/client'
import { AiQuotaDialog } from './AiQuotaDialog'

describe('AiQuotaDialog', () => {
  it('opens on the quota event and closes when acknowledged', async () => {
    render(<AiQuotaDialog />)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    window.dispatchEvent(new CustomEvent(AI_QUOTA_EXCEEDED_EVENT))

    expect(await screen.findByText('Bạn đã hết lượt sử dụng AI hôm nay')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Đã hiểu' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })
})
