import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

// Toolchain smoke tests for the existing shell. They prove that Vitest, jsdom,
// React Testing Library, user-event and jest-dom work together. They do not
// test any learning behaviour.
describe('App shell', () => {
  it('shows the Home page first', () => {
    render(<App />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Make sense of numbers.' }),
    ).toBeInTheDocument()
  })

  it('marks the current page in the main navigation', () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(within(nav).getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('button', { name: 'Learn' })).not.toHaveAttribute('aria-current')
  })

  it('opens Learn from the keyboard', async () => {
    const user = userEvent.setup()
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    within(nav).getByRole('button', { name: 'Learn' }).focus()
    await user.keyboard('{Enter}')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Explore number sense.' }),
    ).toBeInTheDocument()
  })

  it('labels the ten-frame and politely announces page changes', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(
      screen.getByRole('figure', {
        name: 'Ten-frame with eight filled cells and two empty cells. Eight plus two equals ten.',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Current page: Home')).toHaveAttribute('aria-live', 'polite')

    await user.click(screen.getByRole('button', { name: 'Learn' }))

    expect(screen.getByText('Current page: Learn')).toHaveAttribute('aria-live', 'polite')
  })
})
