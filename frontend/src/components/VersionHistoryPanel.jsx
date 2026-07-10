import { useState, useEffect } from 'react'
import {
  Box, Typography, IconButton, Drawer, List, ListItemButton,
  ListItemText, Button, Divider, Chip, CircularProgress
} from '@mui/material'
import { Close, RestoreOutlined, History } from '@mui/icons-material'
import api from '../services/api'

export default function VersionHistoryPanel({ pageId, open, onClose, onRestore, workspaceId }) {
  const [versions, setVersions] = useState([])
  const [loading, setLoading] = useState(false)

  const loadVersions = async () => {
    if (!pageId) return
    try {
      setLoading(true)
      const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
      const res = await api.get(`/workspaces/${wsId}/pages/${pageId}/versions`)
      setVersions(res.data)
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }

  useEffect(() => {
    if (open) loadVersions()
  }, [open, pageId])

  const handleRestore = async (versionId) => {
    try {
      const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
      await api.post(`/workspaces/${wsId}/pages/${pageId}/versions/${versionId}/restore`)
      if (onRestore) onRestore()
      onClose()
    } catch (err) { console.error(err) }
  }

  return (
    <Drawer anchor="right" open={open} onClose={onClose}
      PaperProps={{ sx: { width: 300, p: 2 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <History sx={{ fontSize: 20 }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Historial</Typography>
        </Box>
        <IconButton size="small" onClick={onClose}><Close sx={{ fontSize: 18 }} /></IconButton>
      </Box>
      <Divider />
      {loading ? (
        <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={24} /></Box>
      ) : versions.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', py: 4 }}>
          Sin versiones guardadas
        </Typography>
      ) : (
        <List sx={{ flex: 1, overflow: 'auto' }}>
          {versions.map(v => (
            <ListItemButton key={v.id} dense sx={{ borderRadius: 1, mb: 0.5, flexDirection: 'column', alignItems: 'flex-start' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ fontSize: 13, fontWeight: 500 }}>
                  {v.title}
                </Typography>
                <Button size="small" startIcon={<RestoreOutlined sx={{ fontSize: 14 }} />}
                  onClick={() => handleRestore(v.id)}
                  sx={{ fontSize: 11, textTransform: 'none', minWidth: 'auto' }}>
                  Restaurar
                </Button>
              </Box>
              <Box sx={{ display: 'flex', gap: 0.5, mt: 0.25, alignItems: 'center' }}>
                <Chip label={v.created_by_name || 'Desconocido'} size="small" sx={{ fontSize: 10, height: 20 }} />
                <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: 10 }}>
                  {new Date(v.created_at).toLocaleString()}
                </Typography>
              </Box>
            </ListItemButton>
          ))}
        </List>
      )}
    </Drawer>
  )
}
