import { useState, useEffect } from 'react'
import {
  Dialog, DialogTitle, DialogContent, Box, Tabs, Tab, IconButton, Typography
} from '@mui/material'
import { Close as CloseIcon } from '@mui/icons-material'
import useCoverImage from '../hooks/useCoverImage'
import SingleImageDropzone from './SingleImageDropzone'
import api from '../services/api'

const COVER_COLORS = [
  '#f87171', '#fb923c', '#fbbf24', '#a3e635',
  '#34d399', '#22d3ee', '#60a5fa', '#a78bfa',
  '#f472b6', '#94a3b8', '#1e293b', '#ffffff',
  'linear-gradient(135deg, #f87171, #fb923c)',
  'linear-gradient(135deg, #fbbf24, #a3e635)',
  'linear-gradient(135deg, #34d399, #22d3ee)',
  'linear-gradient(135deg, #60a5fa, #a78bfa)',
  'linear-gradient(135deg, #f472b6, #fb923c)',
  'linear-gradient(135deg, #a78bfa, #60a5fa)',
  'linear-gradient(135deg, #1e293b, #475569)',
  'linear-gradient(135deg, #f87171, #a78bfa)',
]

export default function CoverImageModal({ pageId, workspaceId, onUpdated }) {
  const { isOpen, url, onClose } = useCoverImage()
  const [tab, setTab] = useState(0)
  const [file, setFile] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) {
      setFile(undefined)
      setTab(0)
    }
  }, [isOpen])

  const handleUpload = async () => {
    if (!file || !pageId) return
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      await api.post(`/workspaces/${workspaceId}/pages/${pageId}/cover`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      onUpdated?.()
      onClose()
    } catch (err) { console.error(err) }
    setSubmitting(false)
  }

  const handleSelectColor = async (color) => {
    if (!pageId) return
    setSubmitting(true)
    try {
      await api.patch(`/workspaces/${workspaceId}/pages/${pageId}`, { cover: color })
      onUpdated?.()
      onClose()
    } catch (err) { console.error(err) }
    setSubmitting(false)
  }

  return (
    <Dialog open={isOpen} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <Typography variant="h6" sx={{ fontSize: '1rem' }}>Imagen de portada</Typography>
        <IconButton size="small" onClick={onClose}><CloseIcon sx={{ fontSize: 18 }} /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 0 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab label="Subir" sx={{ fontSize: 13, minHeight: 36 }} />
          <Tab label="Colores" sx={{ fontSize: 13, minHeight: 36 }} />
        </Tabs>
        {tab === 0 && (
          <Box>
            <SingleImageDropzone value={file} onChange={setFile} disabled={submitting} />
            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <IconButton size="small" onClick={handleUpload} disabled={!file || submitting}
                sx={{ bgcolor: 'primary.main', color: 'white', '&:hover': { bgcolor: 'primary.dark' }, borderRadius: 1, px: 2, py: 0.5, fontSize: 13 }}>
                {submitting ? 'Subiendo...' : 'Subir'}
              </IconButton>
            </Box>
          </Box>
        )}
        {tab === 1 && (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
            {COVER_COLORS.map((color) => (
              <Box key={color} onClick={() => handleSelectColor(color)}
                sx={{
                  height: 56, borderRadius: 1, cursor: 'pointer', background: color,
                  border: '2px solid', borderColor: url === color ? 'primary.main' : 'divider',
                  transition: 'transform 0.15s, box-shadow 0.15s',
                  '&:hover': { transform: 'scale(1.05)', boxShadow: 2 },
                }} />
            ))}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  )
}
