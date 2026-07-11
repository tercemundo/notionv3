import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, TextField, IconButton, Button, Menu, MenuItem,
  Chip, Select, FormControl, InputLabel, Collapse, Tooltip, Divider,
  Dialog, DialogTitle, DialogContent, DialogActions
} from '@mui/material'
import {
  Star, StarBorder, Lock, Share, MoreVert, Download, Add, History, PushPin,
  ExpandMore, ExpandLess, Verified as VerifiedIcon, Close,
  ChevronLeft, ChevronRight
} from '@mui/icons-material'
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import Picker from '@emoji-mart/react'
import data from '@emoji-mart/data'
import BlockItem from './BlockItem'
import VersionHistoryPanel from './VersionHistoryPanel'
import useWordCount from '../hooks/useWordCount'
import api from '../services/api'
import html2pdf from 'html2pdf.js'

const GRADIENTS = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
  'linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)',
  'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
  null,
]

const UNSPLASH_PHOTOS = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&h=400&fit=crop',
  'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?w=1200&h=400&fit=crop',
  'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1200&h=400&fit=crop',
  'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200&h=400&fit=crop',
  'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1200&h=400&fit=crop',
  'https://images.unsplash.com/photo-1510798831971-661bb04b463c?w=1200&h=400&fit=crop',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&h=400&fit=crop',
  'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1200&h=400&fit=crop',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1200&h=400&fit=crop',
  'https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?w=1200&h=400&fit=crop',
]



