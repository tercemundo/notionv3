import { useState, useEffect, useMemo } from 'react'
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { ThemeProvider, CssBaseline } from '@mui/material'
import { getTheme } from './theme/theme'
import ColorModeContext from './theme/ColorModeContext'
import ErrorBoundary from './components/ErrorBoundary'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Register from './pages/Register'
import PublicPage from './pages/PublicPage'
import AdminPanel from './pages/AdminPanel'
import api from './services/api'

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('token')
  if (!token) return <Navigate to="/login" replace />
  return children
}

function AdminRoute({ children, user }) {
  if (!user || user.role !== 'admin') return <Navigate to="/" replace />
  return children
}

export default function App() {
  const [user, setUser] = useState(null)
  const [mode, setMode] = useState(() => localStorage.getItem('themeMode') || 'light')
  const navigate = useNavigate()

  const colorMode = useMemo(() => ({
    toggleColorMode: () => {
      setMode((prev) => {
        const newMode = prev === 'light' ? 'dark' : 'light'
        localStorage.setItem('themeMode', newMode)
        return newMode
      })
    },
    mode,
  }), [mode])

  const theme = useMemo(() => getTheme(mode), [mode])

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (stored) {
      try { setUser(JSON.parse(stored)) } catch (e) { localStorage.removeItem('user') }
    }
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    navigate('/login')
  }

  const handleLogin = (userData) => {
    setUser(userData)
  }

  return (
    <ColorModeContext.Provider value={colorMode}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Routes>
          <Route path="/login" element={<ErrorBoundary><Login /></ErrorBoundary>} />
          <Route path="/register" element={<ErrorBoundary><Register /></ErrorBoundary>} />
          <Route path="/public/:publicId" element={<ErrorBoundary><PublicPage /></ErrorBoundary>} />
          <Route path="/" element={
            <ProtectedRoute>
              <ErrorBoundary><Dashboard user={user} onLogout={handleLogout} /></ErrorBoundary>
            </ProtectedRoute>
          } />
          <Route path="/page/:pageId" element={
            <ProtectedRoute>
              <ErrorBoundary><Dashboard user={user} onLogout={handleLogout} /></ErrorBoundary>
            </ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute>
              <AdminRoute user={user}>
                <ErrorBoundary><AdminPanel user={user} /></ErrorBoundary>
              </AdminRoute>
            </ProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ThemeProvider>
    </ColorModeContext.Provider>
  )
}
