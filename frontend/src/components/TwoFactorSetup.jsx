import { useState, useEffect } from 'react'
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, Typography, Box, Alert, CircularProgress
} from '@mui/material'
import api from '../services/api'

export default function TwoFactorSetup({ open, onClose }) {
  const [step, setStep] = useState('loading')
  const [enabled, setEnabled] = useState(false)
  const [secret, setSecret] = useState('')
  const [qrcode, setQrcode] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [disablePassword, setDisablePassword] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) fetchSetup()
  }, [open])

  const fetchSetup = async () => {
    setStep('loading')
    setError('')
    setSuccess('')
    try {
      const res = await api.get('/auth/2fa/setup')
      setSecret(res.data.secret)
      setQrcode(res.data.qrcode)
      setEnabled(res.data.enabled)
      setStep(res.data.enabled ? 'enabled' : 'verify')
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al cargar configuración 2FA')
      setStep('verify')
    }
  }

  const handleEnable = async () => {
    if (code.length < 6) {
      setError('Ingresa un código de 6 dígitos')
      return
    }
    setLoading(true)
    setError('')
    try {
      await api.post('/auth/2fa/enable', { code })
      setSuccess('2FA activado correctamente')
      setEnabled(true)
      setStep('enabled')
    } catch (err) {
      setError(err.response?.data?.detail || 'Código inválido')
    } finally {
      setLoading(false)
    }
  }

  const handleDisable = async () => {
    if (!disablePassword) {
      setError('Ingresa tu contraseña para desactivar 2FA')
      return
    }
    setLoading(true)
    setError('')
    try {
      await api.post('/auth/2fa/disable', { password: disablePassword })
      setSuccess('2FA desactivado correctamente')
      setEnabled(false)
      setDisablePassword('')
      setCode('')
      fetchSetup()
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al desactivar 2FA')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setStep('loading')
    setCode('')
    setError('')
    setSuccess('')
    setDisablePassword('')
    onClose()
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>
        Autenticación de Dos Factores (2FA)
      </DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

        {step === 'loading' && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        )}

        {step === 'verify' && (
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              1. Escanea este código QR con tu app de autenticación (Google Authenticator, Authy, etc.)
            </Typography>
            {qrcode && (
              <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
                <img src={`data:image/png;base64,${qrcode}`} alt="QR Code"
                  style={{ width: 180, height: 180 }} />
              </Box>
            )}
            <TextField fullWidth size="small" label="Secret key (copia manual)"
              value={secret} sx={{ mb: 2 }}
              InputProps={{ readOnly: true, sx: { fontSize: 12, fontFamily: 'monospace' } }} />

            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              2. Ingresa el código de 6 dígitos de la app para verificar
            </Typography>
            <TextField fullWidth label="Código 2FA" placeholder="000000"
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputProps={{ maxLength: 6, style: { fontSize: 24, letterSpacing: 8, textAlign: 'center' } }}
              sx={{ mb: 1 }} />
            <Button variant="contained" fullWidth onClick={handleEnable}
              disabled={loading || code.length < 6}>
              {loading ? 'Verificando...' : 'Activar 2FA'}
            </Button>
          </Box>
        )}

        {step === 'enabled' && (
          <Box>
            <Alert severity="success" sx={{ mb: 2 }}>
              2FA está activo. En tu próximo inicio de sesión se te pedirá un código.
            </Alert>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Para desactivar 2FA, ingresa tu contraseña:
            </Typography>
            <TextField fullWidth label="Contraseña" type="password"
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
              sx={{ mb: 1 }} />
            <Button variant="outlined" color="error" fullWidth
              onClick={handleDisable} disabled={loading || !disablePassword}>
              {loading ? 'Desactivando...' : 'Desactivar 2FA'}
            </Button>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  )
}
