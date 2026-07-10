import { useState, useEffect, useRef } from 'react'
import {
  Box, Typography, IconButton, Popover, Divider, Badge, Avatar, Button
} from '@mui/material'
import { Notifications as BellIcon, Check } from '@mui/icons-material'
import api from '../services/api'
import { useNavigate } from 'react-router-dom'

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [open, setOpen] = useState(false)
  const anchorRef = useRef(null)
  const navigate = useNavigate()
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}')

  const load = async () => {
    try {
      const res = await api.get('/notifications?unread_only=true')
      setNotifications(res.data)
      setUnreadCount(res.data.length)
    } catch (err) { console.error(err) }
  }

  useEffect(() => {
    load()
    const interval = setInterval(load, 30000)
    return () => clearInterval(interval)
  }, [])

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`)
      load()
    } catch (err) { console.error(err) }
  }

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all')
      load()
    } catch (err) { console.error(err) }
  }

  const handleClick = (n) => {
    markRead(n.id)
    if (n.page_id) navigate(`/page/${n.page_id}`)
    setOpen(false)
  }

  return (
    <>
      <IconButton size="small" ref={anchorRef} onClick={() => { load(); setOpen(!open) }}>
        <Badge badgeContent={unreadCount} color="error" sx={{ '& .MuiBadge-badge': { fontSize: 9, minWidth: 16, height: 16 } }}>
          <BellIcon sx={{ fontSize: 18 }} />
        </Badge>
      </IconButton>
      <Popover open={open} anchorEl={anchorRef.current}
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { width: 340, maxHeight: 400, borderRadius: 2, overflow: 'hidden' } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, pb: 0 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Notificaciones</Typography>
          {unreadCount > 0 && (
            <Button size="small" onClick={markAllRead} sx={{ fontSize: 11, textTransform: 'none' }}>
              Marcar todas leídas
            </Button>
          )}
        </Box>
        <Divider sx={{ my: 1 }} />
        <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
          {notifications.length === 0 && (
            <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', py: 3 }}>
              Sin notificaciones
            </Typography>
          )}
          {notifications.map(n => (
            <Box key={n.id} onClick={() => handleClick(n)}
              sx={{ display: 'flex', gap: 1.5, p: 1.5, cursor: 'pointer',
                '&:hover': { bgcolor: 'action.hover' } }}>
              <Avatar sx={{ width: 28, height: 28, fontSize: 12, bgcolor: 'primary.main' }}>
                {(n.from_user_name || '?')[0].toUpperCase()}
              </Avatar>
              <Box sx={{ flex: 1 }}>
                <Typography variant="body2" sx={{ fontSize: 13 }}>
                  <strong>{n.from_user_name}</strong>{' '}
                  {n.type === 'comment' ? 'comentó en una página' :
                   n.type === 'mention' ? 'te mencionó' : 'te asignó'}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                  {n.content?.slice(0, 60)}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: 10, display: 'block' }}>
                  {new Date(n.created_at).toLocaleString()}
                </Typography>
              </Box>
              {!n.read && (
                <IconButton size="small" onClick={(e) => { e.stopPropagation(); markRead(n.id) }}>
                  <Check sx={{ fontSize: 16 }} />
                </IconButton>
              )}
            </Box>
          ))}
        </Box>
      </Popover>
    </>
  )
}
