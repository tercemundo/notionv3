import { useState, useEffect } from 'react'
import {
  Box, Typography, IconButton, TextField, Button, Avatar,
  Popover, Divider
} from '@mui/material'
import { Close, Send, Delete } from '@mui/icons-material'
import api from '../services/api'

export default function CommentPanel({ blockId, open, anchorEl, onClose, onUpdate }) {
  const [comments, setComments] = useState([])
  const [newComment, setNewComment] = useState('')
  const [loading, setLoading] = useState(false)
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}')

  const loadComments = async () => {
    if (!blockId) return
    try {
      setLoading(true)
      const res = await api.get(`/blocks/${blockId}/comments`)
      setComments(res.data)
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }

  useEffect(() => {
    if (open) loadComments()
  }, [open, blockId])

  const handleSubmit = async () => {
    if (!newComment.trim()) return
    try {
      await api.post(`/blocks/${blockId}/comments`, { content: newComment })
      setNewComment('')
      loadComments()
      if (onUpdate) onUpdate()
    } catch (err) { console.error(err) }
  }

  const handleDelete = async (commentId) => {
    try {
      await api.delete(`/blocks/${blockId}/comments/${commentId}`)
      loadComments()
    } catch (err) { console.error(err) }
  }

  return (
    <Popover open={open} anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      PaperProps={{ sx: { width: 320, maxHeight: 400, borderRadius: 2, overflow: 'hidden' } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, pb: 0 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>💬 Comentarios</Typography>
        <IconButton size="small" onClick={onClose}><Close sx={{ fontSize: 18 }} /></IconButton>
      </Box>
      <Divider sx={{ my: 1 }} />
      <Box sx={{ px: 1.5, pb: 1, maxHeight: 260, overflow: 'auto' }}>
        {loading && <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>Cargando...</Typography>}
        {!loading && comments.length === 0 && (
          <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', py: 2 }}>
            Sin comentarios aún
          </Typography>
        )}
        {comments.map(c => (
          <Box key={c.id} sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
            <Avatar sx={{ width: 28, height: 28, fontSize: 12, bgcolor: 'primary.main' }}>
              {(c.user_name || '?')[0].toUpperCase()}
            </Avatar>
            <Box sx={{ flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 600, fontSize: 12 }}>
                  {c.user_name}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: 10 }}>
                  {new Date(c.created_at).toLocaleString()}
                </Typography>
                {(c.user_id === currentUser.id || currentUser.role === 'admin') && (
                  <IconButton size="small" onClick={() => handleDelete(c.id)} sx={{ ml: 'auto' }}>
                    <Delete sx={{ fontSize: 14 }} />
                  </IconButton>
                )}
              </Box>
              <Typography variant="body2" sx={{ fontSize: 13, mt: 0.25, whiteSpace: 'pre-wrap' }}>
                {c.content}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
      <Divider />
      <Box sx={{ display: 'flex', gap: 0.5, p: 1.5, pt: 1 }}>
        <TextField size="small" fullWidth placeholder="Escribe un comentario..."
          value={newComment} onChange={(e) => setNewComment(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit() } }}
          sx={{ '& input': { fontSize: 13 } }} />
        <Button size="small" variant="contained" onClick={handleSubmit}
          disabled={!newComment.trim()} sx={{ minWidth: 36, px: 1 }}>
          <Send sx={{ fontSize: 16 }} />
        </Button>
      </Box>
    </Popover>
  )
}
