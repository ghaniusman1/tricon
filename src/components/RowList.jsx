import { Link } from 'react-router-dom'

// rows: [{ title, sub, to, action }]
export default function RowList({ rows }) {
  return (
    <div className="jobs">
      {rows.map(({ title, sub, to, action }) => (
        <div key={title}>
          <div><b>{title}</b><small>{sub}</small></div>
          <Link to={to} className="btn-line">{action}</Link>
        </div>
      ))}
    </div>
  )
}
