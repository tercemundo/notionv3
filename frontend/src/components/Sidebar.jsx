import { useState, useEffect, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, IconButton, Collapse, TextField, Dialog, DialogTitle,
  DialogContent, DialogActions, Button, ListItemButton,
  ListItemText, ListItemIcon, Divider, Tooltip, Menu, MenuItem, Popover
} from '@mui/material'
import {
  Star as StarIcon, StarBorder as StarBorderIcon, ExpandMore, ChevronRight,
  Add, Logout, DarkMode, LightMode, Verified as VerifiedIcon,
  Group as GroupIcon, PushPin, Search as SearchIcon, Home as HomeIcon,
  Delete as TrashIcon, Settings as SettingsIcon, MoreHoriz, Lock as LockIcon
} from '@mui/icons-material'
import { DndContext, closestCenter, MouseSensor, TouchSensor, useSensor, useSensors, useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import api from '../services/api'
import ColorModeContext from '../theme/ColorModeContext'
import NotificationBell from './NotificationBell'
import TwoFactorSetup from './TwoFactorSetup'
import TrashBox from './TrashBox'
import IconPicker from './IconPicker'

function SortablePageItem({ page, onSelect, selectedId, onToggleFavorite, onRename, onMovePage, depth, userRole, onDelete, onIconChange }) {
  const [menuAnchor, setMenuAnchor] = useState(null)
  const [ctxMenu, setCtxMenu] = useState(null)
  const [open, setOpen] = useState(depth < 2)
  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(page.title || '')
  const navigate = useNavigate()

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: page.id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    paddingLeft: 8 + depth * 16,
  }

  const hasChildren = page.children && page.children.length > 0

  const handleDoubleClick = () => {
    if (userRole === 'viewer') return
    setEditing(true)
    setEditTitle(page.title || '')
  }

  const handleRenameSubmit = async () => {
    if (editTitle.trim() && editTitle !== page.title) {
      try {
        const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
        await api.patch(`/workspaces/${wsId}/pages/${page.id}`, { title: editTitle.trim() })
        onRename()
      } catch (err) { console.error(err) }
    }
    setEditing(false)
  }

  const handleCtxMenu = (e) => {
    e.preventDefault()
    setCtxMenu({ mouseX: e.clientX, mouseY: e.clientY })
  }

  const closeCtxMenu = () => setCtxMenu(null)

  const isSelected = selectedId === page.id

  return (
    <Box ref={setNodeRef} style={style} onContextMenu={handleCtxMenu}>
      <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 28,
        borderRadius: 1, bgcolor: isSelected ? 'action.selected' : 'transparent',
        '&:hover': { bgcolor: isSelected ? 'action.selected' : 'action.hover' } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0 }}
          onClick={() => onSelect(page.id)}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, mr: 0.5, flexShrink: 0 }}>
            {userRole !== 'viewer' && (
              <IconButton size="small" {...attributes} {...listeners}
                sx={{ touchAction: 'none', cursor: 'grab', opacity: 0.3, '&:hover': { opacity: 0.6 },
                  width: 20, height: 20, p: 0 }}>
                <Typography variant="body2" sx={{ fontSize: 14, lineHeight: 1, color: 'text.secondary' }}>⠿</Typography>
              </IconButton>
            )}
            {hasChildren ? (
              <IconButton size="small" onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
                sx={{ width: 20, height: 20, p: 0 }}>
                {open ? <ExpandMore sx={{ fontSize: 16 }} /> : <ChevronRight sx={{ fontSize: 16 }} />}
              </IconButton>
            ) : <Box sx={{ width: 20 }} />}
          </Box>
          <Typography variant="body2" sx={{ mr: 0.5, flexShrink: 0, fontSize: 15, lineHeight: '20px' }}>
            {userRole !== 'viewer' ? (
              <IconPicker value={page.icon} onChange={(icon) => onIconChange?.(page.id, icon)}>
                <span>{page.icon || '📄'}</span>
              </IconPicker>
            ) : (page.icon || '📄')}
          </Typography>
          {editing ? (
            <TextField size="small" variant="standard" value={editTitle}
              autoFocus fullWidth
              onChange={(e) => setEditTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRenameSubmit()
                if (e.key === 'Escape') setEditing(false)
              }}
              onBlur={handleRenameSubmit}
              sx={{ '& input': { fontSize: 14, py: 0 } }}
            />
          ) : (
            <Typography variant="body2" noWrap sx={{ fontSize: 14, cursor: 'text',
              color: isSelected ? 'text.primary' : 'text.secondary', flex: 1, minWidth: 0,
              '&:hover': {} }}
              onDoubleClick={handleDoubleClick}>
              {page.title || 'Sin título'}
            </Typography>
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0, mr: 0.5 }}>
          {page.verified && <VerifiedIcon sx={{ fontSize: 13, color: 'primary.main' }} />}
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); onToggleFavorite(page.id) }}
            sx={{ width: 22, height: 22, p: 0 }}>
            {page.is_favorite ? <StarIcon sx={{ fontSize: 14, color: '#e8c547' }} /> :
              <StarBorderIcon sx={{ fontSize: 14, color: 'text.disabled' }} />}
          </IconButton>
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); setMenuAnchor(e.currentTarget) }}
            sx={{ width: 22, height: 22, p: 0, opacity: 0, '.group:hover &': { opacity: 1 } }}>
            <MoreHoriz sx={{ fontSize: 14 }} />
          </IconButton>
          <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}
            transformOrigin={{ horizontal: 'right', vertical: 'top' }}
            anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}>
            <MenuItem onClick={() => { setMenuAnchor(null); onDelete(page.id) }}>
              <ListItemIcon><TrashIcon sx={{ fontSize: 18 }} /></ListItemIcon>
              <ListItemText>Mover a papelera</ListItemText>
            </MenuItem>
          </Menu>
          <Menu open={ctxMenu !== null} onClose={closeCtxMenu}
            anchorReference="anchorPosition"
            anchorPosition={ctxMenu !== null ? { top: ctxMenu.mouseY, left: ctxMenu.mouseX } : undefined}>
            <MenuItem onClick={() => { closeCtxMenu(); onDelete(page.id) }} sx={{ color: 'error.main' }}>
              <ListItemIcon><TrashIcon sx={{ fontSize: 18 }} /></ListItemIcon>
              <ListItemText>Mover a papelera</ListItemText>
            </MenuItem>
          </Menu>
        </Box>
      </Box>
      <Collapse in={open}>
        {hasChildren && page.children.map((child) => (
          <SortablePageItem key={child.id} page={child} onSelect={onSelect}
            selectedId={selectedId} onToggleFavorite={onToggleFavorite}
            onRename={onRename} onMovePage={onMovePage} depth={depth + 1}
            userRole={userRole} />
        ))}
      </Collapse>
    </Box>
  )
}

