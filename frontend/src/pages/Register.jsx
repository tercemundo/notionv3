import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Card, CardContent, TextField, Button, Typography, Alert } from '@mui/material'
import api from '../services/api'

export default function Register() {
  const [form, setForm] = useState({
    email: '', password: '', confirmPassword: '',
    first_name: '', last_name: '', sector: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleChange = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError('Nombre y apellido son obligatorios')
      return
    }
    if (!form.sector.trim()) {
      setError('El sector es obligatorio')
      return
    }
    if (form.password !== form.confirmPassword) {
      setError('Las contraseñas no coinciden')
      return
    }
    if (form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres')
      return
    }
    if (!form.password.includes('.')) {
      setError('La contraseña debe contener al menos un punto (.)')
      return
    }
    const digitCount = (form.password.match(/[0-9]/g) || []).length
    if (digitCount < 2) {
      setError('La contraseña debe contener al menos 2 números')
      return
    }

    setLoading(true)
    try {
      const payload = {
        email: form.email,
        password: form.password,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        sector: form.sector.trim()
      }
      const res = await api.post('/auth/register', payload)
      localStorage.setItem('token', res.data.access_token)
      localStorage.setItem('user', JSON.stringify(res.data.user))
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al registrarse')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default' }}>
      <Card sx={{ maxWidth: 420, width: '100%', mx: 2 }}>
        <CardContent sx={{ p: 4 }}>
          <Typography variant="h5" sx={{ mb: 1, fontWeight: 700, textAlign: 'center' }}>Crear Cuenta</Typography>
          <Typography variant="body2" sx={{ mb: 3, textAlign: 'center', color: 'text.secondary' }}>Completa tus datos</Typography>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Box component="form" onSubmit={handleSubmit}>
            <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
              <TextField label="Nombre" fullWidth required
                value={form.first_name} onChange={handleChange('first_name')} />
              <TextField label="Apellido" fullWidth required
                value={form.last_name} onChange={handleChange('last_name')} />
            </Box>
            <TextField label="Sector" fullWidth required sx={{ mb: 2 }}
              value={form.sector} onChange={handleChange('sector')} />
            <TextField label="Email" type="email" fullWidth required sx={{ mb: 2 }}
              value={form.email} onChange={handleChange('email')} />
            <TextField label="Contraseña" type="password" fullWidth required sx={{ mb: 2 }}
              helperText="Mín. 8 caracteres, un punto (.) y 2 números"
              value={form.password} onChange={handleChange('password')} />
            <TextField label="Confirmar Contraseña" type="password" fullWidth required sx={{ mb: 3 }}
              value={form.confirmPassword} onChange={handleChange('confirmPassword')} />
            <Button type="submit" variant="contained" fullWidth disabled={loading}
              sx={{ py: 1.5, fontWeight: 600 }}>
              {loading ? 'Creando...' : 'Crear Cuenta'}
            </Button>
            <Button fullWidth sx={{ mt: 1, textTransform: 'none' }}
              onClick={() => navigate('/login')}>
              ¿Ya tienes cuenta? Inicia sesión
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  )
}
