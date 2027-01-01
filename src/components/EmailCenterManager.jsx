import { useEffect, useState } from 'react'
import { getEmailLogs, getEmailTemplates, sendTestEmail, retryEmailLog } from '../api/index.js'
import Button from './Button.jsx'
import { formatDateTime } from '../utils/format.js'

export default function EmailCenterManager({ onOpenSettings, showSuccess, showError }) {
  const [tab, setTab] = useState('logs') // 'logs' | 'templates'
  const [statusFilter, setStatusFilter] = useState('all')
  const [logs, setLogs] = useState([])
  const [templates, setTemplates] = useState([])
  const [selectedTpl, setSelectedTpl] = useState(null)
  const [testEmail, setTestEmail] = useState('')
  const [sendingTest, setSendingTest] = useState(false)
  const [loading, setLoading] = useState(true)

  const loadLogs = async (st = statusFilter) => {
    setLoading(true)
    try {
      const list = await getEmailLogs(st)
      setLogs(Array.isArray(list) ? list : [])
    } catch (e) {
      showError?.(e.message || 'Failed to load email logs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadLogs(statusFilter) }, [statusFilter])

  useEffect(() => {
    getEmailTemplates()
      .then((list) => {
        const arr = Array.isArray(list) ? list : []
        setTemplates(arr)
        if (arr.length > 0) setSelectedTpl(arr[0])
      })
      .catch(() => {})
  }, [])

  const handleSendTest = async (e) => {
    e.preventDefault()
    if (!testEmail.trim()) return
    setSendingTest(true)
    try {
      const res = await sendTestEmail(testEmail.trim())
      showSuccess?.(res?.message || 'Test email sent')
      setTestEmail('')
      loadLogs(statusFilter)
    } catch (err) {
      showError?.(err.message || 'Test email failed')
    } finally {
      setSendingTest(false)
    }
  }

  const handleRetry = async (log) => {
    try {
      const res = await retryEmailLog(log.id)
      showSuccess?.(res?.message || 'Email retried')
      loadLogs(statusFilter)
    } catch (err) {
      showError?.(err.message || 'Retry failed')
      loadLogs(statusFilter)
    }
  }

  const sentCount = logs.filter((l) => l.status === 'Sent').length
  const failedCount = logs.filter((l) => l.status === 'Failed').length

  return (
    <div className="wp-cms-wrap">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Email Automation &amp; Delivery Logs</h1>
          <p className="admin-subtitle">Preview transactional templates, send test emails, inspect delivery logs, and retry failed deliveries.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant={tab === 'logs' ? 'primary' : 'outline'} size="sm" onClick={() => setTab('logs')}>Delivery Logs ({logs.length})</Button>
          <Button variant={tab === 'templates' ? 'primary' : 'outline'} size="sm" onClick={() => setTab('templates')}>Template Previews ({templates.length})</Button>
          <Button variant="outline" size="sm" onClick={onOpenSettings}>⚙️ SMTP / Resend Config</Button>
        </div>
      </div>

      {/* Test Email Bar */}
      <form onSubmit={handleSendTest} className="admin-card" style={{ padding: 16, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <b style={{ fontSize: '0.9rem' }}>Send Test Email:</b>
        <input type="email" className="admin-input" style={{ flex: 1, minWidth: 220 }} placeholder="recipient@example.com" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} required />
        <Button type="submit" variant="primary" size="sm" loading={sendingTest}>Send Test</Button>
      </form>

      {tab === 'logs' ? (
        <>
          <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#64748b' }}>Total Logged</small><div style={{ fontSize: '1.45rem', fontWeight: 700 }}>{logs.length}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#059669' }}>Delivered</small><div style={{ fontSize: '1.45rem', fontWeight: 700, color: '#059669' }}>{sentCount}</div></div>
            <div className="admin-card" style={{ padding: 16 }}><small style={{ color: '#dc2626' }}>Failed</small><div style={{ fontSize: '1.45rem', fontWeight: 700, color: '#dc2626' }}>{failedCount}</div></div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h3 style={{ margin: 0 }}>Email Delivery History</h3>
              <select className="admin-input" style={{ maxWidth: 160 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                <option value="Sent">Sent</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>Date</th><th>Recipient</th><th>Subject</th><th>Provider</th><th>Attempts</th><th>Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} className="admin-empty">Loading email logs…</td></tr>
                  ) : logs.length === 0 ? (
                    <tr><td colSpan={7} className="admin-empty">No email logs recorded yet.</td></tr>
                  ) : logs.map((l) => (
                    <tr key={l.id}>
                      <td style={{ fontSize: '0.8rem', color: '#64748b', whiteSpace: 'nowrap' }}>{formatDateTime(l.lastAttemptAt || l.createdAt)}</td>
                      <td><b>{l.recipient}</b></td>
                      <td>
                        <div>{l.subject}</div>
                        {l.errorMessage && <div style={{ fontSize: '0.76rem', color: '#dc2626' }}>{l.errorMessage}</div>}
                      </td>
                      <td>{l.provider || '—'}</td>
                      <td>{l.attemptCount}</td>
                      <td><span className={`status-badge ${l.status === 'Sent' ? 'delivered' : 'cancelled'}`}>{l.status}</span></td>
                      <td>
                        {l.status === 'Failed' && (
                          <Button size="sm" variant="outline" onClick={() => handleRetry(l)}>Retry</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="wp-menu-grid">
          <div className="wp-menu-sources">
            {templates.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`wp-menu-tab${selectedTpl?.key === t.key ? ' active' : ''}`}
                style={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => setSelectedTpl(t)}
              >
                <span>✉️</span>
                <span>{t.name}</span>
              </button>
            ))}
          </div>
          <div className="admin-card wp-menu-editor">
            {selectedTpl ? (
              <>
                <h3 style={{ margin: '0 0 6px' }}>{selectedTpl.name}</h3>
                <p style={{ margin: '0 0 12px', fontSize: '0.86rem', color: '#64748b' }}>Subject: <b>{selectedTpl.subject}</b></p>
                <iframe
                  title={selectedTpl.name}
                  srcDoc={selectedTpl.html}
                  style={{ width: '100%', height: 480, border: '1px solid #e2e8f0', borderRadius: 10, background: '#f8fafc' }}
                />
              </>
            ) : <p>No templates available.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
