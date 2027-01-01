export function paginate(items = [], page = 1, pageSize = 10) {
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * pageSize
  return {
    rows: items.slice(start, start + pageSize),
    page: safePage,
    totalPages,
    total,
    start: total === 0 ? 0 : start + 1,
    end: Math.min(total, start + pageSize),
  }
}

export default function GridPagination({ total = 0, page = 1, pageSize = 10, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize) return null

  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * pageSize + 1
  const end = Math.min(total, safePage * pageSize)

  const pages = []
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - safePage) <= 1) {
      pages.push(i)
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...')
    }
  }

  return (
    <div
      className="admin-grid-pagination"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
        padding: '12px 20px',
        borderTop: '1px solid #f0eff4',
        fontSize: '0.82rem',
      }}
    >
      <span style={{ color: '#6d6b77' }}>
        Showing <b>{start}</b>–<b>{end}</b> of <b>{total}</b>
      </span>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        <button
          type="button"
          className="admin-btn-sm"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          ‹ Prev
        </button>
        {pages.map((p, idx) =>
          p === '...' ? (
            <span key={`e-${idx}`} style={{ padding: '0 6px', color: '#94a3b8' }}>…</span>
          ) : (
            <button
              key={p}
              type="button"
              className="admin-btn-sm"
              style={p === safePage ? { background: '#7367f0', color: '#fff', borderColor: '#7367f0' } : undefined}
              onClick={() => onPageChange(p)}
            >
              {p}
            </button>
          )
        )}
        <button
          type="button"
          className="admin-btn-sm"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next ›
        </button>
      </div>
    </div>
  )
}
