import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

/**
 * Wraps a route that requires authentication (or a specific role).
 *
 * Usage:
 *   <Route path="/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
 *   <Route path="/admin"  element={<ProtectedRoute role="Admin"><AdminDashboard /></ProtectedRoute>} />
 */
export default function ProtectedRoute({ children, role }) {
  const { isLoggedIn, user } = useAuth()
  const location = useLocation()

  if (!isLoggedIn) {
    return <Navigate to="/signup" state={{ from: location }} replace />
  }

  if (role && user?.role !== role) {
    return <div className="container empty"><h2>Access denied.</h2></div>
  }

  return children
}
