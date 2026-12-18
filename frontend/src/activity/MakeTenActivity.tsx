import { useEffect, useRef, useState } from 'react'
import {
  fetchDecomposition,
  fetchTutorExplanation,
  fetchTutorHint,
  validateAnswer,
  validateGroups,
} from '../api/math'
import type { DecompositionResponse } from '../api/math'
import { createActivityState, transitionActivity } from './stateMachine'
import type { ActivityState } from './stateMachine'
import { Counter, Tray } from '../components/Counter'
import '../styles/activity.css'

type PlanStatus = 'loading' | 'error' | 'ready'
type CheckStatus = 'idle' | 'checking' | 'error' | 'incorrect' | 'not_applicable' | 'correct'
type TutorStatus = 'idle' | 'loading' | 'error'

interface DisplayedHint {
  level: number
  message: string
}

const failureMessage = 'The activity service is unavailable right now. Your counters are unchanged. Try again when you are ready.'

export default function MakeTenActivity({ onBack }: { onBack: () => void }) {
  const [problem, setProblem] = useState({ first: 8, second: 5 })
  const [plan, setPlan] = useState<DecompositionResponse | null>(null)
  const [activity, setActivity] = useState<ActivityState | null>(null)
  const [planStatus, setPlanStatus] = useState<PlanStatus>('loading')
  const [checkStatus, setCheckStatus] = useState<CheckStatus>('idle')
  const [revealedSteps, setRevealedSteps] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const [nextHintLevel, setNextHintLevel] = useState(1)
  const [hints, setHints] = useState<DisplayedHint[]>([])
  const [hintStatus, setHintStatus] = useState<TutorStatus>('idle')
  const [explanationStatus, setExplanationStatus] = useState<TutorStatus>('idle')
  const [tutorExplanation, setTutorExplanation] = useState<string | null>(null)
  const [answer, setAnswer] = useState('')
  const [answerStatus, setAnswerStatus] = useState<'idle' | 'checking' | 'error' | 'incorrect' | 'correct' | 'invalid'>('idle')
  const [transferRecord, setTransferRecord] = useState<'independent' | 'with-hints' | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const stepRef = useRef<HTMLParagraphElement>(null)
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => { isMountedRef.current = false }
  }, [])

  useEffect(() => {
    let active = true
    fetchDecomposition(problem.first, problem.second).then((result) => {
      if (!active) return
      setPlan(result)
      setActivity(createActivityState(result))
      setPlanStatus('ready')
      setAnnouncement('The activity is ready. Move one counter at a time.')
    }).catch(() => {
      if (!active) return
      setPlanStatus('error')
      setAnnouncement(failureMessage)
    })
    return () => { active = false }
  }, [problem])

  useEffect(() => {
    if (planStatus === 'ready') headingRef.current?.focus({ preventScroll: true })
  }, [planStatus])

  useEffect(() => {
    if (checkStatus === 'correct' && revealedSteps > 0) stepRef.current?.focus()
  }, [checkStatus, revealedSteps])

  function retryPlan() {
    setPlanStatus('loading')
    setAnnouncement('Retrying the activity plan.')
    fetchDecomposition(problem.first, problem.second).then((result) => {
      if (!isMountedRef.current) return
      setPlan(result)
      setActivity(createActivityState(result))
      setPlanStatus('ready')
      setCheckStatus('idle')
      setRevealedSteps(0)
      setNextHintLevel(1)
      setHints([])
      setHintStatus('idle')
      setExplanationStatus('idle')
      setTutorExplanation(null)
      setAnnouncement('The activity is ready. Move one counter at a time.')
    }).catch(() => {
      if (!isMountedRef.current) return
      setPlanStatus('error')
      setAnnouncement(failureMessage)
    })
  }

  function startTransfer() {
    setPlan(null)
    setActivity(null)
    setPlanStatus('loading')
    setCheckStatus('idle')
    setRevealedSteps(0)
    setNextHintLevel(1)
    setHints([])
    setHintStatus('idle')
    setExplanationStatus('idle')
    setTutorExplanation(null)
    setAnswer('')
    setAnswerStatus('idle')
    setTransferRecord(null)
    setProblem({ first: 9, second: 4 })
    setAnnouncement('Starting the 9 plus 4 transfer problem.')
  }

  function move(action: 'move-one-to-group-a' | 'undo' | 'reset') {
    if (!activity) return
    const result = transitionActivity(activity, { type: action })
    if (result.ok) {
      setActivity(result.state)
      setCheckStatus('idle')
      setAnnouncement(action === 'move-one-to-group-a'
        ? `Moved one counter. Group A has ${result.state.groupA}; group B has ${result.state.groupB}.`
        : action === 'undo' ? 'Undid the last move.' : 'Counters reset to their starting positions.')
    } else {
      const messages: Record<typeof result.reason, string> = {
        'source-empty': 'There are no counters left in group B to move.',
        'frame-full': 'The ten-frame is full.',
        'movement-not-permitted': 'This plan does not allow counter movement.',
        'movement-limit-reached': 'All permitted counters have moved.',
        'nothing-to-undo': 'There is no move to undo.',
      }
      setAnnouncement(messages[result.reason])
    }
  }

  async function checkAnswer() {
    if (!plan || !activity || checkStatus === 'checking') return
    setCheckStatus('checking')
    setAnnouncement('Checking your groups.')
    try {
      const result = await validateGroups({
        kind: 'groups',
        first: plan.first,
        second: plan.second,
        group_a: activity.groupA,
        group_b: activity.groupB,
      })
      if (result.outcome === 'correct') {
        setCheckStatus('correct')
        setRevealedSteps(Math.min(1, plan.steps.length))
        setAnnouncement(plan.steps.length ? `Correct. ${plan.steps[0]}` : 'Correct.')
      } else if (result.outcome === 'incorrect') {
        setCheckStatus('incorrect')
        setAnnouncement(result.code === 'counts_mismatch'
          ? 'The groups do not match the number of counters in the activity. Your counters are unchanged.'
          : 'Not quite yet. Keep exploring the counters and try again.')
      } else {
        setCheckStatus('not_applicable')
        setAnnouncement('This activity does not require a counter split.')
      }
    } catch {
      setCheckStatus('error')
      setAnnouncement(failureMessage)
    }
  }

  async function checkTransferAnswer() {
    if (!plan || !isTransfer || answerStatus === 'checking') return
    const value = Number(answer)
    if (answer.trim() === '' || !Number.isSafeInteger(value) || value < 0 || value > 40) {
      setAnswerStatus('invalid')
      setAnnouncement('Enter a whole number from 0 to 40.')
      return
    }
    setAnswerStatus('checking')
    setAnnouncement('Checking your answer.')
    try {
      const result = await validateAnswer({ kind: 'answer', first: plan.first, second: plan.second, value })
      if (result.outcome === 'correct') {
        const record = hints.length > 0 ? 'with-hints' : 'independent'
        setAnswerStatus('correct')
        setTransferRecord(record)
        setAnnouncement(`Your answer is correct. Transfer completed ${record === 'with-hints' ? 'with hints' : 'independently'}.`)
      } else {
        setAnswerStatus('incorrect')
        setAnnouncement('That answer is not correct yet. You can try another total.')
      }
    } catch {
      setAnswerStatus('error')
      setAnnouncement(`${failureMessage} Your answer has not been graded. Retry when ready.`)
    }
  }

  async function requestHint() {
    if (!plan || !activity || nextHintLevel > 3 || hintStatus === 'loading' || explanationStatus === 'loading') return
    const level = nextHintLevel as 1 | 2 | 3
    setHintStatus('loading')
    setAnnouncement(`Loading hint ${level}.`)
    try {
      const result = await fetchTutorHint({
        first: plan.first,
        second: plan.second,
        level,
        group_a: activity.groupA,
        group_b: activity.groupB,
      })
      if (!isMountedRef.current) return
      setHints((current) => [...current, { level, message: result.message }])
      setNextHintLevel(level + 1)
      setHintStatus('idle')
      setAnnouncement(`Hint ${level}. ${result.message}`)
    } catch {
      if (!isMountedRef.current) return
      setHintStatus('error')
      setAnnouncement(`Hint ${level} could not be loaded. Your hint level has not advanced. You can retry.`)
    }
  }

  async function requestExplanation() {
    if (!plan || hintStatus === 'loading' || explanationStatus === 'loading') return
    setExplanationStatus('loading')
    setAnnouncement('Loading the explanation.')
    try {
      const result = await fetchTutorExplanation(plan.first, plan.second)
      if (!isMountedRef.current) return
      setTutorExplanation(result.message)
      setExplanationStatus('idle')
      setAnnouncement(`Explanation. ${result.message}`)
    } catch {
      if (!isMountedRef.current) return
      setExplanationStatus('error')
      setAnnouncement('The explanation could not be loaded. You can retry.')
    }
  }

  function revealNextStep() {
    if (!plan || revealedSteps >= plan.steps.length) return
    const next = revealedSteps + 1
    setRevealedSteps(next)
    setAnnouncement(plan.steps[next - 1])
  }

  const isNoSplit = plan !== null && plan.moved === null
  const isTransfer = problem.first === 9 && problem.second === 4
  const isChecking = checkStatus === 'checking'
  const isTutorBusy = hintStatus === 'loading' || explanationStatus === 'loading'

  // Display-only values derived from the activity state. Correctness is still decided by the backend.
  const movedCount = activity ? activity.frameCount - activity.initialFrameCount : 0
  const outsideFrame = activity ? activity.groupA - activity.frameCount : 0
  const aKind = plan?.swapped ? 'b' : 'a'
  const bKind = plan?.swapped ? 'a' : 'b'
  const hasSplit = plan !== null && plan.start !== null && plan.moved !== null && plan.remainder !== null
  const showFirstLine = hasSplit && revealedSteps >= Math.min(2, plan.steps.length)
  const showSecondLine = hasSplit && revealedSteps >= plan.steps.length
  const totalText = isTransfer && answerStatus !== 'correct' ? '?' : String(plan?.total ?? '')

  return <section className="activity" aria-labelledby="activity-title">
    <button className="secondary-button activity-back" type="button" onClick={onBack}>Back to learning path</button>
    <h1 id="activity-title" ref={headingRef} tabIndex={-1}>{isTransfer ? 'Try one on your own.' : 'Let’s make ten.'}</h1>
    <p className="activity-intro">{isTransfer ? 'Use the counters to explore 9 plus 4, then enter your total.' : 'Explore the counters, then check your groups when you are ready.'}</p>

    {planStatus === 'loading' && <p role="status" className="activity-message">Loading the activity plan…</p>}
    {planStatus === 'error' && <div className="activity-error" role="group" aria-label="Activity connection problem">
      <p>{failureMessage}</p><button className="primary-button" type="button" onClick={retryPlan}>Retry activity</button>
    </div>}

    {planStatus === 'ready' && plan && activity && <>
      <p className="equation" aria-label={`${plan.first} plus ${plan.second}, find the total`}>
        <span className={`tile tile-${aKind}`}>{plan.first}</span>{' '}<span className="op">+</span>{' '}<span className={`tile tile-${bKind}`}>{plan.second}</span>{' '}<span className="op">=</span>{' '}<span className="tile tile-unknown">?</span>
      </p>
      {isNoSplit ? <section className="panel" aria-labelledby="explanation-title">
        <h2 id="explanation-title">Here is what the plan shows</h2>
        {plan.reason && <p>{plan.reason}</p>}
        <ol className="step-list" role="list">{plan.steps.map((step, index) => <li key={`${index}-${step}`}><span className="step-no" aria-hidden="true">{index + 1}</span><p>{step}</p></li>)}</ol>
      </section> : <>
        <div className="table">
          <div className="counter-group" role="group" aria-label={`Group A, ${activity.groupA} counters`}>
            <h2 className="group-title"><Counter kind="a" /><span>Group A</span><span className="group-count">{activity.groupA}<span className="sr-only"> counters</span></span></h2>
            <Tray fromA={activity.initialFrameCount} fromB={movedCount} label={`Ten-frame, ${activity.frameCount} of 10 spaces filled`} />
            {outsideFrame > 0 && <div className="outside"><div className="counter-row" aria-hidden="true">{Array.from({ length: outsideFrame }, (_, index) => <Counter kind="a" key={index} />)}</div><p>{outsideFrame} more outside the frame</p></div>}
            <p className="tray-note">{movedCount > 0
              ? <>{activity.initialFrameCount} + {movedCount}{activity.frameCount === 10 ? ' = 10' : ''}</>
              : <>{activity.frameCount} of 10 spaces filled</>}</p>
          </div>

          <div className="counter-group" role="group" aria-label={`Group B, ${activity.groupB} counters`}>
            <h2 className="group-title"><Counter kind="b" /><span>Group B</span><span className="group-count">{activity.groupB}<span className="sr-only"> counters</span></span></h2>
            <button className="pile" type="button" aria-label="Move one counter to Group A" onClick={() => move('move-one-to-group-a')} disabled={isChecking || isTutorBusy}>
              <span className="pile-counters" aria-hidden="true">{Array.from({ length: activity.groupB }, (_, index) => <Counter kind="b" key={index} />)}</span>
              <span className="pile-action" aria-hidden="true">
                <svg className="pile-arrow" viewBox="0 0 24 24" width="28" height="28" focusable="false"><path d="M20 12H5m6-7-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Move one counter to Group A
              </span>
            </button>
          </div>
        </div>

        <div className="actions" role="group" aria-label="Counter controls">
          <button className="secondary-button" type="button" onClick={() => move('undo')} disabled={isChecking || isTutorBusy}>Undo</button>
          <button className="secondary-button" type="button" onClick={() => move('reset')} disabled={isChecking || isTutorBusy}>Reset</button>
          <button className="primary-button" type="button" onClick={checkAnswer} disabled={isChecking || isTutorBusy}>{isChecking ? 'Checking…' : checkStatus === 'error' ? 'Retry check' : 'Check groups'}</button>
        </div>
        {checkStatus === 'incorrect' && <div className="note note-try"><span className="note-mark" aria-hidden="true">↻</span><p className="activity-feedback">Try moving one counter at a time, then check again.</p></div>}
        {checkStatus === 'not_applicable' && <div className="note note-try"><span className="note-mark" aria-hidden="true">i</span><p className="activity-feedback">This activity does not require a counter split.</p></div>}
        {checkStatus === 'error' && <div className="note note-try"><span className="note-mark" aria-hidden="true">!</span><p className="activity-feedback">{failureMessage}</p></div>}
        {checkStatus === 'correct' && <section className="panel panel-steps" aria-labelledby="steps-title">
          <h2 id="steps-title">Let’s look at the steps</h2>
          <p className="verdict"><span className="note-mark" aria-hidden="true">✓</span>You made ten.</p>
          <ol className="step-list" role="list">{plan.steps.slice(0, revealedSteps).map((step, index) => <li key={`${index}-${step}`}>
            <span className="step-no" aria-hidden="true">{index + 1}</span>
            <p ref={index === revealedSteps - 1 ? stepRef : undefined} tabIndex={index === revealedSteps - 1 ? -1 : undefined}>{step}</p>
          </li>)}</ol>
          {showFirstLine && <div className="relation">
            <p><span className="sr-only">{plan.start} plus {plan.moved} equals {activity.frameCount}.</span><span aria-hidden="true">{plan.start} + {plan.moved} = {activity.frameCount}</span></p>
            {showSecondLine && <p><span className="sr-only">{activity.frameCount} plus {plan.remainder} equals {totalText === '?' ? 'the total you will find' : totalText}.</span><span aria-hidden="true">{activity.frameCount} + {plan.remainder} = {totalText}</span></p>}
          </div>}
          {revealedSteps < plan.steps.length && <button className="secondary-button" type="button" onClick={revealNextStep}>Show next step</button>}
          {!isTransfer && revealedSteps >= plan.steps.length && <button className="primary-button" type="button" onClick={startTransfer}>Try the 9 + 4 transfer activity</button>}
        </section>}
      </>}
      <section className="tutor" aria-labelledby="tutor-title">
        <h2 id="tutor-title">Tutor support</h2>
        <div className="actions" role="group" aria-label="Tutor actions">
          {nextHintLevel <= 3 ? <button
            className="secondary-button"
            type="button"
            onClick={requestHint}
            disabled={isTutorBusy || isChecking}
          >
            {hintStatus === 'loading' ? `Loading hint ${nextHintLevel}…` : hintStatus === 'error' ? `Retry hint ${nextHintLevel}` : `Get hint ${nextHintLevel}`}
          </button> : <p className="activity-feedback">You have used all three hints.</p>}
          <button
            className="secondary-button"
            type="button"
            onClick={requestExplanation}
            disabled={isTutorBusy || isChecking}
          >
            {explanationStatus === 'loading' ? 'Loading explanation…' : explanationStatus === 'error' ? 'Retry explanation' : 'Get explanation'}
          </button>
        </div>
        {hintStatus === 'error' && <p className="activity-feedback">Hint {nextHintLevel} could not be loaded. The hint level has not advanced. Retry when ready.</p>}
        {explanationStatus === 'error' && <p className="activity-feedback">The explanation could not be loaded. Retry when ready.</p>}
        {hints.length > 0 && <ol className="hint-list" role="list" aria-label="Tutor hints">
          {hints.map((hint) => <li key={hint.level}><h3>Hint {hint.level}</h3><p>{hint.message}</p></li>)}
        </ol>}
        {tutorExplanation !== null && <section className="panel" aria-labelledby="tutor-explanation-title">
          <h3 id="tutor-explanation-title">Explanation</h3>
          <p>{tutorExplanation}</p>
        </section>}
      </section>
      {isTransfer && checkStatus === 'correct' && <section className="panel" aria-labelledby="transfer-answer-title">
        <h2 id="transfer-answer-title">What is the total?</h2>
        <form className="answer-form" onSubmit={(event) => { event.preventDefault(); void checkTransferAnswer() }}>
          <label htmlFor="transfer-answer">Your answer for 9 + 4</label>
          <input id="transfer-answer" type="number" min="0" max="40" step="1" inputMode="numeric" value={answer} onChange={(event) => { setAnswer(event.target.value); setAnswerStatus('idle') }} />
          <button className="primary-button" type="submit" disabled={answerStatus === 'checking'}>
            {answerStatus === 'checking' ? 'Checking answer…' : answerStatus === 'error' ? 'Retry answer check' : 'Check answer'}
          </button>
        </form>
        {answerStatus === 'invalid' && <p role="status">Enter a whole number from 0 to 40.</p>}
        {answerStatus === 'incorrect' && <p role="status">That answer is not correct yet. You can try another total.</p>}
        {answerStatus === 'error' && <p role="status">{failureMessage} Your answer has not been graded.</p>}
        {transferRecord && <p role="status">Transfer completed {transferRecord === 'with-hints' ? 'with hints' : 'independently'}.</p>}
      </section>}
    </>}
    <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
  </section>
}
