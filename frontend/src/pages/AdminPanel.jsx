import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Paper, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Select, MenuItem, IconButton, Chip, Alert, Snackbar, FormControl,
  InputLabel, Tooltip
} from '@mui/material'
import { Delete, Edit, ArrowBack, Security as SecurityIcon, VerifiedUser } from '@mui/icons-material'
import api from '../services/api'

export default function AdminPanel({ user }) {
  const [users, setUsers] = useState([])
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editUser, setEditUser] = useState(null)
  const [form, setForm] = useState({ email: '', password: '', password2: '', name: '' })
  const [editForm, setEditForm] = useState({ name: '', password: '', password2: '', role: 'editor' })
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' })
  const navigate = useNavigate()

  const loadUsers = async () => {
    try {
      const res = await api.get('/admin/users')
      setUsers(res.data)
    } catch (err) {
      showSnack('Error al cargar usuarios', 'error')
    }
  }

  useEffect(() => { loadUsers() }, [])

  const showSnack = (message, severity = 'success') => {
    setSnack({ open: true, message, severity })
  }

  const validatePassword = (password) => {
    if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres'
    const letterCount = (password.match(/[a-zA-Z]/g) || []).length
    const digitCount = (password.match(/[0-9]/g) || []).length
    if (letterCount < 1) return 'La contraseña debe contener al menos 1 letra'
    if (digitCount < 2) return 'La contraseña debe contener al menos 2 números'
    return null
  }

  const handleCreate = async () => {
    if (form.password !== form.password2) {
      showSnack('Las contraseñas no coinciden', 'error')
      return
    }
    const pwdError = validatePassword(form.password)
    if (pwdError) {
      showSnack(pwdError, 'error')
      return
    }
    try {
      await api.post('/admin/users', { email: form.email, password: form.password, name: form.name })
      showSnack('Usuario creado exitosamente')
      setCreateOpen(false)
      setForm({ email: '', password: '', password2: '', name: '' })
      loadUsers()
    } catch (err) {
      showSnack(err.response?.data?.detail || 'Error al crear usuario', 'error')
    }
  }

  const handleEdit = async () => {
    if (editForm.password && editForm.password !== editForm.password2) {
      showSnack('Las contraseñas no coinciden', 'error')
      return
    }
    if (editForm.password) {
      const pwdError = validatePassword(editForm.password)
      if (pwdError) {
        showSnack(pwdError, 'error')
        return
      }
    }
    try {
      const payload = { name: editForm.name, role: editForm.role }
      if (editForm.password) payload.password = editForm.password
      await api.patch(`/admin/users/${editUser.id}`, payload)
      showSnack('Usuario actualizado')
      setEditOpen(false)
      setEditUser(null)
      setEditForm({ name: '', password: '', password2: '', role: 'editor' })
      loadUsers()
    } catch (err) {
      showSnack(err.response?.data?.detail || 'Error al actualizar usuario', 'error')
    }
  }

  const handleDelete = async (userId) => {
    if (!window.confirm('¿Estás seguro de eliminar este usuario?')) return
    try {
      await api.delete(`/admin/users/${userId}`)
      showSnack('Usuario eliminado')
      loadUsers()
    } catch (err) {
      showSnack(err.response?.data?.detail || 'Error al eliminar usuario', 'error')
    }
  }

  const openEdit = (u) => {
    setEditUser(u)
    setEditForm({ name: u.name || '', password: '', password2: '', role: u.role })
    setEditOpen(true)
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1000, mx: 'auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <IconButton onClick={() => navigate('/')}><ArrowBack /></IconButton>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Panel de Administración</Typography>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {users.length} usuario{users.length !== 1 ? 's' : ''} registrado{users.length !== 1 ? 's' : ''}
        </Typography>
        <Button variant="contained" onClick={() => setCreateOpen(true)}>
          Crear Usuario
        </Button>
      </Box>

      <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Nombre</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Rol</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>2FA</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Registro</TableCell>
              <TableCell sx={{ width: 120 }}>Acciones</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map(u => (
              <TableRow key={u.id} hover>
                <TableCell>{u.name || '-'}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>
                  <Chip label={u.role} size="small"
                    color={u.role === 'admin' ? 'error' : u.role === 'editor' ? 'primary' : 'default'} />
                </TableCell>
                <TableCell>
                  {u.totp_enabled ? (
                    <Tooltip title={u.trusted_device_active ? 'Confiable hoy' : '2FA activo'}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <VerifiedUser sx={{ fontSize: 16, color: u.trusted_device_active ? 'success.main' : 'warning.main' }} />
                        <Typography variant="caption">
                          {u.trusted_device_active ? 'Activo + Confiable' : 'Activo'}
                        </Typography>
                      </Box>
                    </Tooltip>
                  ) : (
                    <Typography variant="caption" sx={{ color: 'text.disabled' }}>Inactivo</Typography>
                  )}
                </TableCell>
                <TableCell>{u.created_at ? new Date(u.created_at).toLocaleDateString() : '-'}</TableCell>
                <TableCell>
                  <IconButton size="small" onClick={() => openEdit(u)}><Edit sx={{ fontSize: 18 }} /></IconButton>
                  <IconButton size="small" onClick={() => handleDelete(u.id)}
                    disabled={u.id === user?.id}><Delete sx={{ fontSize: 18 }} /></IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Crear Usuario</DialogTitle>
        <DialogContent>
          <TextField label="Nombre" fullWidth sx={{ mb: 2, mt: 1 }}
            value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="Email" type="email" fullWidth required sx={{ mb: 2 }}
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <TextField label="Contraseña" type="password" fullWidth required sx={{ mb: 2 }}
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
            helperText="Mínimo 8 caracteres, 1 letra y 2 números" />
          <TextField label="Repetir Contraseña" type="password" fullWidth required
            value={form.password2} onChange={(e) => setForm({ ...form, password2: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancelar</Button>
          <Button onClick={handleCreate} variant="contained">Crear</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Editar Usuario: {editUser?.email}</DialogTitle>
        <DialogContent>
          <TextField label="Nombre" fullWidth sx={{ mb: 2, mt: 1 }}
            value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Rol</InputLabel>
            <Select value={editForm.role} label="Rol"
              onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
              <MenuItem value="admin">Admin</MenuItem>
              <MenuItem value="editor">Editor</MenuItem>
              <MenuItem value="viewer">Viewer</MenuItem>
            </Select>
          </FormControl>
          <TextField label="Nueva Contraseña (dejar vacío para no cambiar)" type="password" fullWidth sx={{ mb: 2 }}
            value={editForm.password} onChange={(e) => setEditForm({ ...editForm, password: e.target.value })} />
          <TextField label="Repetir Contraseña" type="password" fullWidth
            value={editForm.password2} onChange={(e) => setEditForm({ ...editForm, password2: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)}>Cancelar</Button>
          <Button onClick={handleEdit} variant="contained">Guardar</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snack.open} autoHideDuration={4000} onClose={() => setSnack({ ...snack, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snack.severity} variant="filled">{snack.message}</Alert>
      </Snackbar>
    </Box>
  )
}
