import { useState } from 'react'
import { Box, Button, Typography, IconButton } from '@mui/material'
import { Image as ImageIcon, Close as CloseIcon } from '@mui/icons-material'
import useCoverImage from '../hooks/useCoverImage'
import api from '../services/api'

export default function Cover({ url, pageId, workspaceId, preview = false, onUpdated }) {
  const coverImage = useCoverImage()
  const [hovering, setHovering] = useState(false)
  const [removing, setRemoving] = useState(false)

  const isGradient = url && url.startsWith('linear-gradient')
  const isColor = url && !url.startsWith('linear-gradient') && !url.startsWith('uploads/') && !url.startsWith('http')
  const isUrl = url && (url.startsWith('uploads/') || url.startsWith('http'))

  const handleRemove = async () => {
    setRemoving(true)
    try {
      if (isUrl && url.startsWith('uploads/')) {
        await api.delete(`/workspaces/${workspaceId}/pages/${pageId}/cover`)
      } else {
        await api.patch(`/workspaces/${workspaceId}/pages/${pageId}`, { cover: null })
      }
      onUpdated?.()
    } catch (err) { console.error(err) }
    setRemoving(false)
  }

  if (!url) {
    if (preview) return null
    return (
      <Box sx={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Button size="small" startIcon={<ImageIcon sx={{ fontSize: 16 }} />}
          onClick={() => coverImage.onOpen()}
          sx={{ color: 'text.secondary', fontSize: 12, textTransform: 'none' }}>
          Agregar portada
        </Button>
      </Box>
    )
  }

  return (
    <Box sx={{ position: 'relative', width: '100%', height: 200, bgcolor: 'action.hover' }}
      onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)}>
      {isUrl ? (
        <Box component="img" src={`/${url}`}
          sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <Box sx={{ width: '100%', height: '100%', background: url }} />
      )}

      {!preview && hovering && (
        <Box sx={{ position: 'absolute', bottom: 8, right: 8, display: 'flex', gap: 0.5 }}>
          <IconButton size="small" onClick={() => coverImage.onReplace(url)}
            sx={{ bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}>
            <ImageIcon sx={{ fontSize: 14 }} />
            <Typography variant="caption" sx={{ ml: 0.5, fontSize: 11 }}>Cambiar</Typography>
          </IconButton>
          <IconButton size="small" onClick={handleRemove} disabled={removing}
            sx={{ bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}>
            <CloseIcon sx={{ fontSize: 14 }} />
            <Typography variant="caption" sx={{ ml: 0.5, fontSize: 11 }}>Quitar</Typography>
          </IconButton>
        </Box>
      )}
    </Box>
  )
}
