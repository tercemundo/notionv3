import { useState } from 'react'
import { Box, Typography, Button, IconButton, Popover, Divider, Snackbar, Alert } from '@mui/material'
import { ContentCopy as CopyIcon, Public as PublicIcon, PublicOff as PublicOffIcon } from '@mui/icons-material'
import api from '../services/api'

function generateId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

export default function PublishPopover({ anchorEl, open, onClose, page, workspaceId, onUpdated }) {
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)

  const isPublished = !!page?.public_id
  const publicUrl = isPublished ? `${window.location.origin}/public/${page.public_id}` : ''

  const handlePublish = async () => {
    setLoading(true)
    try {
      await api.patch(`/workspaces/${workspaceId}/pages/${page.id}`, { public_id: generateId() })
      onUpdated?.()
    } catch (err) { console.error(err) }
    setLoading(false)
  }

  const handleUnpublish = async () => {
    setLoading(true)
    try {
      await api.patch(`/workspaces/${workspaceId}/pages/${page.id}`, { public_id: null })
      onUpdated?.()
    } catch (err) { console.error(err) }
    setLoading(false)
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(publicUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <Popover open={open} anchorEl={anchorEl} onClose={onClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { p: 2, minWidth: 300 } } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
          {isPublished ? <PublicIcon color="success" sx={{ fontSize: 18 }} /> : <PublicOffIcon color="disabled" sx={{ fontSize: 18 }} />}
          <Typography variant="subtitle2">
            {isPublished ? 'Publicado en la web' : 'No publicado'}
          </Typography>
        </Box>

        {isPublished ? (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <Typography variant="body2" sx={{ flex: 1, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {publicUrl}
              </Typography>
              <IconButton size="small" onClick={handleCopy}>
                <CopyIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Box>
            <Button fullWidth variant="outlined" color="error" size="small" onClick={handleUnpublish} disabled={loading}>
              Despublicar
            </Button>
          </>
        ) : (
          <Button fullWidth variant="contained" size="small" onClick={handlePublish} disabled={loading}
            startIcon={<PublicIcon sx={{ fontSize: 16 }} />}>
            Publicar en la web
          </Button>
        )}
      </Popover>
      <Snackbar open={copied} autoHideDuration={2000} onClose={() => setCopied(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" sx={{ width: '100%' }}>
          URL copiada al portapapeles
        </Alert>
      </Snackbar>
    </>
  )
}
