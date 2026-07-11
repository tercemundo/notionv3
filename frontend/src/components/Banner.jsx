import { useState } from 'react'
import { Box, Typography, Button } from '@mui/material'
import api from '../services/api'
import ConfirmModal from './ConfirmModal'

export default function Banner({ pageId, workspaceId, onRestore, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleRestore = async () => {
    setLoading(true)
    try {
      await api.post(`/workspaces/${workspaceId}/pages/trash/${pageId}/restore`)
      onRestore?.()
    } catch (err) { console.error(err) }
    setLoading(false)
  }

  const handlePermanentDelete = async () => {
    setLoading(true)
    try {
      await api.delete(`/workspaces/${workspaceId}/pages/trash/${pageId}`)
      onDelete?.()
    } catch (err) { console.error(err) }
    setLoading(false)
  }

  return (
    <>
      <Box sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5,
        bgcolor: 'error.main', color: 'white', px: 2, py: 1, width: '100%'
      }}>
        <Typography variant="body2">
          Esta página está en la <strong>Papelera.</strong>
        </Typography>
        <Button
          size="small"
          onClick={handleRestore}
          disabled={loading}
          sx={{
            color: 'white', borderColor: 'white', textTransform: 'none',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.15)', borderColor: 'white' }
          }}
          variant="outlined"
        >
          Restaurar página
        </Button>
        <Button
          size="small"
          onClick={() => setConfirmDelete(true)}
          disabled={loading}
          sx={{
            color: 'white', borderColor: 'white', textTransform: 'none',
            '&:hover': { bgcolor: 'rgba(255,255,255,0.15)', borderColor: 'white' }
          }}
          variant="outlined"
        >
          Eliminar forever
        </Button>
      </Box>
      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handlePermanentDelete}
        title="Eliminar permanentemente"
        message="Esta acción no se puede deshacer. La página será eliminada permanentemente."
        confirmText="Eliminar"
      />
    </>
  )
}
