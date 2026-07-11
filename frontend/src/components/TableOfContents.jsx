import { useState, useEffect, useCallback } from 'react'
import { Box, Typography, Paper, IconButton, Tooltip } from '@mui/material'
import { Close as CloseIcon } from '@mui/icons-material'

export default function TableOfContents({ blocks, onClose }) {
  const [headings, setHeadings] = useState([])
  const [activeId, setActiveId] = useState('')

  useEffect(() => {
    if (!blocks) return
    const items = blocks
      .filter(b => b.type?.startsWith('heading'))
      .map((b, i) => {
        const level = parseInt(b.type.replace('heading', '')) || 1
        const text = (b.content || '').replace(/<[^>]+>/g, '').trim()
        const id = `heading-${b.id || i}`
        return { id, level, text, blockId: b.id }
      })
    setHeadings(items)
  }, [blocks])

  const handleClick = useCallback((id) => {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  useEffect(() => {
    if (headings.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id)
            break
          }
        }
      },
      { rootMargin: '-80px 0px -80% 0px', threshold: 0 }
    )
    headings.forEach(h => {
      const el = document.getElementById(h.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [headings])

  if (headings.length === 0) return null

  return (
    <Paper elevation={2} sx={{
      position: 'fixed', right: 16, top: 80, width: 220, maxHeight: 'calc(100vh - 120px)',
      overflow: 'auto', zIndex: 1200, p: 1.5, borderRadius: 1,
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Tabla de contenidos</Typography>
        <IconButton size="small" onClick={onClose}><CloseIcon sx={{ fontSize: 16 }} /></IconButton>
      </Box>
      <Box component="nav">
        {headings.map((h) => (
          <Box key={h.id} onClick={() => handleClick(h.id)} sx={{
            pl: (h.level - 1) * 1.5, py: 0.25, cursor: 'pointer',
            borderLeft: activeId === h.id ? '2px solid' : '2px solid transparent',
            borderColor: activeId === h.id ? 'primary.main' : 'transparent',
            bgcolor: activeId === h.id ? 'action.selected' : 'transparent',
            '&:hover': { bgcolor: 'action.hover' },
            transition: 'all 0.15s',
          }}>
            <Typography variant="caption" sx={{
              color: activeId === h.id ? 'primary.main' : 'text.secondary',
              fontWeight: activeId === h.id ? 600 : 400,
              display: 'block', lineHeight: 1.4,
            }}>
              {h.text || 'Sin título'}
            </Typography>
          </Box>
        ))}
      </Box>
    </Paper>
  )
}
