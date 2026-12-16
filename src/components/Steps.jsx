// steps: string[], current: number of completed steps
export default function Steps({ steps, current = 0 }) {
  return (
    <ol className="steps">
      {steps.map((s, i) => <li key={s} className={i < current ? 'done' : ''}>{s}</li>)}
    </ol>
  )
}
