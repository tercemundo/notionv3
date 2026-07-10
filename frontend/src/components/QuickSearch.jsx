import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Dialog, DialogTitle, DialogContent, TextField, List, ListItemButton,
  ListItemIcon, ListItemText, Typography, Box, Chip, Tabs, Tab, CircularProgress,
  IconButton
} from '@mui/material'
import { Close, Search, Verified as VerifiedIcon, SmartToy } from '@mui/icons-material'
import api from '../services/api'

export default function QuickSearch({ open, onClose, workspaceId }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState({ pages: [], blocks: [] })
  const [tab, setTab] = useState(0)
  const [loading, setLoading] = useState(false)
  const [aiAnswer, setAiAnswer] = useState('')
  const [aiSources, setAiSources] = useState([])
  const navigate = useNavigate()

  useEffect(() => {
    if (!query.trim() || tab === 1) {
      setResults({ pages: [], blocks: [] })
      return
    }
    const timer = setTimeout(async () => {
      try {
        const wsId = workspaceId || 1
        const pagesRes = await api.get(`/workspaces/${wsId}/search`, { params: { q: query } })
        const data = pagesRes.data
        setResults({ pages: (data.pages || []).slice(0, 10), blocks: (data.blocks || []).slice(0, 10) })
      } catch (err) {
        console.error(err)
        setResults({ pages: [], blocks: [] })
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [query, workspaceId, tab])

  const handleAiAsk = async () => {
    if (!query.trim()) return
    setLoading(true)
    setAiAnswer('')
    setAiSources([])
    try {
      const wsId = workspaceId || 1
      const res = await api.get(`/workspaces/${wsId}/ai-ask`, { params: { q: query } })
      setAiAnswer(res.data.answer || 'No se encontraron resultados.')
      setAiSources(res.data.sources || [])
    } catch (err) {
      setAiAnswer('Error al consultar la IA.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 1 && query.trim()) handleAiAsk()
  }, [tab, query])

  const handleSelect = (pageId) => {
    navigate(`/page/${pageId}`)
    onClose()
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
      PaperProps={{ sx: { borderRadius: 3, minHeight: 400 } }}>
      <DialogTitle sx={{ pb: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Search sx={{ color: 'text.secondary' }} />
        <TextField variant="standard" fullWidth placeholder="Buscar páginas, bloques..." autoFocus
          value={query} onChange={(e) => setQuery(e.target.value)}
          sx={{ '& input': { fontSize: 18 } }} />
        <IconButton size="small" onClick={onClose}><Close /></IconButton>
      </DialogTitle>
      <Tabs value={tab} onChange={(e, v) => setTab(v)} sx={{ px: 2 }}>
        <Tab label="Buscar" />
        <Tab label="Preguntar a la IA ✨" />
      </Tabs>
      <DialogContent>
        {tab === 0 && (
          <List>
            {results.pages.length > 0 && (
              <Typography variant="caption" sx={{ color: 'text.secondary', px: 1, mb: 0.5, display: 'block' }}>
                Páginas ({results.pages.length})
              </Typography>
            )}
            {results.pages.map(page => (
              <ListItemButton key={page.id} onClick={() => handleSelect(page.id)}
                sx={{ borderRadius: 1, mb: 0.5 }}>
                <ListItemIcon sx={{ minWidth: 32 }}>
                  <Typography variant="body2">{page.icon || '📄'}</Typography>
                </ListItemIcon>
                <ListItemText primary={page.title || 'Sin título'}
                  primaryTypographyProps={{ fontSize: 14 }} />
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  {page.verified && <VerifiedIcon sx={{ fontSize: 16, color: 'primary.main' }} />}
                  {page.is_wiki && <Chip label="Wiki" size="small" sx={{ fontSize: 10 }} />}
                </Box>
              </ListItemButton>
            ))}
            {results.blocks.length > 0 && (
              <Typography variant="caption" sx={{ color: 'text.secondary', px: 1, mt: 1, mb: 0.5, display: 'block' }}>
                Bloques ({results.blocks.length})
              </Typography>
            )}
            {results.blocks.map(block => (
              <ListItemButton key={`b-${block.id}`} onClick={() => handleSelect(block.page_id)}
                sx={{ borderRadius: 1, mb: 0.5 }}>
                <ListItemIcon sx={{ minWidth: 32 }}>
                  <Typography variant="body2">🔍</Typography>
                </ListItemIcon>
                <ListItemText primary={block.content.replace(/<[^>]*>/g, '').substring(0, 80) + '...'}
                  primaryTypographyProps={{ fontSize: 13, sx: { color: 'text.secondary' } }}
                  secondary={block.page_title || `Página #${block.page_id}`}
                  secondaryTypographyProps={{ fontSize: 11 }} />
              </ListItemButton>
            ))}
            {query && results.pages.length === 0 && results.blocks.length === 0 && (
              <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', py: 4 }}>
                No se encontraron resultados
              </Typography>
            )}
          </List>
        )}
        {tab === 1 && (
          <Box>
            {loading ? (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <CircularProgress size={32} />
                <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
                  Consultando la IA...
                </Typography>
              </Box>
            ) : (
              <>
                {aiAnswer && (
                  <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap', fontSize: 14, mb: 2 }}>
                    {aiAnswer}
                  </Typography>
                )}
                {aiSources.length > 0 && (
                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                      Fuentes:
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.5 }}>
                      {aiSources.map(srcId => (
                        <Chip key={srcId} label={`Página #${srcId}`} size="small" clickable
                          onClick={() => handleSelect(srcId)}
                          sx={{ fontSize: 11 }} />
                      ))}
                    </Box>
                  </Box>
                )}
                {!aiAnswer && !loading && (
                  <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', py: 4 }}>
                    Escribe una pregunta y presiona Enter
                  </Typography>
                )}
              </>
            )}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  )
}