function SectionGroup({ groupKey, group, isCollapsed, onToggle, onSelect, selectedId, onToggleFavorite, onPageUpdated, userRole, onDelete, onIconChange }) {
  const { setNodeRef, isOver } = useDroppable({ id: `section-root-${groupKey}` })
  return (
    <Box sx={{ mb: 0.5 }}>
      <Box ref={setNodeRef}
        sx={{
          px: 0.5, display: 'flex', alignItems: 'center', gap: 0.25, cursor: 'pointer',
          borderRadius: 1, minHeight: 28,
          bgcolor: isOver ? 'action.selected' : 'transparent',
          outline: isOver ? '2px dashed' : 'none',
          outlineColor: isOver ? 'primary.main' : 'transparent',
        }}
        onClick={onToggle}>
        <IconButton size="small" sx={{ width: 20, height: 20, p: 0 }}>
          {isCollapsed ? <ChevronRight sx={{ fontSize: 16, color: 'text.disabled' }} /> :
            <ExpandMore sx={{ fontSize: 16, color: 'text.disabled' }} />}
        </IconButton>
        <Typography variant="body2" sx={{ fontSize: 14, lineHeight: '20px', mx: 0.25 }}>
          {group.icon || (groupKey === 'general' ? '📄' : '👥')}
        </Typography>
        <Typography variant="body2" noWrap sx={{ fontSize: 13, fontWeight: 500, flex: 1, color: 'text.secondary' }}>
          {group.name || 'General'}
        </Typography>
      </Box>
      <Collapse in={!isCollapsed}>
        <SortableContext items={group.pages?.map(p => p.id) || []} strategy={verticalListSortingStrategy}>
          {group.pages?.map(page => (
            <SortablePageItem key={page.id} page={page} onSelect={onSelect}
              selectedId={selectedId} onToggleFavorite={onToggleFavorite}
              onRename={onPageUpdated} onMovePage={onPageUpdated} depth={0}
              userRole={userRole} onDelete={onDelete} onIconChange={onIconChange} />
          )) || null}
        </SortableContext>
      </Collapse>
    </Box>
  )
}

