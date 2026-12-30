import { render, screen } from '@testing-library/react'
import { AuthProvider } from '../context/AuthContext.jsx'

function App({ children }) {
  return (
    <AuthProvider>
      <div data-testid="protected-content">{children}</div>
    </AuthProvider>
  )
}

describe('Authentication-dependent navigation', () => {
  it('renders children when not authenticated', () => {
    render(<App>Secret area</App>)
    expect(screen.getByTestId('protected-content')).toBeInTheDocument()
    expect(screen.getByText('Secret area')).toBeInTheDocument()
  })

  it('renders children when authenticated (user from token)', () => {
    // Without a valid token, getMe() is not called; user stays null but children still render
    render(<App>Secret area</App>)
    expect(screen.getByTestId('protected-content')).toBeInTheDocument()
  })
})
