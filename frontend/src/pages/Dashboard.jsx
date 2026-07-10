import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Box, IconButton, Tooltip, Typography, Chip, Skeleton } from '@mui/material'
import { Search as SearchIcon, Menu as MenuIcon, Close as CloseIcon } from '@mui/icons-material'
import Sidebar from '../components/Sidebar'
import PageEditor from '../components/PageEditor'
import QuickSearch from '../components/QuickSearch'
import UserMenu from '../components/UserMenu'
import UserPreferencesDialog from '../components/UserPreferencesDialog'
import { PageSkeleton } from '../components/LoadingSkeleton'
import api from '../services/api'

function loadTabs() {
  try { return JSON.parse(localStorage.getItem('openTabs') || '[]') } catch { return [] }
}

export default function Dashboard({ user, onLogout }) {
  const { pageId } = useParams()
  const [pages, setPages] = useState([])
  const [openTabs, setOpenTabs] = useState(loadTabs)
  const [selectedPageId, setSelectedPageId] = useState(
    pageId ? parseInt(pageId) : (loadTabs()[0]?.pageId || null)
  )
  const [editorVersion, setEditorVersion] = useState(0)
  const [searchOpen, setSearchOpen] = useState(false)
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(() => localStorage.getItem('sidebarOpen') !== 'false')
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const userRole = user?.role || 'editor'
  const workspaceId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1

  const loadPages = useCallback(async () => {
    setLoading(true)
    try {
      const wsId = workspaceId || 1
      const res = await api.get(`/workspaces/${wsId}/pages`)
      setPages(res.data || [])
    } catch (err) { console.error(err) }
    setLoading(false)
  }, [workspaceId])

  useEffect(() => {
    loadPages()
  }, [loadPages, editorVersion])

  useEffect(() => {
    setOpenTabs(prev => prev.map(t => {
      const page = pages.find(p => p.id === t.pageId)
      return page ? { ...t, title: page.title, icon: page.icon || '📄' } : t
    }))
  }, [pages])

  useEffect(() => {
    if (pageId) setSelectedPageId(parseInt(pageId))
  }, [pageId])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault()
        toggleSidebar()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  const toggleSidebar = () => {
    setSidebarOpen(prev => {
      const newVal = !prev
      localStorage.setItem('sidebarOpen', String(newVal))
      return newVal
    })
  }

  useEffect(() => {
    localStorage.setItem('openTabs', JSON.stringify(openTabs))
  }, [openTabs])

  useEffect(() => {
    if (selectedPageId) navigate(`/page/${selectedPageId}`, { replace: true })
    else if (openTabs.length > 0) setSelectedPageId(openTabs[0].pageId)
    else navigate('/', { replace: true })
  }, [selectedPageId])

  const addTab = (id) => {
    setOpenTabs(prev => {
      if (prev.some(t => t.pageId === id)) return prev
      return [...prev, { pageId: id, title: '', icon: '📄' }]
    })
  }

  const handleSelectPage = (id) => {
    addTab(id)
    setSelectedPageId(id)
    const page = pages.find(p => p.id === id)
    if (page) {
      setOpenTabs(prev => prev.map(t => t.pageId === id ? { ...t, title: page.title, icon: page.icon || '📄' } : t))
    }
  }

  const closeTab = (id, e) => {
    e.stopPropagation()
    setOpenTabs(prev => {
      const tabs = prev.filter(t => t.pageId !== id)
      if (selectedPageId === id && tabs.length > 0) {
        setSelectedPageId(tabs[tabs.length - 1].pageId)
      }
      return tabs
    })
  }

  const handlePageUpdated = () => {
    setEditorVersion(v => v + 1)
  }

  return (
    <Box sx={{ display: 'flex', height: '100vh', bgcolor: 'background.default', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {sidebarOpen && (
          <Sidebar pages={pages} onSelectPage={handleSelectPage}
            selectedPageId={selectedPageId} onPageUpdated={handlePageUpdated}
            user={user} onLogout={onLogout} userRole={userRole} />
        )}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', borderBottom: 1, borderColor: 'divider',
            bgcolor: 'background.paper', minHeight: 36 }}>
            <IconButton size="small" onClick={toggleSidebar}
              sx={{ mx: 0.5, '&:hover': { bgcolor: 'action.hover' } }}>
              <MenuIcon sx={{ fontSize: 18 }} />
            </IconButton>
            <Box sx={{ display: 'flex', gap: 0, overflow: 'auto', flex: 1 }}>
              {openTabs.map(tab => (
                <Box key={tab.pageId} onClick={() => handleSelectPage(tab.pageId)}
                  onMouseDown={(e) => e.button === 1 && closeTab(tab.pageId, e)}
                  sx={{
                    display: 'flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.5,
                    cursor: 'pointer', borderBottom: selectedPageId === tab.pageId ? 2 : 0,
                    borderColor: 'primary.main', minWidth: 100, maxWidth: 200,
                    bgcolor: selectedPageId === tab.pageId ? 'action.selected' : 'transparent',
                    '&:hover': { bgcolor: 'action.hover' }, userSelect: 'none',
                  }}>
                  <Typography variant="body2" sx={{ fontSize: 12 }}>{tab.icon || '📄'}</Typography>
                  <Typography variant="body2" sx={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                    {tab.title || 'Sin título'}
                  </Typography>
                  <CloseIcon sx={{ fontSize: 14, color: 'text.disabled', '&:hover': { color: 'text.primary' } }}
                    onClick={(e) => closeTab(tab.pageId, e)} />
                </Box>
              ))}
            </Box>
            <Tooltip title="Buscar (Ctrl+K)">
              <IconButton size="small" onClick={() => setSearchOpen(true)} sx={{ mr: 0.5 }}>
                <SearchIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
            <UserMenu user={user} onLogout={onLogout} onOpenPreferences={() => setPreferencesOpen(true)} />
          </Box>
          <Box sx={{ flex: 1, overflow: 'auto', position: 'relative' }}>
            {loading ? (
              <PageSkeleton />
            ) : selectedPageId ? (
              <PageEditor key={`${selectedPageId}-${editorVersion}`}
                pageId={selectedPageId} workspaceId={workspaceId}
                onPageUpdated={handlePageUpdated} userRole={userRole}
                editorVersion={editorVersion} />
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center',
                height: '100%', color: 'text.secondary' }}>
                Selecciona o crea una página para comenzar
              </Box>
            )}
            <QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)}
              workspaceId={workspaceId} />
            <UserPreferencesDialog open={preferencesOpen} onClose={() => setPreferencesOpen(false)} />
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