export default function Sidebar({ pages, onSelectPage, selectedPageId, onPageUpdated, user, onLogout, userRole }) {
  const [teamspaces, setTeamspaces] = useState([])
  const [tsDialog, setTsDialog] = useState(false)
  const [tsName, setTsName] = useState('')
  const [twoFactorDialog, setTwoFactorDialog] = useState(false)
  const [localPages, setLocalPages] = useState(pages)
  const [collapsedSections, setCollapsedSections] = useState({})
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [trashAnchor, setTrashAnchor] = useState(null)
  const navigate = useNavigate()
  const colorMode = useContext(ColorModeContext)

  const [pinnedIds, setPinnedIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pinnedPages') || '[]') }
    catch { return [] }
  })

  const togglePin = (pageId) => {
    setPinnedIds(prev => {
      const next = prev.includes(pageId) ? prev.filter(id => id !== pageId) : [...prev, pageId]
      localStorage.setItem('pinnedPages', JSON.stringify(next))
      return next
    })
  }

  const toggleSection = (key) => {
    setCollapsedSections(prev => ({ ...prev, [key]: !prev[key] }))
  }

  const mouseSensor = useSensor(MouseSensor, { activationConstraint: { distance: 8 } })
  const touchSensor = useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } })
  const sensors = useSensors(mouseSensor, touchSensor)

  useEffect(() => { setLocalPages(pages) }, [pages])

  useEffect(() => {
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    api.get(`/workspaces/${wsId}/teamspaces`).then(res => setTeamspaces(res.data)).catch(() => {})
  }, [])

  const handleDragEnd = async (event) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      const overStr = String(over.id)
      if (overStr.startsWith('section-root-')) {
        await api.patch(`/workspaces/${wsId}/pages/${active.id}`, { parent_id: null })
      } else {
        const targetId = typeof over.id === 'number' ? over.id : parseInt(over.id)
        if (isNaN(targetId)) return
        await api.patch(`/workspaces/${wsId}/pages/${active.id}`, { parent_id: targetId })
      }
      onPageUpdated()
    } catch (err) { console.error(err) }
  }

  const toggleFavorite = async (pageId) => {
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    const page = localPages.flatMap(p => [p, ...(p.children || [])]).find(p => p.id === pageId)
    if (!page) return
    try {
      await api.patch(`/workspaces/${wsId}/pages/${pageId}`, { is_favorite: !page.is_favorite })
      onPageUpdated()
    } catch (err) { console.error(err) }
  }

  const handleCreateTeamspace = async () => {
    if (!tsName.trim()) return
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      await api.post(`/workspaces/${wsId}/teamspaces`, { name: tsName })
      const res = await api.get(`/workspaces/${wsId}/teamspaces`)
      setTeamspaces(res.data)
      setTsDialog(false)
      setTsName('')
    } catch (err) { console.error(err) }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      await api.delete(`/workspaces/${wsId}/pages/${deleteTarget}`)
      setDeleteTarget(null)
      onPageUpdated()
    } catch (err) { console.error('Failed to archive page:', err.response?.data || err.message) }
  }

  const groupedPages = (teamspaces.length > 0) ? (() => {
    const groups = { general: { name: 'Privado', icon: '📄', pages: [] } }
    teamspaces.forEach(ts => { groups[ts.id] = { ...ts, pages: [] } })
    localPages.forEach(p => {
      if (p.teamspace_id && groups[p.teamspace_id]) groups[p.teamspace_id].pages.push(p)
      else groups['general'].pages.push(p)
    })
    return groups
  })() : { general: { name: 'Pages', icon: '📄', pages: localPages } }

  const favorites = localPages.filter(p => p.is_favorite)
  const pinnedPages = localPages.filter(p => pinnedIds.includes(p.id))

  const handleCreatePage = async () => {
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      const res = await api.post(`/workspaces/${wsId}/pages`, { title: "Nueva página" })
      onSelectPage(res.data.id)
      onPageUpdated()
    } catch (err) {
      console.error('Failed to create page:', err.response?.data || err.message)
    }
  }

  const handleIconChange = async (pageId, icon) => {
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      await api.patch(`/workspaces/${wsId}/pages/${pageId}`, { icon })
      onPageUpdated()
    } catch (err) { console.error(err) }
  }

  return (
    <Box sx={{ width: 260, height: '100vh', display: 'flex', flexDirection: 'column',
      borderRight: 1, borderColor: 'divider', bgcolor: 'background.default',
      userSelect: 'none', overflow: 'hidden' }}>
      {/* Workspace header */}
      <Box sx={{ px: 1.5, pt: 1.5, pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        minHeight: 44 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, minWidth: 0,
          borderRadius: 1, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' }, px: 0.75, py: 0.5 }}>
          <Typography variant="body2" sx={{ fontSize: 16, lineHeight: '20px' }}>
            {user?.avatar_url ? (
              <Box component="img" src={user.avatar_url} sx={{ width: 20, height: 20, borderRadius: '4px' }} />
            ) : '🏠'}
          </Typography>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: 14, flex: 1 }}>
            {user?.name || 'Workspace'}
          </Typography>
          <ExpandMore sx={{ fontSize: 16, color: 'text.secondary', flexShrink: 0 }} />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
          <NotificationBell />
          <Tooltip title={colorMode.mode === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}>
            <IconButton size="small" onClick={colorMode.toggleColorMode}
              sx={{ width: 26, height: 26 }}>
              {colorMode.mode === 'dark' ? <LightMode sx={{ fontSize: 16 }} /> : <DarkMode sx={{ fontSize: 16 }} />}
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Search */}
      <Box sx={{ px: 1.5, pb: 1 }}>
        <Box onClick={() => navigate('/search')}
          sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.75,
            borderRadius: 1.5, bgcolor: 'action.hover', cursor: 'text',
            border: '1px solid', borderColor: 'divider' }}>
          <SearchIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Typography variant="body2" sx={{ color: 'text.disabled', fontSize: 13, flex: 1 }}>
            Buscar
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: 11,
            border: 1, borderColor: 'divider', borderRadius: 0.5, px: 0.5, lineHeight: '16px' }}>
            ⌘K
          </Typography>
        </Box>
      </Box>

      {/* Quick links */}
      <Box sx={{ px: 1 }}>
        <ListItemButton dense onClick={() => navigate('/')}
          sx={{ borderRadius: 1, py: 0.5, minHeight: 30 }}>
          <ListItemIcon sx={{ minWidth: 24 }}>
            <HomeIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
          </ListItemIcon>
          <ListItemText primary="Inicio"
            primaryTypographyProps={{ sx: { fontSize: 14, color: 'text.secondary' } }} />
        </ListItemButton>
        <ListItemButton dense onClick={() => navigate('/search')}
          sx={{ borderRadius: 1, py: 0.5, minHeight: 30 }}>
          <ListItemIcon sx={{ minWidth: 24 }}>
            <SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
          </ListItemIcon>
          <ListItemText primary="Buscar"
            primaryTypographyProps={{ sx: { fontSize: 14, color: 'text.secondary' } }} />
        </ListItemButton>
      </Box>

      <Divider sx={{ mx: 1.5, my: 0.75 }} />

      {/* Favorites */}
      {favorites.length > 0 && (
        <Box>
          <Box sx={{ px: 1.5, display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
            <IconButton size="small" sx={{ width: 20, height: 20, p: 0 }}>
              <ExpandMore sx={{ fontSize: 16, color: 'text.disabled' }} />
            </IconButton>
            <Typography variant="caption" sx={{ fontSize: 11, fontWeight: 600, color: 'text.disabled', letterSpacing: '0.5px' }}>
              FAVORITOS
            </Typography>
          </Box>
          {favorites.map(fav => (
            <Box key={fav.id} sx={{ px: 1 }}>
              <ListItemButton dense selected={selectedPageId === fav.id}
                onClick={() => onSelectPage(fav.id)}
                sx={{ borderRadius: 1, py: 0.25, minHeight: 28, pl: 3.5 }}>
                <Typography variant="body2" sx={{ mr: 1, fontSize: 14, lineHeight: '20px' }}>{fav.icon || '📄'}</Typography>
                <ListItemText primary={fav.title || 'Sin título'}
                  primaryTypographyProps={{ noWrap: true, sx: { fontSize: 14 } }} />
              </ListItemButton>
            </Box>
          ))}
        </Box>
      )}

      {/* Pinned */}
      {pinnedPages.length > 0 && (
        <Box sx={{ mt: 0.5 }}>
          <Box sx={{ px: 1.5, display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
            <IconButton size="small" sx={{ width: 20, height: 20, p: 0 }}>
              <ExpandMore sx={{ fontSize: 16, color: 'text.disabled' }} />
            </IconButton>
            <Typography variant="caption" sx={{ fontSize: 11, fontWeight: 600, color: 'text.disabled', letterSpacing: '0.5px' }}>
              FIJADOS
            </Typography>
          </Box>
          {pinnedPages.map(p => (
            <Box key={p.id} sx={{ px: 1 }}>
              <ListItemButton dense selected={selectedPageId === p.id}
                onClick={() => onSelectPage(p.id)}
                sx={{ borderRadius: 1, py: 0.25, minHeight: 28, pl: 3.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontSize: 14, lineHeight: '20px' }}>{p.icon || '📄'}</Typography>
                  <Typography variant="body2" noWrap sx={{ fontSize: 14, flex: 1 }}>{p.title || 'Sin título'}</Typography>
                </Box>
                <IconButton size="small" onClick={(e) => { e.stopPropagation(); togglePin(p.id) }}
                  sx={{ width: 22, height: 22, p: 0 }}>
                  <PushPin sx={{ fontSize: 14 }} />
                </IconButton>
              </ListItemButton>
            </Box>
          ))}
        </Box>
      )}

      {/* Pages organized by teamspace */}
      <Box sx={{ flex: 1, overflow: 'auto', px: 1, py: 0.5 }}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          {Object.entries(groupedPages).map(([key, group]) => (
            <SectionGroup key={key} groupKey={key} group={group}
              isCollapsed={collapsedSections[key]}
              onToggle={() => toggleSection(key)}
              onSelect={onSelectPage} selectedId={selectedPageId}
              onToggleFavorite={toggleFavorite} onPageUpdated={onPageUpdated}
              userRole={userRole} onDelete={setDeleteTarget} onIconChange={handleIconChange} />
          ))}
        </DndContext>
      </Box>

      <Divider />

      {/* Bottom actions */}
      <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
        {userRole !== 'viewer' && (
          <ListItemButton dense onClick={handleCreatePage}
            sx={{ borderRadius: 1, py: 0.5, minHeight: 32 }}>
            <ListItemIcon sx={{ minWidth: 24 }}>
              <Add sx={{ fontSize: 18, color: 'text.secondary' }} />
            </ListItemIcon>
            <ListItemText primary="Nueva página"
              primaryTypographyProps={{ sx: { fontSize: 14, color: 'text.secondary' } }} />
          </ListItemButton>
        )}
        {userRole !== 'viewer' && (
          <ListItemButton dense onClick={() => setTsDialog(true)}
            sx={{ borderRadius: 1, py: 0.5, minHeight: 32 }}>
            <ListItemIcon sx={{ minWidth: 24 }}>
              <GroupIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
            </ListItemIcon>
            <ListItemText primary="Nuevo equipo"
              primaryTypographyProps={{ sx: { fontSize: 14, color: 'text.secondary' } }} />
          </ListItemButton>
        )}
        {userRole === 'admin' && (
          <ListItemButton dense onClick={() => navigate('/admin')}
            sx={{ borderRadius: 1, py: 0.5, minHeight: 32 }}>
            <ListItemIcon sx={{ minWidth: 24 }}>
              <SettingsIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
            </ListItemIcon>
            <ListItemText primary="Panel Admin"
              primaryTypographyProps={{ sx: { fontSize: 14, color: 'text.secondary' } }} />
          </ListItemButton>
        )}
        <ListItemButton dense onClick={() => setTwoFactorDialog(true)}
          sx={{ borderRadius: 1, py: 0.5, minHeight: 32 }}>
          <ListItemIcon sx={{ minWidth: 24 }}>
            <LockIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
          </ListItemIcon>
          <ListItemText primary="Seguridad 2FA"
            primaryTypographyProps={{ sx: { fontSize: 14, color: 'text.secondary' } }} />
        </ListItemButton>
        <ListItemButton dense onClick={(e) => setTrashAnchor(e.currentTarget)}
          sx={{ borderRadius: 1, py: 0.5, minHeight: 32 }}>
          <ListItemIcon sx={{ minWidth: 24 }}>
            <TrashIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
          </ListItemIcon>
          <ListItemText primary="Papelera"
            primaryTypographyProps={{ sx: { fontSize: 14, color: 'text.secondary' } }} />
        </ListItemButton>
        <ListItemButton dense onClick={onLogout}
          sx={{ borderRadius: 1, py: 0.5, minHeight: 32 }}>
          <ListItemIcon sx={{ minWidth: 24 }}>
            <Logout sx={{ fontSize: 18, color: 'text.secondary' }} />
          </ListItemIcon>
          <ListItemText primary="Cerrar sesión"
            primaryTypographyProps={{ sx: { fontSize: 14, color: 'text.secondary' } }} />
        </ListItemButton>
      </Box>

      <Popover
        open={Boolean(trashAnchor)}
        anchorEl={trashAnchor}
        onClose={() => setTrashAnchor(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <TrashBox
          workspaceId={JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1}
          onSelectPage={(id) => { setTrashAnchor(null); onSelectPage(id) }}
          onRefresh={onPageUpdated}
        />
      </Popover>

      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Mover a papelera</DialogTitle>
        <DialogContent>
          <Typography variant="body2">¿Estás seguro de mover esta página a la papelera? Podrás restaurarla después.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancelar</Button>
          <Button onClick={handleDeleteConfirm} color="error" variant="contained">Mover</Button>
        </DialogActions>
      </Dialog>

      <TwoFactorSetup open={twoFactorDialog} onClose={() => setTwoFactorDialog(false)} />
      <Dialog open={tsDialog} onClose={() => setTsDialog(false)}>
        <DialogTitle>Crear Espacio de Equipo</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth label="Nombre" value={tsName}
            onChange={(e) => setTsName(e.target.value)} sx={{ mt: 1 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTsDialog(false)}>Cancelar</Button>
          <Button onClick={handleCreateTeamspace} variant="contained">Crear</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
