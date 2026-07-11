import { useState } from 'react'
import { Box, IconButton, Tooltip, Typography } from '@mui/material'
import { Menu as MenuIcon, StarBorder as StarIcon, Star as StarFilledIcon, Public as PublicIcon, MoreVert as MoreIcon, CenterFocusStrong as FocusIcon } from '@mui/icons-material'
import Title from './Title'
import PublishPopover from './PublishPopover'
import PageMenu from './PageMenu'
import IconPicker from './IconPicker'
import api from '../services/api'

export default function Navbar({ page, workspaceId, sidebarOpen, onToggleSidebar, onUpdated, onDelete, userRole, onToggleSmallText, onToggleFullWidth, onToggleToc, focusMode, onToggleFocusMode }) {
  const [publishAnchor, setPublishAnchor] = useState(null)
  const [menuAnchor, setMenuAnchor] = useState(null)

  const isFavorite = page?.is_favorite
  const isPublished = !!page?.public_id
  const isArchived = page?.is_archived
  const disabled = userRole === 'viewer' || isArchived

  const handleToggleFavorite = async () => {
    if (!page) return
    try {
      await api.patch(`/workspaces/${workspaceId}/pages/${page.id}`, { is_favorite: !isFavorite })
      onUpdated?.()
    } catch (err) { console.error(err) }
  }

  const handleIconChange = async (icon) => {
    if (!page) return
    try {
      await api.patch(`/workspaces/${workspaceId}/pages/${page.id}`, { icon })
      onUpdated?.()
    } catch (err) { console.error(err) }
  }

  if (!page) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', borderBottom: 1, borderColor: 'divider',
        bgcolor: 'background.paper', minHeight: 44, px: 1 }}>
        <IconButton size="small" onClick={onToggleSidebar}>
          <MenuIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Box>
    )
  }

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', borderBottom: 1, borderColor: 'divider',
      bgcolor: 'background.paper', minHeight: 44, px: 1, gap: 0.5 }}>
      {!sidebarOpen && (
        <IconButton size="small" onClick={onToggleSidebar} sx={{ mr: 0.5 }}>
          <MenuIcon sx={{ fontSize: 18 }} />
        </IconButton>
      )}

      {!disabled ? (
        <IconPicker value={page.icon} onChange={handleIconChange}>
          <IconButton size="small" sx={{ fontSize: 18, width: 28, height: 28 }}>
            {page.icon || '📄'}
          </IconButton>
        </IconPicker>
      ) : (
        <Typography sx={{ fontSize: 18, mx: 0.5 }}>{page.icon || '📄'}</Typography>
      )}

      <Box sx={{ flex: 1, minWidth: 0, mx: 0.5 }}>
        <Title pageId={page.id} workspaceId={workspaceId} initialValue={page.title}
          onUpdated={onUpdated} disabled={disabled} />
      </Box>

      {!disabled && (
        <>
          <Tooltip title={isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}>
            <IconButton size="small" onClick={handleToggleFavorite}>
              {isFavorite
                ? <StarFilledIcon sx={{ fontSize: 18, color: 'warning.main' }} />
                : <StarIcon sx={{ fontSize: 18, color: 'text.secondary' }} />}
            </IconButton>
          </Tooltip>

          <Tooltip title="Publicar">
            <IconButton size="small" onClick={(e) => setPublishAnchor(e.currentTarget)}
              sx={{ color: isPublished ? 'success.main' : 'text.secondary' }}>
              <PublicIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          <PublishPopover anchorEl={publishAnchor} open={!!publishAnchor}
            onClose={() => setPublishAnchor(null)} page={page}
            workspaceId={workspaceId} onUpdated={onUpdated} />

          <Tooltip title={focusMode ? 'Salir del modo enfoque' : 'Modo enfoque'}>
            <IconButton size="small" onClick={onToggleFocusMode}
              sx={{ color: focusMode ? 'primary.main' : 'text.secondary' }}>
              <FocusIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          <Tooltip title="Menú de página">
            <IconButton size="small" onClick={(e) => setMenuAnchor(e.currentTarget)}>
              <MoreIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          <PageMenu anchorEl={menuAnchor} open={!!menuAnchor}
            onClose={() => setMenuAnchor(null)} page={page}
            onDelete={onDelete} onToggleSmallText={onToggleSmallText}
            onToggleFullWidth={onToggleFullWidth} onToggleToc={onToggleToc} />
        </>
      )}
    </Box>
  )
}
