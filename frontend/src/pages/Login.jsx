import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Card, CardContent, TextField, Button, Typography, Alert, FormControlLabel, Checkbox } from '@mui/material'
import api from '../services/api'

export default function Login() {
  const [step, setStep] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tempToken, setTempToken] = useState('')
  const [code, setCode] = useState('')
  const [trustDevice, setTrustDevice] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.append('email', email)
      params.append('password', password)
      const res = await api.post('/auth/login', params.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      })
      if (res.data.requires_2fa) {
        setTempToken(res.data.temp_token)
        setStep('2fa')
      } else {
        localStorage.setItem('token', res.data.access_token)
        localStorage.setItem('user', JSON.stringify(res.data.user))
        navigate('/')
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  const handleVerify2FA = async (e) => {
    e.preventDefault()
    if (code.length < 6) {
      setError('Ingresa el código de 6 dígitos')
      return
    }
    setError('')
    setLoading(true)
    try {
      const res = await api.post('/auth/2fa/verify', {
        temp_token: tempToken,
        code,
        trust_device: trustDevice
      })
      localStorage.setItem('token', res.data.access_token)
      localStorage.setItem('user', JSON.stringify(res.data.user))
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Código 2FA inválido')
    } finally {
      setLoading(false)
    }
  }

  const handleBack = () => {
    setStep('login')
    setTempToken('')
    setCode('')
    setError('')
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default' }}>
      <Card sx={{ maxWidth: 400, width: '100%', mx: 2 }}>
        <CardContent sx={{ p: 4 }}>
          {step === 'login' && (
            <>
              <Typography variant="h5" sx={{ mb: 1, fontWeight: 700, textAlign: 'center' }}>Iniciar Sesión</Typography>
              <Typography variant="body2" sx={{ mb: 3, textAlign: 'center', color: 'text.secondary' }}>Accede a tu espacio de trabajo</Typography>
              {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
              <Box component="form" onSubmit={handleLogin}>
                <TextField label="Email" type="email" fullWidth required sx={{ mb: 2 }}
                  value={email} onChange={(e) => setEmail(e.target.value)} />
                <TextField label="Contraseña" type="password" fullWidth required sx={{ mb: 3 }}
                  value={password} onChange={(e) => setPassword(e.target.value)} />
                <Button type="submit" variant="contained" fullWidth disabled={loading}
                  sx={{ py: 1.5, fontWeight: 600 }}>
                  {loading ? 'Ingresando...' : 'Iniciar Sesión'}
                </Button>
                <Button fullWidth sx={{ mt: 1, textTransform: 'none' }}
                  onClick={() => navigate('/register')}>
                  ¿No tienes cuenta? Regístrate
                </Button>
              </Box>
            </>
          )}

          {step === '2fa' && (
            <>
              <Typography variant="h5" sx={{ mb: 1, fontWeight: 700, textAlign: 'center' }}>
                Verificación en Dos Pasos
              </Typography>
              <Typography variant="body2" sx={{ mb: 3, textAlign: 'center', color: 'text.secondary' }}>
                Ingresa el código de 6 dígitos de tu app de autenticación
              </Typography>
              {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
              <Box component="form" onSubmit={handleVerify2FA}>
                <TextField fullWidth label="Código 2FA" placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputProps={{ maxLength: 6, style: { fontSize: 24, letterSpacing: 8, textAlign: 'center' } }}
                  sx={{ mb: 2 }} />
                <FormControlLabel control={
                  <Checkbox checked={trustDevice}
                    onChange={(e) => setTrustDevice(e.target.checked)} />
                } label="Confiar en este dispositivo por 1 día"
                  sx={{ mb: 2 }} />
                <Button type="submit" variant="contained" fullWidth disabled={loading || code.length < 6}
                  sx={{ py: 1.5, fontWeight: 600 }}>
                  {loading ? 'Verificando...' : 'Verificar'}
                </Button>
                <Button fullWidth sx={{ mt: 1, textTransform: 'none' }}
                  onClick={handleBack}>
                  Volver al inicio de sesión
                </Button>
              </Box>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  )
}
