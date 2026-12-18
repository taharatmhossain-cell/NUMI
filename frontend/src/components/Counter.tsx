export type CounterKind = 'a' | 'b'

export function Counter({ kind, moved = false }: { kind: CounterKind; moved?: boolean }) {
  return <span className={`counter counter-${kind}${moved ? ' counter-moved' : ''}`} aria-hidden="true">
    <span className="counter-core" />
  </span>
}

export function Tray({ fromA, fromB = 0, label }: { fromA: number; fromB?: number; label?: string }) {
  const wells = Array.from({ length: 10 }, (_, index) => {
    const kind: CounterKind | null = index < fromA ? 'a' : index < fromA + fromB ? 'b' : null
    return <span className="well" key={index} aria-hidden="true">
      {kind && <Counter kind={kind} moved={kind === 'b'} />}
    </span>
  })
  return label
    ? <div className="tray" role="group" aria-label={label}>{wells}</div>
    : <div className="tray" aria-hidden="true">{wells}</div>
}

export function CounterRow({ kind, count }: { kind: CounterKind; count: number }) {
  return <div className="counter-row" aria-hidden="true">
    {Array.from({ length: count }, (_, index) => <Counter kind={kind} key={index} />)}
  </div>
}
