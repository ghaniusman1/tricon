// stats: [[value, label], ...]
export default function StatGrid({ stats }) {
  return (
    <div className="info-stats">
      {stats.map(([v, l]) => <div key={l}><b>{v}</b><small>{l}</small></div>)}
    </div>
  )
}
