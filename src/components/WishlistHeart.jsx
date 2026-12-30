import { useWishlist } from '../context/WishlistContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useNavigate } from 'react-router-dom'

export default function WishlistHeart({ product, className = '', style = {} }) {
  const { isSaved, toggle } = useWishlist()
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const pid = product?.id ?? product?.productId
  const saved = isSaved(pid)

  const onClick = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isAuthenticated) { navigate('/signup'); return }
    await toggle(product)
  }

  return (
    <button
      type="button"
      aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      title={saved ? 'Saved in wishlist' : 'Save to wishlist'}
      onClick={onClick}
      className={`wish-btn${saved ? ' saved' : ''} ${className}`.trim()}
      style={style}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    </button>
  )
}
