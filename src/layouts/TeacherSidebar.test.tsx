import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { TeacherSidebar } from './TeacherSidebar'

describe('TeacherSidebar', () => {
  it('renders Bài làm nav link between Nội dung and Học viên', () => {
    render(
      <MemoryRouter>
        <TeacherSidebar />
      </MemoryRouter>,
    )

    const attemptsLink = screen.getByRole('link', { name: /Bài làm/ })
    expect(attemptsLink).toHaveAttribute('href', '/teacher/attempts')
    expect(screen.getByText('Theo dõi học viên làm bài')).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Điều hướng giảng viên' })
    const linkTexts = within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent ?? '')
    const contentIndex = linkTexts.findIndex((text) => text.includes('Nội dung'))
    const attemptsIndex = linkTexts.findIndex((text) => text.includes('Bài làm'))
    const studentsIndex = linkTexts.findIndex((text) => text.includes('Học viên'))

    expect(contentIndex).toBeGreaterThanOrEqual(0)
    expect(attemptsIndex).toBeGreaterThanOrEqual(0)
    expect(studentsIndex).toBeGreaterThanOrEqual(0)
    expect(contentIndex).toBeLessThan(attemptsIndex)
    expect(attemptsIndex).toBeLessThan(studentsIndex)
  })
})
