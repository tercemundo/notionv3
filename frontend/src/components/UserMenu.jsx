import { useState } from 'react'
import { Avatar, IconButton, Menu, MenuItem, ListItemIcon, ListItemText, Divider } from '@mui/material'
import { Person as PersonIcon, Settings as SettingsIcon, Logout as LogoutIcon, AdminPanelSettings as AdminIcon } from '@mui/icons-material'
import { useNavigate } from 'react-router-dom'

export default function UserMenu({ user, onLogout, onOpenPreferences }) {
  const [anchorEl, setAnchorEl] = useState(null)
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'

  const name = user?.name || user?.email || 'User'
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <>
      <IconButton size="small" onClick={(e) => setAnchorEl(e.currentTarget)} sx={{ mx: 0.5 }}>
        <Avatar src={user?.avatar_url || undefined} sx={{ width: 26, height: 26, fontSize: 12, bgcolor: 'primary.main' }}>
          {initials}
        </Avatar>
      </IconButton>
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        slotProps={{ paper: { sx: { minWidth: 200, mt: 0.5 } } }}>
        <MenuItem disabled sx={{ opacity: '1 !important' }}>
          <ListItemText primary={user?.name || user?.email} secondary={user?.email}
            primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
            secondaryTypographyProps={{ variant: 'caption' }} />
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => { setAnchorEl(null); onOpenPreferences() }}>
          <ListItemIcon><PersonIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Preferencias</ListItemText>
        </MenuItem>
        {isAdmin && (
          <MenuItem onClick={() => { setAnchorEl(null); navigate('/admin') }}>
            <ListItemIcon><AdminIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Panel de administración</ListItemText>
          </MenuItem>
        )}
        <Divider />
        <MenuItem onClick={onLogout}>
          <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Cerrar sesión</ListItemText>
        </MenuItem>
      </Menu>
    </>
  )
}
