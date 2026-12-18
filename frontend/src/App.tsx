import { Counter, Tray, CounterRow } from './components/Counter'
import MakeTenActivity from './activity/MakeTenActivity'
import { useState } from 'react'

type Page = 'home' | 'learn' | 'activity'
const pages: { id: Page; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'learn', label: 'Learn' },
  { id: 'activity', label: 'Make ten' },
]

export default function App() {
  const [page, setPage] = useState<Page>('home')
  const label = pages.find((item) => item.id === page)?.label ?? 'Home'
  const navigate = (destination: Page) => {
    window.scrollTo(0, 0)
    setPage(destination)
  }

  return <div className="shell">
    <header className="topbar">
      <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); navigate('home') }} aria-label="NUMI home">
        <span className="brand-mark" aria-hidden="true"><Counter kind="a" /><Counter kind="b" /></span>
        <span>numi</span>
      </a>
      <nav className="nav" aria-label="Main navigation">
        {pages.map((item) => <button
          key={item.id}
          type="button"
          className="nav-item"
          aria-current={page === item.id ? 'page' : undefined}
          onClick={() => navigate(item.id)}
        >
          <span className="nav-mark" aria-hidden="true">
            {item.id === 'activity'
              ? <span className="mini-frame">{Array.from({ length: 10 }, (_, index) => <i key={index} className={index < 8 ? '' : 'open'} />)}</span>
              : <Counter kind={item.id === 'home' ? 'a' : 'b'} />}
          </span>
          {item.label}
        </button>)}
      </nav>
    </header>
    <main>
      <p className="sr-only" aria-live="polite" aria-atomic="true">Current page: {label}</p>
      {page === 'home' && <Home onStart={() => navigate('activity')} />}
      {page === 'learn' && <Learn onStart={() => navigate('activity')} />}
      {page === 'activity' && <MakeTenActivity onBack={() => navigate('learn')} />}
    </main>
  </div>
}

function Home({ onStart }: { onStart: () => void }) {
  return <div className="home">
    <header className="home-intro">
      <h1>Explore numbers with counters</h1>
      <p>Pick up the counters and see how numbers fit together.</p>
    </header>

    <section className="stage" aria-labelledby="make-ten-title">
      <div className="stage-copy">
        <h2 id="make-ten-title">Make ten</h2>
        <p className="stage-lead">Use the ten-frame to make 8 + 5 easier.</p>
        <p>Move two of the five counters into the open spaces. Add the three left over to ten.</p>
        <button className="primary-button" type="button" onClick={onStart}>Start Make ten</button>
      </div>

      <figure className="stage-figure" aria-labelledby="stage-caption">
        <div className="stage-board" aria-hidden="true">
          <Tray fromA={8} />
          <div className="mat"><CounterRow kind="b" count={5} /></div>
        </div>
        <figcaption id="stage-caption">The ten-frame holds 8 counters and has 2 spaces left. Five more counters wait in the pile.</figcaption>
      </figure>
    </section>
  </div>
}

function Learn({ onStart }: { onStart: () => void }) {
  return <section className="learning" aria-labelledby="learning-title">
    <header className="home-intro">
      <h1 id="learning-title">Explore number sense</h1>
      <p>Build understanding one idea at a time.</p>
    </header>
    <div className="learning-list">
      <article className="learning-card">
        <span className="learning-number">01</span>
        <div><p className="learning-kicker">Foundations</p><h2>Breaking numbers apart</h2><p>Discover how one number can be made from smaller parts.</p></div>
        <span className="learning-status">Coming next</span>
      </article>
      <article className="learning-card learning-card-ready">
        <span className="learning-number">02</span>
        <div><p className="learning-kicker">Number relationships</p><h2>Make ten</h2><p>Explore how counters can fill a ten-frame and make addition easier.</p><button className="primary-button" type="button" onClick={onStart}>Start Make ten</button></div>
        <span className="learning-status">Ready to explore</span>
      </article>
    </div>
  </section>
}
