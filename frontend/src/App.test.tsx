import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

const plan = {
  first: 8, second: 5, total: 13, strategy: 'make_ten', swapped: false,
  start: 8, other: 5, moved: 2, remainder: 3,
  steps: ['Split 5 into 2 and 3.'], reason: null,
}

function mockActivityApi() {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => plan }))
}

afterEach(() => vi.unstubAllGlobals())

describe('App shell', () => {
  it('shows the Home page first with an accurate ten-frame preview', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Explore numbers with counters' })).toBeInTheDocument()
    expect(screen.getByRole('figure', {
      name: 'The ten-frame holds 8 counters and has 2 spaces left. Five more counters wait in the pile.',
    })).toBeInTheDocument()
  })

  it('keeps Home, Learn and Make ten as working navigation destinations', async () => {
    mockActivityApi()
    const user = userEvent.setup()
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(within(nav).getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    await user.click(within(nav).getByRole('button', { name: 'Learn' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Explore number sense' })).toBeInTheDocument()
    await user.click(within(nav).getByRole('button', { name: 'Make ten' }))
    expect(screen.getByText('Current page: Make ten')).toHaveAttribute('aria-live', 'polite')
  })

  it('starts the existing activity from the Home card with the keyboard', async () => {
    mockActivityApi()
    const user = userEvent.setup()
    render(<App />)
    screen.getByRole('button', { name: 'Start Make ten' }).focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Let\u2019s make ten.' })).toBeInTheDocument()
  })
})
