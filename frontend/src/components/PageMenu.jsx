import { Menu, MenuItem, ListItemIcon, ListItemText, Divider, Typography, Box } from '@mui/material'
import { TextFields as SmallTextIcon, WidthFull as FullWidthIcon, TableChart as TocIcon, DeleteOutline as TrashIcon } from '@mui/icons-material'
import useWordCount from '../hooks/useWordCount'

export default function PageMenu({ anchorEl, open, onClose, page, onDelete, onToggleSmallText, onToggleFullWidth, onToggleToc }) {
  const { wordCount, charCount } = useWordCount()

  if (!page) return null

  return (
    <Menu anchorEl={anchorEl} open={open} onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
      <MenuItem onClick={() => { onToggleSmallText?.(); onClose() }}>
        <ListItemIcon><SmallTextIcon sx={{ fontSize: 18 }} /></ListItemIcon>
        <ListItemText>Texto pequeño</ListItemText>
        {page.small_text && <Typography variant="caption" color="primary">ON</Typography>}
      </MenuItem>
      <MenuItem onClick={() => { onToggleFullWidth?.(); onClose() }}>
        <ListItemIcon><FullWidthIcon sx={{ fontSize: 18 }} /></ListItemIcon>
        <ListItemText>Ancho completo</ListItemText>
        {page.full_width && <Typography variant="caption" color="primary">ON</Typography>}
      </MenuItem>
      <MenuItem onClick={() => { onToggleToc?.(); onClose() }}>
        <ListItemIcon><TocIcon sx={{ fontSize: 18 }} /></ListItemIcon>
        <ListItemText>Tabla de contenidos</ListItemText>
      </MenuItem>
      <Divider />
      <Box sx={{ px: 2, py: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Palabras: {wordCount.toLocaleString()} · Caracteres: {charCount.toLocaleString()}
        </Typography>
        <br />
        <Typography variant="caption" color="text.secondary">
          Creado: {page.created_at ? new Date(page.created_at).toLocaleDateString() : '—'}
        </Typography>
        <br />
        <Typography variant="caption" color="text.secondary">
          Editado: {page.updated_at ? new Date(page.updated_at).toLocaleDateString() : '—'}
        </Typography>
      </Box>
      <Divider />
      <MenuItem onClick={() => { onDelete?.(); onClose() }} sx={{ color: 'error.main' }}>
        <ListItemIcon><TrashIcon sx={{ fontSize: 18, color: 'error.main' }} /></ListItemIcon>
        <ListItemText>Mover a papelera</ListItemText>
      </MenuItem>
    </Menu>
  )
}
