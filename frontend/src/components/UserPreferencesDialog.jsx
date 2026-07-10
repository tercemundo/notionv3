import { useState, useEffect } from 'react'
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, Typography, Box, Avatar, Alert, CircularProgress, IconButton, Divider
} from '@mui/material'
import { PhotoCamera as CameraIcon, Delete as DeleteIcon } from '@mui/icons-material'
import api from '../services/api'

export default function UserPreferencesDialog({ open, onClose }) {
  const [first_name, setFirst_name] = useState('')
  const [last_name, setLast_name] = useState('')
  const [sector, setSector] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [current_password, setCurrent_password] = useState('')
  const [new_password, setNew_password] = useState('')
  const [confirm_password, setConfirm_password] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (open) {
      const user = JSON.parse(localStorage.getItem('user') || '{}')
      setFirst_name(user.first_name || '')
      setLast_name(user.last_name || '')
      setSector(user.sector || '')
      setAvatarUrl(user.avatar_url || '')
      setCurrent_password('')
      setNew_password('')
      setConfirm_password('')
      setError('')
      setSuccess('')
    }
  }, [open])

  const handleSave = async () => {
    setError('')
    setSuccess('')

    if (!first_name.trim() || !last_name.trim()) {
      setError('Nombre y apellido son obligatorios')
      return
    }

    const payload = {
      first_name: first_name.trim(),
      last_name: last_name.trim(),
      sector: sector.trim(),
    }

    if (new_password) {
      if (new_password !== confirm_password) {
        setError('Las contraseñas no coinciden')
        return
      }
      if (new_password.length < 8) {
        setError('La contraseña debe tener al menos 8 caracteres')
        return
      }
      if (!new_password.includes('.')) {
        setError('La contraseña debe contener al menos un punto (.)')
        return
      }
      const digitCount = (new_password.match(/[0-9]/g) || []).length
      if (digitCount < 2) {
        setError('La contraseña debe contener al menos 2 números')
        return
      }
      if (!current_password) {
        setError('Debes ingresar tu contraseña actual para cambiarla')
        return
      }
      payload.current_password = current_password
      payload.new_password = new_password
    }

    setSaving(true)
    try {
      const res = await api.patch('/auth/me', payload)
      const user = JSON.parse(localStorage.getItem('user') || '{}')
      const updated = { ...user, ...res.data }
      localStorage.setItem('user', JSON.stringify(updated))
      setNew_password('')
      setConfirm_password('')
      setCurrent_password('')
      setSuccess('Datos actualizados correctamente')
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    setSuccess('')
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await api.post('/auth/avatar', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setAvatarUrl(res.data.avatar_url)
      const user = JSON.parse(localStorage.getItem('user') || '{}')
      const updated = { ...user, ...res.data }
      localStorage.setItem('user', JSON.stringify(updated))
      setSuccess('Foto de perfil actualizada')
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al subir imagen')
    } finally {
      setUploading(false)
    }
  }

  const handleRemoveAvatar = async () => {
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const res = await api.patch('/auth/me', { avatar_url: '' })
      setAvatarUrl('')
      const user = JSON.parse(localStorage.getItem('user') || '{}')
      const updated = { ...user, ...res.data }
      localStorage.setItem('user', JSON.stringify(updated))
      setSuccess('Foto de perfil eliminada')
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al eliminar')
    } finally {
      setSaving(false)
    }
  }

  const nameInitials = (first_name + ' ' + last_name).split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?'

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Preferencias de usuario</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 3 }}>
          <Box sx={{ position: 'relative', mb: 1 }}>
            <Avatar src={avatarUrl || undefined}
              sx={{ width: 80, height: 80, fontSize: 28, bgcolor: 'primary.main' }}>
              {nameInitials}
            </Avatar>
            <Box sx={{ position: 'absolute', bottom: -4, right: -4, display: 'flex', gap: 0.5 }}>
              <IconButton size="small" component="label" sx={{ bgcolor: 'background.paper', boxShadow: 1 }}>
                <CameraIcon fontSize="small" />
                <input type="file" hidden accept="image/*" onChange={handleAvatarUpload} />
              </IconButton>
              {avatarUrl && (
                <IconButton size="small" onClick={handleRemoveAvatar}
                  sx={{ bgcolor: 'background.paper', boxShadow: 1 }}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              )}
            </Box>
          </Box>
          {uploading && <CircularProgress size={20} sx={{ mt: 1 }} />}
        </Box>

        <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
          <TextField label="Nombre" fullWidth value={first_name}
            onChange={(e) => setFirst_name(e.target.value)} />
          <TextField label="Apellido" fullWidth value={last_name}
            onChange={(e) => setLast_name(e.target.value)} />
        </Box>
        <TextField label="Sector" fullWidth value={sector}
          onChange={(e) => setSector(e.target.value)} sx={{ mb: 2 }} />

        <Divider sx={{ my: 2 }} />
        <Typography variant="subtitle2" sx={{ mb: 1 }}>Cambiar contraseña</Typography>
        <TextField label="Contraseña actual" type="password" fullWidth sx={{ mb: 2 }}
          value={current_password} onChange={(e) => setCurrent_password(e.target.value)} />
        <TextField label="Nueva contraseña" type="password" fullWidth sx={{ mb: 2 }}
          helperText="Mín. 8 caracteres, un punto (.) y 2 números"
          value={new_password} onChange={(e) => setNew_password(e.target.value)} />
        <TextField label="Confirmar nueva contraseña" type="password" fullWidth sx={{ mb: 1 }}
          value={confirm_password} onChange={(e) => setConfirm_password(e.target.value)} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" onClick={handleSave} disabled={saving}>
          {saving ? 'Guardando...' : 'Guardar'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
