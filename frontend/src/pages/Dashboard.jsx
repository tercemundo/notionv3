import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Box, Typography } from '@mui/material'
import Sidebar from '../components/Sidebar'
import PageEditor from '../components/PageEditor'
import QuickSearch from '../components/QuickSearch'
import UserMenu from '../components/UserMenu'
import UserPreferencesDialog from '../components/UserPreferencesDialog'
import ConfirmModal from '../components/ConfirmModal'
import Banner from '../components/Banner'
import Cover from '../components/Cover'
import CoverImageModal from '../components/CoverImageModal'
import Navbar from '../components/Navbar'
import TableOfContents from '../components/TableOfContents'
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
  const [currentPage, setCurrentPage] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [showToc, setShowToc] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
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

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    try {
      await api.patch(`/workspaces/${workspaceId}/pages/${deleteTarget.id}`, { is_archived: true })
      setDeleteTarget(null)
      handlePageUpdated()
      if (selectedPageId === deleteTarget.id) navigate('/')
    } catch (err) { console.error(err) }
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

  useEffect(() => {
    if (!selectedPageId) { setCurrentPage(null); return }
    let cancelled = false
    api.get(`/workspaces/${workspaceId}/pages/${selectedPageId}`)
      .then(res => { if (!cancelled) setCurrentPage(res.data) })
      .catch(() => { if (!cancelled) setCurrentPage(null) })
    return () => { cancelled = true }
  }, [selectedPageId, workspaceId, editorVersion])

  return (
    <Box sx={{ display: 'flex', height: '100vh', bgcolor: 'background.default', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {sidebarOpen && !focusMode && (
          <Sidebar pages={pages} onSelectPage={handleSelectPage}
            selectedPageId={selectedPageId} onPageUpdated={handlePageUpdated}
            user={user} onLogout={onLogout} userRole={userRole} />
        )}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Navbar page={currentPage} workspaceId={workspaceId} sidebarOpen={sidebarOpen}
            onToggleSidebar={toggleSidebar} onUpdated={handlePageUpdated}
            onDelete={() => setDeleteTarget(currentPage)} userRole={userRole}
            onToggleSmallText={() => {}} onToggleFullWidth={() => {}}
            onToggleToc={() => setShowToc(v => !v)}
            focusMode={focusMode} onToggleFocusMode={() => setFocusMode(v => !v)} />
          <Box sx={{ flex: 1, overflow: 'auto', position: 'relative' }}>
            {currentPage?.is_archived && (
              <Banner
                pageId={selectedPageId}
                workspaceId={workspaceId}
                onRestore={() => { handlePageUpdated(); navigate('/') }}
                onDelete={() => { handlePageUpdated(); navigate('/') }}
              />
            )}
            {loading ? (
              <PageSkeleton />
            ) : selectedPageId ? (
              <Box className="cover-container">
                <Cover url={currentPage?.cover} pageId={selectedPageId}
                  workspaceId={workspaceId} onUpdated={handlePageUpdated} />
                <PageEditor key={`${selectedPageId}-${editorVersion}`}
                  pageId={selectedPageId} workspaceId={workspaceId}
                  onPageUpdated={handlePageUpdated} userRole={currentPage?.is_archived ? 'viewer' : userRole}
                  editorVersion={editorVersion} />
              </Box>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center',
                height: '100%', color: 'text.secondary' }}>
                Selecciona o crea una página para comenzar
              </Box>
            )}
            <QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)}
              workspaceId={workspaceId} />
            <UserPreferencesDialog open={preferencesOpen} onClose={() => setPreferencesOpen(false)} />
            <CoverImageModal pageId={selectedPageId} workspaceId={workspaceId}
              onUpdated={handlePageUpdated} />
            {showToc && !currentPage?.is_archived && (
              <TableOfContents blocks={currentPage?.blocks || []} onClose={() => setShowToc(false)} />
            )}
          </Box>
        </Box>
      </Box>
      <ConfirmModal open={!!deleteTarget} onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm} title="Mover a papelera"
        message={`¿Mover "${deleteTarget?.title || ''}" a la papelera?`} confirmText="Mover" />
    </Box>
  )
}
