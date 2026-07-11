import { useState, useEffect, useCallback } from 'react'
import {
  Box, Typography, TextField, List, ListItem, ListItemText, ListItemIcon,
  IconButton, InputAdornment, CircularProgress, Tooltip
} from '@mui/material'
import { Search as SearchIcon, Undo as RestoreIcon, DeleteForever as PermanentDeleteIcon, Coffee as EmptyIcon } from '@mui/icons-material'
import api from '../services/api'
import ConfirmModal from './ConfirmModal'

export default function TrashBox({ workspaceId, onSelectPage, onRefresh }) {
  const [pages, setPages] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [emptyConfirm, setEmptyConfirm] = useState(false)

  const loadTrash = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get(`/workspaces/${workspaceId}/pages/trash/list`)
      setPages(res.data || [])
    } catch (err) { console.error(err) }
    setLoading(false)
  }, [workspaceId])

  useEffect(() => { loadTrash() }, [loadTrash])

  const filtered = pages.filter(p =>
    (p.title || '').toLowerCase().includes(search.toLowerCase())
  )

  const handleRestore = async (e, pageId) => {
    e.stopPropagation()
    try {
      await api.post(`/workspaces/${workspaceId}/pages/trash/${pageId}/restore`)
      loadTrash()
      onRefresh?.()
    } catch (err) { console.error(err) }
  }

  const handlePermanentDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`/workspaces/${workspaceId}/pages/trash/${deleteTarget}`)
      setDeleteTarget(null)
      loadTrash()
      onRefresh?.()
    } catch (err) { console.error(err) }
  }

  const handleEmptyTrash = async () => {
    try {
      await api.delete(`/workspaces/${workspaceId}/pages/trash/all`)
      setEmptyConfirm(false)
      loadTrash()
      onRefresh?.()
    } catch (err) { console.error(err) }
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
        <CircularProgress size={24} />
      </Box>
    )
  }

  return (
    <Box sx={{ width: 300, maxHeight: '50vh', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ px: 2, pt: 1.5, pb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
        <TextField
          size="small"
          placeholder="Buscar en papelera..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          fullWidth
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
              </InputAdornment>
            ),
          }}
          sx={{ '& .MuiInputBase-input': { fontSize: 13, py: 0.5 } }}
        />
        {pages.length > 0 && (
          <Tooltip title="Vaciar papelera">
            <IconButton size="small" onClick={() => setEmptyConfirm(true)} color="error">
              <PermanentDeleteIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {filtered.length === 0 ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 4, px: 2 }}>
          <EmptyIcon sx={{ fontSize: 32, color: 'text.disabled', mb: 1 }} />
          <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>
            {pages.length === 0 ? 'La papelera está vacía' : 'No se encontraron resultados'}
          </Typography>
        </Box>
      ) : (
        <List dense sx={{ flex: 1, overflow: 'auto', pt: 0 }}>
          {filtered.map(page => (
            <ListItem
              key={page.id}
              onClick={() => onSelectPage?.(page.id)}
              sx={{ px: 2, py: 0.25, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
              secondaryAction={
                <Box sx={{ display: 'flex', gap: 0.25 }}>
                  <Tooltip title="Restaurar">
                    <IconButton size="small" onClick={(e) => handleRestore(e, page.id)}>
                      <RestoreIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Eliminar permanentemente">
                    <IconButton size="small" onClick={(e) => { e.stopPropagation(); setDeleteTarget(page.id) }}>
                      <PermanentDeleteIcon sx={{ fontSize: 16, color: 'error.main' }} />
                    </IconButton>
                  </Tooltip>
                </Box>
              }
            >
              <ListItemIcon sx={{ minWidth: 28 }}>
                <Typography variant="body2" sx={{ fontSize: 15 }}>{page.icon || '📄'}</Typography>
              </ListItemIcon>
              <ListItemText
                primary={page.title || 'Sin título'}
                primaryTypographyProps={{ noWrap: true, sx: { fontSize: 13 } }}
              />
            </ListItem>
          ))}
        </List>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handlePermanentDelete}
        title="Eliminar permanentemente"
        message="Esta acción no se puede deshacer. La página será eliminada permanentemente."
        confirmText="Eliminar"
      />
      <ConfirmModal
        open={emptyConfirm}
        onClose={() => setEmptyConfirm(false)}
        onConfirm={handleEmptyTrash}
        title="Vaciar papelera"
        message={`Se eliminarán permanentemente ${pages.length} página(s). Esta acción no se puede deshacer.`}
        confirmText="Vaciar"
      />
    </Box>
  )
}
