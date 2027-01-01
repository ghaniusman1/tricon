import { useEffect, lazy, Suspense } from 'react'
import { Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext.jsx'
import { useSettings } from './context/SettingsContext.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { SettingsProvider } from './context/SettingsContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'
import { WishlistProvider } from './context/WishlistContext.jsx'
import { ToastContainer } from './components/Toast.jsx'
import PublicLayout from './components/PublicLayout.jsx'
import Home from './pages/Home.jsx'
import Products from './pages/Products.jsx'
import ProductDetail from './pages/ProductDetail.jsx'
import Cart from './pages/Cart.jsx'
import Signup from './pages/Signup.jsx'
const Categories = lazy(() => import('./pages/Categories.jsx'))
const BrandPage = lazy(() => import('./pages/BrandPage.jsx'))
const Checkout = lazy(() => import('./pages/Checkout.jsx'))
const OrderSuccess = lazy(() => import('./pages/OrderSuccess.jsx'))
const CheckoutCancel = lazy(() => import('./pages/CheckoutCancel.jsx'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'))
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'))
const Wishlist = lazy(() => import('./pages/Wishlist.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const ProfileOrder = lazy(() => import('./pages/Profile.jsx').then((m) => ({ default: m.ProfileOrder })))
const Admin = lazy(() => import('./pages/Admin.jsx'))
const CmsPageView = lazy(() => import('./pages/CmsPageView.jsx'))
const Help = lazy(() => import('./pages/info/ServicePages.jsx').then((m) => ({ default: m.Help })))
const TrackOrder = lazy(() => import('./pages/info/ServicePages.jsx').then((m) => ({ default: m.TrackOrder })))
const OrderInfo = lazy(() => import('./pages/OrderInfo.jsx'))
const Returns = lazy(() => import('./pages/info/ServicePages.jsx').then((m) => ({ default: m.Returns })))
const Dispute = lazy(() => import('./pages/info/ServicePages.jsx').then((m) => ({ default: m.Dispute })))
const Contact = lazy(() => import('./pages/info/ServicePages.jsx').then((m) => ({ default: m.Contact })))
const About = lazy(() => import('./pages/info/AboutPages.jsx').then((m) => ({ default: m.About })))
const Careers = lazy(() => import('./pages/info/AboutPages.jsx').then((m) => ({ default: m.Careers })))
const Sell = lazy(() => import('./pages/info/AboutPages.jsx').then((m) => ({ default: m.Sell })))
const Privacy = lazy(() => import('./pages/info/AboutPages.jsx').then((m) => ({ default: m.Privacy })))
const Terms = lazy(() => import('./pages/info/AboutPages.jsx').then((m) => ({ default: m.Terms })))

function ScrollManager() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function ProtectedRoute({ children, requireAdmin = false }) {
  const { user, loading, isAuthenticated, isAdmin } = useAuth()
  if (loading) return null
  if (!isAuthenticated) return <Navigate to="/signup" replace />
  if (requireAdmin && !isAdmin) return <Navigate to="/" replace />
  return children
}

function CheckoutRoute({ children }) {
  const { loading, isAuthenticated } = useAuth()
  const { settings, loading: settingsLoading } = useSettings()
  if (loading || settingsLoading) return null
  const allowGuest = settings?.['checkout.allow_guest'] !== 'false'
  if (!allowGuest && !isAuthenticated) return <Navigate to="/signup" replace />
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <ToastProvider>
          <WishlistProvider>
          <>
            <ScrollManager />
            <Suspense fallback={<div className="container"><div className="spinner-box"><div className="spinner" /> Loading…</div></div>}>
            <Routes>
              {/* Public routes wrapped in PublicLayout */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/products" element={<Products />} />
                <Route path="/categories" element={<Categories />} />
                <Route path="/brand/:slug" element={<BrandPage />} />
                <Route path="/product/:id" element={<ProductDetail />} />
                <Route path="/p/:slug" element={<ProductDetail />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/help" element={<Help />} />
                <Route path="/track-order" element={<TrackOrder />} />
                <Route path="/order-info" element={<OrderInfo />} />
                <Route path="/returns" element={<Returns />} />
                <Route path="/dispute" element={<Dispute />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/about" element={<About />} />
                <Route path="/careers" element={<Careers />} />
                <Route path="/sell" element={<Sell />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/page/contact" element={<Navigate to="/contact" replace />} />
                <Route path="/page/about" element={<Navigate to="/about" replace />} />
                <Route path="/page/:slug" element={<CmsPageView />} />
                <Route path="*" element={<div className="container empty"><h2>Page not found</h2><p style={{ color: '#6b7280', marginBottom: 16 }}>The page you requested does not exist.</p><a href="/" className="btn-red">Back to Home</a></div>} />
              </Route>

              {/* Checkout routes (guest allowed unless checkout.allow_guest === 'false') */}
              <Route element={<CheckoutRoute><PublicLayout /></CheckoutRoute>}>
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/checkout/success" element={<OrderSuccess />} />
                <Route path="/checkout/cancel" element={<CheckoutCancel />} />
              </Route>

              {/* Protected public routes (need auth, still public layout) */}
              <Route element={<ProtectedRoute><PublicLayout /></ProtectedRoute>}>
                <Route path="/profile" element={<Profile />} />
                <Route path="/profile/order/:id" element={<ProfileOrder />} />
                <Route path="/wishlist" element={<Wishlist />} />
              </Route>

              {/* Admin routes */}
              <Route path="/admin" element={<ProtectedRoute requireAdmin><Admin /></ProtectedRoute>} />
            </Routes>
            </Suspense>
            <ToastContainer />
          </>
        </WishlistProvider>
          </ToastProvider>
      </SettingsProvider>
    </AuthProvider>
  )
}