export default function PageEditor({ pageId, workspaceId, onPageUpdated, userRole, editorVersion }) {
  const [page, setPage] = useState(null)
  const [blocks, setBlocks] = useState([])
  const [title, setTitle] = useState('')
  const [icon, setIcon] = useState('📄')
  const [cover, setCover] = useState(null)
  const [isFavorite, setIsFavorite] = useState(false)
  const [isWiki, setIsWiki] = useState(false)
  const [verified, setVerified] = useState(false)
  const [verifiedById, setVerifiedById] = useState(null)
  const [verificationExpiresAt, setVerificationExpiresAt] = useState(null)
  const [ownerId, setOwnerId] = useState(null)
  const [teamspaceId, setTeamspaceId] = useState(null)
  const [users, setUsers] = useState([])
  const [teamspaces, setTeamspaces] = useState([])
  const [showEmoji, setShowEmoji] = useState(false)
  const [showCoverPicker, setShowCoverPicker] = useState(false)
  const [coverTab, setCoverTab] = useState('gradients')
  const [showWiki, setShowWiki] = useState(false)
  const [fullWidth, setFullWidth] = useState(() => localStorage.getItem('pageFullWidth') === 'true')
  const { setCounts } = useWordCount()
  const [isPinned, setIsPinned] = useState(false)
  const [isLocked, setIsLocked] = useState(false)
  const [exportMenu, setExportMenu] = useState(null)

  useEffect(() => {
    try {
      const pinned = JSON.parse(localStorage.getItem('pinnedPages') || '[]') || []
      setIsPinned(pinned.includes(pageId))
      const locked = JSON.parse(localStorage.getItem('lockedPages') || '[]') || []
      setIsLocked(locked.includes(pageId))
    } catch { setIsPinned(false); setIsLocked(false) }
  }, [pageId])

  const toggleLock = () => {
    try {
      const locked = JSON.parse(localStorage.getItem('lockedPages') || '[]') || []
      const next = locked.includes(pageId) ? locked.filter(id => id !== pageId) : [...locked, pageId]
      localStorage.setItem('lockedPages', JSON.stringify(next))
      setIsLocked(!locked.includes(pageId))
    } catch (e) {}
  }

  const togglePin = () => {
    try {
      const pinned = JSON.parse(localStorage.getItem('pinnedPages') || '[]') || []
      const next = pinned.includes(pageId) ? pinned.filter(id => id !== pageId) : [...pinned, pageId]
      localStorage.setItem('pinnedPages', JSON.stringify(next))
      setIsPinned(!pinned.includes(pageId))
    } catch (e) {}
  }
  const [importOpen, setImportOpen] = useState(false)
  const [presentationOpen, setPresentationOpen] = useState(false)
  const [presentationSlide, setPresentationSlide] = useState(0)
  const [shareDialogOpen, setShareDialogOpen] = useState(false)
  const [shareToken, setShareToken] = useState(null)
  const [shareLevel, setShareLevel] = useState('view')
  const [versionPanelOpen, setVersionPanelOpen] = useState(false)
  const [backlinks, setBacklinks] = useState([])
  const [dbProps, setDbProps] = useState(null)
  const [dbPropOpen, setDbPropOpen] = useState(true)
  const debounceRef = useRef(null)
  const navigate = useNavigate()

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  const loadPage = useCallback(async () => {
    if (!pageId) return
    try {
      const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
      const res = await api.get(`/workspaces/${wsId}/pages/${pageId}`)
      const p = res.data
      setPage(p)
      setTitle(p.title || '')
      setIcon(p.icon || '📄')
      setCover(p.cover)
      setIsFavorite(!!p.is_favorite)
      setIsWiki(!!p.is_wiki)
      setVerified(!!p.verified)
      setVerifiedById(p.verified_by_id)
      setVerificationExpiresAt(p.verification_expires_at)
      setOwnerId(p.owner_id)
      setTeamspaceId(p.teamspace_id)
      setBlocks(p.blocks || [])

      try {
        const blRes = await api.get(`/workspaces/${wsId}/pages/${pageId}/backlinks`)
        setBacklinks(blRes.data || [])
      } catch (e) { setBacklinks([]) }

      if (p.parent_id) {
        try {
          const parentRes = await api.get(`/workspaces/${wsId}/pages/${p.parent_id}`)
          const parentPage = parentRes.data
          const parentBlock = parentPage.blocks?.find(b => b.type === 'database')
          if (parentBlock) {
            try {
              const meta = JSON.parse(parentBlock.meta || '{}')
              if (meta.columns) setDbProps({ columns: meta.columns, page: p })
            } catch (e) {}
          }
        } catch (e) {}
      }
    } catch (err) { console.error(err) }
  }, [pageId, workspaceId])

  useEffect(() => { loadPage() }, [loadPage, editorVersion])

  useEffect(() => {
    const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    api.get('/auth/users').then(res => setUsers(res.data)).catch(() => {})
    api.get(`/workspaces/${wsId}/teamspaces`).then(res => setTeamspaces(res.data)).catch(() => {})
  }, [workspaceId])

  const savePage = useCallback(async (field, value) => {
    if (userRole === 'viewer') return
    const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      await api.patch(`/workspaces/${wsId}/pages/${pageId}`, { [field]: value })
      if (onPageUpdated) onPageUpdated()
    } catch (err) { console.error(err) }
  }, [pageId, workspaceId, userRole, onPageUpdated])

  useEffect(() => {
    let words = 0
    let chars = 0
    blocks.forEach(b => {
      const text = (b.content || '').replace(/<[^>]+>/g, '').trim()
      if (text) {
        chars += text.length
        words += text.split(/\s+/).filter(Boolean).length
      }
    })
    if (title) {
      chars += title.length
      words += title.split(/\s+/).filter(Boolean).length
    }
    setCounts(words, chars)
  }, [blocks, title, setCounts])

  const handleTitleChange = (e) => {
    const val = e.target.value
    setTitle(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => savePage('title', val), 1000)
  }

  const handleEmojiSelect = (emoji) => {
    setIcon(emoji)
    savePage('icon', emoji)
    setShowEmoji(false)
  }

  const handleCoverSelect = (gradient) => {
    setCover(gradient)
    savePage('cover', gradient)
    setShowCoverPicker(false)
  }

  const addBlock = async () => {
    if (userRole === 'viewer') return
    try {
      const res = await api.post(`/pages/${pageId}/blocks`, {
        type: 'text', content: '', page_id: pageId, order: blocks.length
      })
      setBlocks([...blocks, res.data])
    } catch (err) { console.error(err) }
  }

  const updateBlock = async () => {
    const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      const res = await api.get(`/workspaces/${wsId}/pages/${pageId}`)
      setBlocks(res.data.blocks || [])
    } catch (err) { console.error(err) }
  }

  const deleteBlock = async (blockId) => {
    if (userRole === 'viewer') return
    try {
      await api.delete(`/pages/${pageId}/blocks/${blockId}`)
      setBlocks(blocks.filter(b => b.id !== blockId))
    } catch (err) { console.error(err) }
  }

  const convertBlock = async (blockId, newType) => {
    try {
      await api.patch(`/pages/${pageId}/blocks/${blockId}`, { type: newType })
      updateBlock()
    } catch (err) { console.error(err) }
  }

  const handleDragEnd = async (event) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = blocks.findIndex(b => b.id === active.id)
    const newIndex = blocks.findIndex(b => b.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    const newBlocks = arrayMove(blocks, oldIndex, newIndex)
    setBlocks(newBlocks)
    try {
      await api.put(`/pages/${pageId}/blocks/reorder`, newBlocks.map(b => b.id))
    } catch (err) { console.error(err) }
  }

  const toggleFavorite = () => {
    const newVal = !isFavorite
    setIsFavorite(newVal)
    savePage('is_favorite', newVal)
  }

  const togglePublic = async () => {
    const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      const res = await api.post(`/workspaces/${wsId}/pages/${pageId}/public`)
      loadPage()
    } catch (err) { console.error(err) }
  }

  const stripHtmlForExport = (s) => (s || '').replace(/<[^>]*>/g, '')

  const mediaUrl = (b) => stripHtmlForExport(b.content).trim()
  const extractImgs = (s) => { const imgs = []; (s||'').replace(/<img[^>]+src=["']([^"']+)["']/gi, (_, src) => imgs.push(src)); return imgs }

  const exportMarkdown = () => {
    let md = `# ${title}\n\n`
    blocks.forEach(b => {
      const text = stripHtmlForExport(b.content)
      const htmlContent = b.content || ''
      const imgs = extractImgs(htmlContent)
      switch (b.type) {
        case 'heading1': md += `# ${text}\n\n`; break
        case 'heading2': md += `## ${text}\n\n`; break
        case 'heading3': md += `### ${text}\n\n`; break
        case 'bulleted_list': md += `- ${text}\n`; break
        case 'numbered_list': md += `1. ${text}\n`; break
        case 'to_do': md += `- [${b.checked ? 'x' : ' '}] ${text}\n`; break
        case 'quote': md += `> ${text}\n\n`; break
        case 'divider': md += `---\n\n`; break
        case 'code': md += '```\n' + text + '\n```\n\n'; break
        case 'image': md += `![imagen](${mediaUrl(b)})\n\n`; break
        case 'video': md += `🎬 ${mediaUrl(b)}\n\n`; break
        case 'file': md += `📎 ${mediaUrl(b)}\n\n`; break
        case 'audio': md += `🎵 ${mediaUrl(b)}\n\n`; break
        case 'database': {
          try {
            const meta = JSON.parse(b.meta || '{}')
            if (meta.columns) {
              md += `\n| Nombre |${meta.columns.map(c => ` ${c.name} |`).join('')}\n`
              md += `|--------|${meta.columns.map(() => '--------|').join('')}\n`
            }
          } catch (e) {}
          break
        }
        default: {
          md += `${text}\n\n`
          imgs.forEach(src => md += `![imagen](${src})\n\n`)
          break
        }
      }
    })
    const blob = new Blob([md], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title || 'page'}.md`
    a.click()
    URL.revokeObjectURL(url)
    setExportMenu(null)
  }

  const exportHtml = () => {
    let html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title></head><body>`
    html += `<h1>${title}</h1>`
    blocks.forEach(b => {
      const content = b.content || ''
      const url = mediaUrl(b)
      const rich = preserveImg(content)
      switch (b.type) {
        case 'heading1': html += `<h1>${rich}</h1>`; break
        case 'heading2': html += `<h2>${rich}</h2>`; break
        case 'heading3': html += `<h3>${rich}</h3>`; break
        case 'bulleted_list': html += `<ul><li>${rich}</li></ul>`; break
        case 'numbered_list': html += `<ol><li>${rich}</li></ol>`; break
        case 'to_do': html += `<p>${b.checked ? '☑' : '☐'} ${rich}</p>`; break
        case 'quote': html += `<blockquote>${rich}</blockquote>`; break
        case 'divider': html += `<hr>`; break
        case 'code': html += `<pre><code>${stripHtmlForExport(content)}</code></pre>`; break
        case 'image': html += url ? `<p><img src="${escapeHtml(url)}" style="max-width:100%" /></p>` : ''; break
        case 'video': html += url ? `<p><iframe src="${escapeHtml(url)}" style="width:100%;height:400px" allowFullScreen></iframe></p>` : ''; break
        case 'file': html += url ? `<p>📎 <a href="${escapeHtml(url)}">${url.split('/').pop() || 'archivo'}</a></p>` : ''; break
        case 'audio': html += url ? `<p><audio src="${escapeHtml(url)}" controls style="width:100%"></audio></p>` : ''; break
        default: html += `<p>${rich}</p>`; break
      }
    })
    html += '</body></html>'
    const blob = new Blob([html], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title || 'page'}.html`
    a.click()
    URL.revokeObjectURL(url)
    setExportMenu(null)
  }

  const exportTxt = () => {
    let txt = `${title}\n${'='.repeat(title.length)}\n\n`
    blocks.forEach(b => {
      const text = stripHtmlForExport(b.content)
      const url = text.trim()
      if (b.type === 'image') txt += `[imagen] ${url}\n\n`
      else if (b.type === 'video') txt += `[video] ${url}\n\n`
      else if (b.type === 'file') txt += `[archivo] ${url}\n\n`
      else if (b.type === 'audio') txt += `[audio] ${url}\n\n`
      else txt += `${text}\n\n`
    })
    const blob = new Blob([txt], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title || 'page'}.txt`
    a.click()
    URL.revokeObjectURL(url)
    setExportMenu(null)
  }

  const exportJson = () => {
    const data = { title, icon, cover, blocks: blocks.map(b => ({ type: b.type, content: b.content, checked: b.checked, meta: b.meta })) }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title || 'page'}.json`
    a.click()
    URL.revokeObjectURL(url)
    setExportMenu(null)
  }

  const escapeHtml = (s) => (s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  const stripHtml = (s) => (s || '').replace(/<[^>]*>/g, '')
  const preserveImg = (s) => (s || '').replace(/<(?!\/?(img|iframe|audio|video|source)\b)[^>]*>/gi, '')

  const blocksToHtml = (blocks) => {
    let html = '', inUl = false, inOl = false
    blocks.forEach(b => {
      const clean = stripHtml(b.content)
      const url = clean.trim()
      const rich = preserveImg(b.content)
      if (b.type === 'bulleted_list') {
        if (!inUl) { html += '<ul>'; inUl = true }
        html += `<li>${rich}</li>`
        return
      }
      if (inUl) { html += '</ul>'; inUl = false }
      if (b.type === 'numbered_list') {
        if (!inOl) { html += '<ol>'; inOl = true }
        html += `<li>${rich}</li>`
        return
      }
      if (inOl) { html += '</ol>'; inOl = false }
      switch (b.type) {
        case 'heading1': html += `<h1>${rich}</h1>`; break
        case 'heading2': html += `<h2>${rich}</h2>`; break
        case 'heading3': html += `<h3>${rich}</h3>`; break
        case 'to_do': html += `<p>${b.checked ? '☑' : '☐'} ${rich}</p>`; break
        case 'quote': html += `<blockquote>${rich}</blockquote>`; break
        case 'divider': html += `<hr>`; break
        case 'code': html += `<pre><code>${escapeHtml(clean)}</code></pre>`; break
        case 'page': html += `<p>🔗 ${clean}</p>`; break
        case 'image': html += url ? `<p><img src="${escapeHtml(url)}" style="max-width:100%" /></p>` : ''; break
        case 'video': html += url ? `<p><iframe src="${escapeHtml(url)}" style="width:100%;height:400px" allowFullScreen></iframe></p>` : ''; break
        case 'file': html += url ? `<p>📎 <a href="${escapeHtml(url)}">${url.split('/').pop() || 'archivo'}</a></p>` : ''; break
        case 'audio': html += url ? `<p><audio src="${escapeHtml(url)}" controls style="width:100%"></audio></p>` : ''; break
        default: html += `<p>${rich}</p>`; break
      }
    })
    if (inUl) html += '</ul>'
    if (inOl) html += '</ol>'
    return html
  }

  const collectSubpagesRecursive = async (parentPageId) => {
    const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    const flattenTree = (nodes) => {
      const result = []
      for (const n of nodes) {
        result.push(n)
        if (n.children && n.children.length > 0) result.push(...flattenTree(n.children))
      }
      return result
    }
    try {
      const treeRes = await api.get(`/workspaces/${wsId}/pages`)
      const allPages = flattenTree(treeRes.data)
      const findDescendants = (id, pages) => {
        const result = []
        for (const p of pages) {
          if (p.parent_id === id) {
            result.push(p)
            result.push(...findDescendants(p.id, pages))
          }
        }
        return result
      }
      const descendants = findDescendants(parentPageId, allPages)
      const pagesWithBlocks = [{ id: pageId, title, icon, blocks }]
      for (const child of descendants) {
        try {
          const res = await api.get(`/workspaces/${wsId}/pages/${child.id}`)
          pagesWithBlocks.push({ id: child.id, title: child.title, icon: child.icon, blocks: res.data.blocks || [] })
        } catch {}
      }
      return pagesWithBlocks
    } catch { return [{ id: pageId, title, icon, blocks }] }
  }

  const exportPdf = async () => {
    setExportMenu(null)

    const allPages = await collectSubpagesRecursive(pageId)
    const style = `
      body { font-family: 'Inter', -apple-system, sans-serif; max-width: 800px; margin: 40px auto; padding: 20px; color: #222; }
      h1 { font-size: 28px; margin: 20px 0 10px; }
      h2 { font-size: 22px; margin: 16px 0 8px; }
      h3 { font-size: 18px; margin: 14px 0 6px; }
      p { margin: 6px 0; line-height: 1.5; }
      ul, ol { margin: 6px 0; padding-left: 24px; }
      li { margin: 2px 0; line-height: 1.5; }
      blockquote { border-left: 3px solid #999; margin: 10px 0; padding: 4px 16px; color: #555; }
      pre { background: #f4f4f4; padding: 12px; border-radius: 4px; overflow-x: auto; font-size: 13px; }
      code { font-family: 'SF Mono', 'Fira Code', monospace; }
      img { max-width: 100%; height: auto; border-radius: 4px; }
      iframe { max-width: 100%; border: none; border-radius: 4px; }
      audio { max-width: 100%; }
      hr { border: none; border-top: 1px solid #ddd; margin: 20px 0; }
      .page-break { border: none; border-top: 2px solid #666; margin: 30px 0; }`

    let fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${style}</style></head><body>`
    allPages.forEach((p, i) => {
      if (i > 0) fullHtml += `<hr class="page-break">`
      const pIcon = p.icon && p.icon !== '📄' ? p.icon : ''
      fullHtml += `<h1>${pIcon ? pIcon + ' ' : ''}${p.title || 'Sin título'}</h1>`
      fullHtml += blocksToHtml(p.blocks || [])
    })
    fullHtml += '</body></html>'

    const iframe = document.createElement('iframe')
    iframe.style.position = 'fixed'
    iframe.style.left = '-10000px'
    iframe.style.top = '0'
    iframe.style.width = '800px'
    iframe.style.height = '0'
    document.body.appendChild(iframe)
    iframe.srcdoc = fullHtml

    iframe.onload = async () => {
      try {
        const pdfBlob = await html2pdf()
          .set({ margin: [10, 10, 10, 10], filename: `${title || 'page'}.pdf`, image: { type: 'jpeg', quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, logging: false, width: 800 }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } })
          .from(iframe.contentDocument.body)
          .outputPdf('blob')
        const link = document.createElement('a')
        link.href = URL.createObjectURL(pdfBlob)
        link.download = `${title || 'page'}.pdf`
        link.click()
        URL.revokeObjectURL(link.href)
      } catch (err) { console.error('PDF error:', err) }
      document.body.removeChild(iframe)
    }
  }

  const getOwnerName = () => {
    const u = users.find(u => u.id === ownerId)
    return u ? u.name || u.email : 'Sin propietario'
  }

  const getVerifierName = () => {
    const u = users.find(u => u.id === verifiedById)
    return u ? u.name || u.email : ''
  }

  const effectiveRole = isLocked ? 'viewer' : userRole

  if (!page) return <Box sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>Selecciona una página</Box>

  return (
    <Box sx={{ maxWidth: fullWidth ? '100%' : 900, mx: 'auto', px: { xs: 2, md: 6 }, py: 2 }}>
      {(userRole === 'viewer' || isLocked) && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, p: 1.5,
          bgcolor: isLocked ? '#fff3e0' : 'action.hover', borderRadius: 1 }}>
          <Lock sx={{ fontSize: 16 }} />
          <Typography variant="body2">
            {isLocked ? 'Página bloqueada' : 'Modo de Solo Lectura'}
          </Typography>
        </Box>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <Tooltip title={isLocked ? 'Desbloquear página' : 'Bloquear página'}>
            <IconButton size="small" onClick={toggleLock}
              disabled={userRole === 'viewer'}>
              <Lock sx={{ fontSize: 18, color: isLocked ? 'error.main' : undefined }} />
            </IconButton>
          </Tooltip>
          <Tooltip title={isPinned ? 'Despinchar' : 'Pinchar página'}>
            <IconButton size="small" onClick={togglePin}>
              <PushPin sx={{ fontSize: 18, color: isPinned ? 'primary.main' : undefined,
                transform: isPinned ? 'rotate(-45deg)' : 'rotate(0deg)', transition: '0.2s' }} />
            </IconButton>
          </Tooltip>
          <Tooltip title={isFavorite ? 'Quitar favorito' : 'Añadir a favoritos'}>
            <IconButton size="small" onClick={toggleFavorite}
              disabled={userRole === 'viewer'}>
              {isFavorite ? <Star sx={{ color: '#e8c547', fontSize: 20 }} /> : <StarBorder sx={{ fontSize: 20 }} />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Compartir página">
            <IconButton size="small" onClick={() => setShareDialogOpen(true)}
              disabled={userRole === 'viewer'}>
              <Share sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
          <Button size="small" onClick={() => {
              const newVal = !fullWidth
              setFullWidth(newVal)
              localStorage.setItem('pageFullWidth', String(newVal))
            }}
            sx={{ textTransform: 'none', fontSize: 12 }}>
            {fullWidth ? '🔲' : '📐'}
          </Button>
          <Button size="small" onClick={() => setVersionPanelOpen(true)}
            sx={{ textTransform: 'none', fontSize: 12 }} startIcon={<History sx={{ fontSize: 16 }} />}>
            Versiones
          </Button>
          <Button size="small" onClick={() => setPresentationOpen(true)}
            sx={{ textTransform: 'none', fontSize: 12 }}>
            🎬 Presentar
          </Button>
          <Button size="small" onClick={() => setImportOpen(true)}
            sx={{ textTransform: 'none', fontSize: 12 }}>
            📥 Importar
          </Button>
          <Button size="small" onClick={(e) => setExportMenu(e.currentTarget)}
            sx={{ textTransform: 'none', fontSize: 12 }} startIcon={<Download sx={{ fontSize: 16 }} />}>
            Exportar
          </Button>
          <Menu anchorEl={exportMenu} open={Boolean(exportMenu)} onClose={() => setExportMenu(null)}>
            <MenuItem dense onClick={exportPdf} sx={{ fontSize: 13 }}>PDF (con subpáginas)</MenuItem>
            <MenuItem dense onClick={exportMarkdown} sx={{ fontSize: 13 }}>Markdown</MenuItem>
            <MenuItem dense onClick={exportHtml} sx={{ fontSize: 13 }}>HTML</MenuItem>
            <MenuItem dense onClick={exportTxt} sx={{ fontSize: 13 }}>Texto plano</MenuItem>
            <MenuItem dense onClick={exportJson} sx={{ fontSize: 13 }}>JSON</MenuItem>
          </Menu>
        </Box>
      </Box>

      {userRole !== 'viewer' && (
        <Collapse in={showWiki}>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2, p: 1.5,
            bgcolor: 'action.hover', borderRadius: 1 }}>
            <Chip label={isWiki ? '📖 Wiki' : '📄 Página'}
              onClick={() => { setIsWiki(!isWiki); savePage('is_wiki', !isWiki) }}
              color={isWiki ? 'primary' : 'default'} size="small" />
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel sx={{ fontSize: 12 }}>Propietario</InputLabel>
              <Select value={ownerId || ''} label="Propietario" sx={{ fontSize: 12 }}
                onChange={(e) => { setOwnerId(e.target.value); savePage('owner_id', e.target.value) }}>
                {users.map(u => (
                  <MenuItem key={u.id} value={u.id} sx={{ fontSize: 12 }}>{u.name || u.email}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel sx={{ fontSize: 12 }}>Verificación</InputLabel>
              <Select value={verified ? (verificationExpiresAt ? 'expires' : 'verified') : 'none'}
                label="Verificación" sx={{ fontSize: 12 }}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === 'none') {
                    setVerified(false)
                    setVerificationExpiresAt(null)
                    savePage('verified', false)
                    savePage('verification_expires_at', null)
                    savePage('verified_by_id', null)
                  } else {
                    setVerified(true)
                    const userId = JSON.parse(localStorage.getItem('user') || '{}').id
                    setVerifiedById(userId)
                    savePage('verified', true)
                    savePage('verified_by_id', userId)
                    if (val === 'expires') {
                      const exp = new Date(Date.now() + 30*24*60*60*1000).toISOString()
                      setVerificationExpiresAt(exp)
                      savePage('verification_expires_at', exp)
                    } else {
                      setVerificationExpiresAt(null)
                      savePage('verification_expires_at', null)
                    }
                  }
                }}>
                <MenuItem value="none" sx={{ fontSize: 12 }}>No verificado</MenuItem>
                <MenuItem value="verified" sx={{ fontSize: 12 }}>✅ Verificado</MenuItem>
                <MenuItem value="expires" sx={{ fontSize: 12 }}>⏰ Expira en 30d</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel sx={{ fontSize: 12 }}>Equipo</InputLabel>
              <Select value={teamspaceId || ''} label="Equipo" sx={{ fontSize: 12 }}
                onChange={(e) => { setTeamspaceId(e.target.value); savePage('teamspace_id', e.target.value) }}>
                <MenuItem value="" sx={{ fontSize: 12 }}>Sin equipo</MenuItem>
                {teamspaces.map(ts => (
                  <MenuItem key={ts.id} value={ts.id} sx={{ fontSize: 12 }}>{ts.icon} {ts.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </Collapse>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
        {userRole !== 'viewer' && (
          <IconButton size="small" onClick={() => setShowWiki(!showWiki)}
            sx={{ color: 'text.secondary' }}>
            {showWiki ? <ExpandLess sx={{ fontSize: 18 }} /> : <ExpandMore sx={{ fontSize: 18 }} />}
          </IconButton>
        )}
        {isWiki && <Chip icon={<VerifiedIcon />} label="Wiki" size="small" color="primary" variant="outlined" />}
        {verified && <Chip icon={<VerifiedIcon />} label="Verificado" size="small" color="success" variant="outlined" />}
        {isFavorite && <Star sx={{ fontSize: 16, color: '#e8c547' }} />}
      </Box>

      {dbProps && (
        <Collapse in={dbPropOpen}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, p: 1.5,
            bgcolor: 'action.hover', borderRadius: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 12 }}>Propiedades:</Typography>
            {dbProps.columns.map(col => (
              <Box key={col.name} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography variant="caption" sx={{ fontSize: 11, color: 'text.secondary' }}>{col.name}:</Typography>
                {col.type === 'select' ? (
                  <Select size="small" value={dbProps.page.properties?.[col.name] || ''}
                    onChange={(e) => {
                      const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
                      api.patch(`/workspaces/${wsId}/pages/${pageId}`, {
                        properties: { ...(dbProps.page.properties || {}), [col.name]: e.target.value }
                      }).then(loadPage)
                    }}
                    disabled={userRole === 'viewer'}
                    sx={{ fontSize: 11, minWidth: 100 }}>
                    {(col.options || ['To Do', 'In Progress', 'Done']).map(opt => (
                      <MenuItem key={opt} value={opt} sx={{ fontSize: 11 }}>{opt}</MenuItem>
                    ))}
                  </Select>
                ) : (
                  <TextField size="small" value={dbProps.page.properties?.[col.name] || ''}
                    onChange={(e) => {
                      const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
                      api.patch(`/workspaces/${wsId}/pages/${pageId}`, {
                        properties: { ...(dbProps.page.properties || {}), [col.name]: e.target.value }
                      }).then(loadPage)
                    }}
                    disabled={userRole === 'viewer'}
                    sx={{ '& input': { fontSize: 11, py: 0.5 } }} />
                )}
              </Box>
            ))}
            <IconButton size="small" onClick={() => setDbPropOpen(false)}>
              <ExpandLess sx={{ fontSize: 16 }} />
            </IconButton>
          </Box>
        </Collapse>
      )}

      {cover && (
        <Box sx={{ height: 200, borderRadius: 2, mb: 2, display: 'flex', alignItems: 'center',
          justifyContent: 'center', position: 'relative', cursor: 'pointer',
          background: cover?.startsWith('http') ? `url(${cover})` : cover?.startsWith('uploads/') ? `url(/${cover})` : (cover || '#f0f0f0'),
          backgroundSize: 'cover', backgroundPosition: 'center' }}>
          {userRole !== 'viewer' && (
            <Button size="small" variant="contained" sx={{ position: 'absolute', bottom: 8, right: 8, fontSize: 11 }}
              onClick={() => handleCoverSelect(null)}>
              Quitar portada
            </Button>
          )}
        </Box>
      )}

      {!cover && userRole !== 'viewer' && (
        <Box sx={{ mb: 2 }}>
          <Button size="small" startIcon={<Add />} onClick={() => setShowCoverPicker(!showCoverPicker)}
            sx={{ textTransform: 'none', fontSize: 13, color: 'text.secondary' }}>
            Añadir portada
          </Button>
          <Collapse in={showCoverPicker}>
            <Box sx={{ display: 'flex', gap: 0.5, mt: 1, mb: 0.5 }}>
              <Button size="small" variant={coverTab === 'gradients' ? 'contained' : 'outlined'}
                onClick={() => setCoverTab('gradients')} sx={{ fontSize: 11, textTransform: 'none', minWidth: 'auto' }}>
                Degradados
              </Button>
              <Button size="small" variant={coverTab === 'unsplash' ? 'contained' : 'outlined'}
                onClick={() => setCoverTab('unsplash')} sx={{ fontSize: 11, textTransform: 'none', minWidth: 'auto' }}>
                Unsplash
              </Button>
              <Button size="small" variant={coverTab === 'upload' ? 'contained' : 'outlined'}
                onClick={() => setCoverTab('upload')} sx={{ fontSize: 11, textTransform: 'none', minWidth: 'auto' }}>
                Subir
              </Button>
            </Box>
            {coverTab === 'gradients' && (
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                {GRADIENTS.map((g, i) => (
                  <Box key={i} onClick={() => g && handleCoverSelect(g)}
                    sx={{ width: 60, height: 40, borderRadius: 1, cursor: 'pointer',
                      background: g || '#f0f0f0', border: '1px solid', borderColor: 'divider' }} />
                ))}
              </Box>
            )}
            {coverTab === 'unsplash' && (
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                {UNSPLASH_PHOTOS.map((url, i) => (
                  <Box key={i} onClick={() => handleCoverSelect(url)}
                    sx={{ width: 60, height: 40, borderRadius: 1, cursor: 'pointer',
                      backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center',
                      border: '1px solid', borderColor: 'divider' }} />
                ))}
              </Box>
            )}
            {coverTab === 'upload' && (
              <Box sx={{ mt: 1 }}>
                <input type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const wsId = workspaceId || JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
                    const formData = new FormData()
                    formData.append('file', file)
                    try {
                      const res = await api.post(`/workspaces/${wsId}/pages/${pageId}/cover`, formData, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                      })
                      setCover(res.data.cover)
                      savePage('cover', res.data.cover)
                      setShowCoverPicker(false)
                    } catch (err) {
                      alert('Error al subir la imagen: ' + (err.response?.data?.detail || err.message))
                    }
                  }}
                  style={{ width: '100%', padding: '8px 0' }} />
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>
                  PNG, JPG, GIF, WebP o SVG. Máximo 5MB.
                </Typography>
              </Box>
            )}
          </Collapse>
        </Box>
      )}

      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 2 }}>
        {userRole !== 'viewer' ? (
          <Box sx={{ position: 'relative' }}>
            <Typography variant="h3" sx={{ fontSize: 48, cursor: 'pointer' }}
              onClick={() => setShowEmoji(!showEmoji)}>
              {icon}
            </Typography>
            {showEmoji && (
              <Box sx={{ position: 'absolute', top: 56, left: 0, zIndex: 9999 }}>
                <Picker data={data} onEmojiSelect={(e) => handleEmojiSelect(e.native)}
                  previewPosition="none" skinTonePosition="none"
                  set="native" theme="light" />
              </Box>
            )}
          </Box>
        ) : (
          <Typography variant="h3" sx={{ fontSize: 48 }}>{icon}</Typography>
        )}
        <Box sx={{ flex: 1 }}>
          {userRole !== 'viewer' ? (
            <TextField variant="standard" fullWidth value={title}
              onChange={handleTitleChange}
              placeholder="Sin título"
              sx={{ '& input': { fontSize: 40, fontWeight: 700, lineHeight: 1.2 } }} />
          ) : (
            <Typography variant="h3" sx={{ fontSize: 40, fontWeight: 700 }}>{title}</Typography>
          )}
        </Box>
      </Box>

      <Box onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }}
        onDrop={async (e) => {
          e.preventDefault()
          if (userRole === 'viewer') return
          const files = Array.from(e.dataTransfer.files)
          for (const file of files) {
            if (!file.type.startsWith('image/')) continue
            const reader = new FileReader()
            reader.readAsDataURL(file)
            const dataUrl = await new Promise(resolve => { reader.onload = () => resolve(reader.result) })
            await api.post(`/pages/${pageId}/blocks`, { type: 'image', content: dataUrl })
          }
          loadPage()
        }}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={blocks.map(b => b.id)} strategy={verticalListSortingStrategy}>
            {blocks.map(block => (
              <BlockItem key={block.id} block={block} pageId={pageId}
                onUpdate={updateBlock} onDelete={deleteBlock}
                onConvert={convertBlock} userRole={effectiveRole} />
            ))}
          </SortableContext>
        </DndContext>
      </Box>

      {userRole !== 'viewer' && (
        <Button startIcon={<Add />} onClick={addBlock}
          sx={{ textTransform: 'none', color: 'text.disabled', fontSize: 14, mt: 1,
            '&:hover': { color: 'text.primary' } }}>
          Agregar bloque
        </Button>
      )}

      {backlinks.length > 0 && (
        <Box sx={{ mt: 4, pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, fontSize: 13 }}>
            🔗 Mencionado en
          </Typography>
          {backlinks.map(bl => (
            <Box key={bl.block_id} onClick={() => navigate(`/page/${bl.page_id}`)}
              sx={{ display: 'flex', alignItems: 'center', gap: 0.75, cursor: 'pointer', py: 0.5,
                borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}>
              <Typography variant="body2">{bl.icon || '📄'}</Typography>
              <Typography variant="body2" sx={{ fontSize: 14 }}>{bl.title}</Typography>
            </Box>
          ))}
        </Box>
      )}

      <VersionHistoryPanel pageId={pageId} open={versionPanelOpen}
        onClose={() => setVersionPanelOpen(false)}
        onRestore={loadPage} workspaceId={workspaceId} />

      {presentationOpen && (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 99999, bgcolor: 'black', display: 'flex',
          flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <Box sx={{ position: 'absolute', top: 16, right: 16 }}>
            <IconButton onClick={() => setPresentationOpen(false)} sx={{ color: 'white' }}>
              <Close />
            </IconButton>
          </Box>
          <Box sx={{ position: 'absolute', top: 16, left: 16, display: 'flex', gap: 1, alignItems: 'center' }}>
            <IconButton onClick={() => setPresentationSlide(Math.max(0, presentationSlide - 1))}
              disabled={presentationSlide === 0} sx={{ color: 'white' }}>
              <ChevronLeft />
            </IconButton>
            <Typography sx={{ color: 'white', fontSize: 14 }}>
              {presentationSlide + 1} / {blocks.length}
            </Typography>
            <IconButton onClick={() => setPresentationSlide(Math.min(blocks.length - 1, presentationSlide + 1))}
              disabled={presentationSlide >= blocks.length - 1} sx={{ color: 'white' }}>
              <ChevronRight />
            </IconButton>
          </Box>
          <Box sx={{ color: 'white', fontSize: 28, maxWidth: '80%', textAlign: 'center', px: 4,
            'h1': { fontSize: 48, fontWeight: 700 }, 'h2': { fontSize: 40, fontWeight: 600 },
            'h3': { fontSize: 32, fontWeight: 600 },
            'ul': { textAlign: 'left', display: 'inline-block' },
            'ol': { textAlign: 'left', display: 'inline-block' },
            'pre': { textAlign: 'left', bgcolor: 'rgba(255,255,255,0.1)', p: 2, borderRadius: 2 },
            'img': { maxWidth: '80%', maxHeight: '60vh' },
          }}
          dangerouslySetInnerHTML={{ __html: blocks[presentationSlide]?.content || '' }} />
        </Box>
      )}

      <Dialog open={importOpen} onClose={() => setImportOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Importar contenido</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
            Selecciona un archivo Markdown (.md) o JSON (.json) para importar su contenido.
          </Typography>
          <input type="file" accept=".md,.json" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const text = await file.text()
            try {
              if (file.name.endsWith('.json')) {
                const data = JSON.parse(text)
                if (data.title) setTitle(data.title)
                if (data.icon) setIcon(data.icon)
                if (data.cover) setCover(data.cover)
                if (data.blocks) {
                  for (let i = 0; i < data.blocks.length; i++) {
                    await api.post(`/pages/${pageId}/blocks`, {
                      type: data.blocks[i].type || 'text',
                      content: data.blocks[i].content || '',
                      checked: data.blocks[i].checked || false,
                      meta: data.blocks[i].meta || null,
                    })
                  }
                }
              } else {
                const lines = text.split('\n')
                let i = 0
                while (i < lines.length) {
                  const line = lines[i]
                  if (line.startsWith('# ')) {
                    const t = line.replace(/^#\s*/, '').trim()
                    if (i === 0) setTitle(t)
                    else await api.post(`/pages/${pageId}/blocks`, { type: 'heading1', content: t })
                  } else if (line.startsWith('## ')) {
                    await api.post(`/pages/${pageId}/blocks`, { type: 'heading2', content: line.replace(/^##\s*/, '').trim() })
                  } else if (line.startsWith('### ')) {
                    await api.post(`/pages/${pageId}/blocks`, { type: 'heading3', content: line.replace(/^###\s*/, '').trim() })
                  } else if (line.startsWith('- ')) {
                    await api.post(`/pages/${pageId}/blocks`, { type: 'bulleted_list', content: line.replace(/^- /, '').trim() })
                  } else if (line.startsWith('> ')) {
                    await api.post(`/pages/${pageId}/blocks`, { type: 'quote', content: line.replace(/^> /, '').trim() })
                  } else if (line.startsWith('---')) {
                    await api.post(`/pages/${pageId}/blocks`, { type: 'divider' })
                  } else if (line.startsWith('```')) {
                    let code = ''
                    i++
                    while (i < lines.length && !lines[i].startsWith('```')) { code += lines[i] + '\n'; i++ }
                    await api.post(`/pages/${pageId}/blocks`, { type: 'code', content: code.trim() })
                  } else if (line.trim()) {
                    await api.post(`/pages/${pageId}/blocks`, { type: 'text', content: line })
                  }
                  i++
                }
              }
              loadPage()
              setImportOpen(false)
            } catch (err) {
              alert('Error al importar: ' + err.message)
            }
          }} style={{ width: '100%' }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportOpen(false)}>Cancelar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={shareDialogOpen} onClose={() => setShareDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Compartir página</DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontSize: 13, mb: 1 }}>Enlace público (solo lectura)</Typography>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <TextField size="small" fullWidth value={page?.public_id ? `${window.location.origin}/public/${page.public_id}` : ''}
                placeholder="Activar para generar enlace" sx={{ '& input': { fontSize: 13 } }} />
              <Button size="small" variant="contained" onClick={async () => {
                const res = await api.post(`/workspaces/${workspaceId}/pages/${pageId}/toggle-public`)
                loadPage()
              }} sx={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                {page?.public_id ? 'Desactivar' : 'Activar'}
              </Button>
            </Box>
          </Box>
          <Divider sx={{ my: 2 }} />
          <Box>
            <Typography variant="subtitle2" sx={{ fontSize: 13, mb: 1 }}>
              Enlace con permisos de edición
            </Typography>
            {shareToken ? (
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <TextField size="small" fullWidth value={`${window.location.origin}/public/share/${shareToken}`}
                  sx={{ '& input': { fontSize: 13 } }} />
                <Button size="small" color="error" onClick={async () => {
                  await api.delete(`/workspaces/${workspaceId}/pages/${pageId}/share`)
                  setShareToken(null)
                }} sx={{ whiteSpace: 'nowrap', fontSize: 12 }}>Revocar</Button>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <Select value={shareLevel} onChange={(e) => setShareLevel(e.target.value)} size="small" sx={{ fontSize: 13 }}>
                  <MenuItem value="view">Solo lectura</MenuItem>
                  <MenuItem value="edit">Puede editar</MenuItem>
                </Select>
                <Button size="small" variant="contained" onClick={async () => {
                  const res = await api.post(`/workspaces/${workspaceId}/pages/${pageId}/share`, null, { params: { level: shareLevel } })
                  setShareToken(res.data.token)
                }} sx={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                  Generar enlace
                </Button>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShareDialogOpen(false)}>Cerrar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
