import { useState } from 'react'
import MakeTenActivity from './activity/MakeTenActivity'

type Page = 'Home' | 'Learn' | 'Activity' | 'Progress' | 'Settings'
const items: { name: Page; icon: string }[] = [
  { name: 'Home', icon: '⌂' }, { name: 'Learn', icon: '◫' },
  { name: 'Progress', icon: '↗' }, { name: 'Settings', icon: '⚙' },
]

export default function App() {
  const [page, setPage] = useState<Page>('Home')
  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#" onClick={() => setPage('Home')}><span className="brand-mark">n</span><span>numi<span className="brand-period">.</span></span></a>
      <div className="sidebar-label">LEARNING SPACE</div>
      <nav className="nav-list" aria-label="Main navigation">
        {items.map(item => <button key={item.name} className={`nav-item ${page === item.name ? 'active' : ''}`} onClick={() => setPage(item.name)} aria-current={page === item.name ? 'page' : undefined}><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.name}</button>)}
      </nav>
      <div className="sidebar-note"><div className="note-spark">✳</div><p className="note-title">Your pace. Your progress.</p><p className="note-copy">Explore numbers in a way that makes sense to you.</p></div>
      <div className="sidebar-footer">NUMI · LEARNING, REIMAGINED</div>
    </aside>
    <main className="main-area">
      <p className="sr-only" aria-live="polite" aria-atomic="true">Current page: {page}</p>
      <header className="topbar"><div className="breadcrumb">NUMI <span>/</span> {page === 'Activity' ? 'Learn / Make ten' : page}</div><div className="profile-chip"><span className="profile-avatar">L</span><span>Learner</span></div></header>
      <div className="page-content">
        {page === 'Home' && <Home onLearn={() => setPage('Learn')} />}
        {page === 'Learn' && <Learn onStart={() => setPage('Activity')} />}
        {page === 'Activity' && <MakeTenActivity onBack={() => setPage('Learn')} />}
        {page === 'Progress' && <Placeholder title="Your progress" description="A clear picture of the skills you are exploring and the ones you are beginning to use independently." />}
        {page === 'Settings' && <Placeholder title="Learning preferences" description="Pace, visual preferences, and accessibility options will live here." />}
      </div>
    </main>
  </div>
}

function Home({ onLearn }: { onLearn: () => void }) {
  return <>
    <section className="welcome-row"><div><div className="eyebrow">YOUR LEARNING SPACE</div><h1>Make sense of numbers.</h1><p className="lead">A little exploration can make a big idea click.</p></div><div className="welcome-art" aria-hidden="true"><span className="art-dot dot-one"/><span className="art-dot dot-two"/><span className="art-dot dot-three"/><span className="art-ring"/><span className="art-plus">+</span></div></section>
    <section className="section-block"><div className="section-heading"><div><div className="eyebrow">PICK UP WHERE YOU LEFT OFF</div><h2>Ready to explore?</h2></div><span className="soft-tag">A fresh start</span></div>
      <article className="feature-card"><div className="feature-copy"><span className="feature-kicker">NUMBER SENSE · FOUNDATIONS</span><h3>Numbers can be broken apart.</h3><p>Explore how one number can be made from smaller parts, and how that can make adding easier.</p><button className="primary-button" onClick={onLearn}>Explore number sense <span aria-hidden="true">→</span></button></div>
        <figure className="number-art" aria-labelledby="ten-frame-caption"><div className="ten-grid" aria-hidden="true">{Array.from({length:10},(_,i)=><span className={i<8?'filled':''} key={i}/>)}</div><figcaption id="ten-frame-caption" className="sr-only">Ten-frame with eight filled cells and two empty cells. Eight plus two equals ten.</figcaption><div className="art-equation" aria-hidden="true"><span>8</span><b>+</b><span>2</span><b>=</b><strong>10</strong></div></figure>
      </article>
    </section>
    <section className="bottom-grid"><article className="small-panel"><div className="panel-icon lavender">✳</div><div className="eyebrow">A GENTLE REMINDER</div><h3>Understanding takes practice.</h3><p>There is no timer here. Take the time you need to explore each idea.</p></article><article className="small-panel"><div className="panel-icon mint">↗</div><div className="eyebrow">YOUR JOURNEY</div><h3>Every step counts.</h3><p>Your learning history will appear here as you complete activities.</p><div className="empty-progress"/><span className="muted-small">No activities completed yet</span></article></section>
  </>
}
function Learn({ onStart }: { onStart: () => void }) {
  return <section className="section-block"><div className="eyebrow">LEARNING PATH</div><h1>Explore number sense.</h1><p className="lead">Start with the building blocks of numerical understanding.</p><div className="module-list"><article className="module-card"><div className="module-number">01</div><div className="module-copy"><span className="feature-kicker">FOUNDATIONS</span><h2>Breaking numbers apart</h2><p>Discover how a number can be made from smaller parts.</p></div><span className="module-status">Coming next</span></article><article className="module-card"><div className="module-number">02</div><div className="module-copy"><span className="feature-kicker">NUMBER RELATIONSHIPS</span><h2>Making ten</h2><p>Explore pairs of numbers that combine to make ten.</p><button type="button" className="primary-button" onClick={onStart}>Start make-ten activity</button></div><span className="module-status">Ready to explore</span></article></div></section>
}
function Placeholder({ title, description }: { title: string; description: string }) {
  return <section className="placeholder-page"><div className="panel-icon lavender">✳</div><div className="eyebrow">IN THE WORKS</div><h1>{title}</h1><p className="lead">{description}</p><span className="soft-tag">NUMI is growing, one thoughtful feature at a time.</span></section>
}
