import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, IconButton, Button, Menu, MenuItem, ListItemIcon, ListItemText,
  Checkbox, TextField, Chip, Tooltip, Avatar, Paper, List, ListItemButton, Select
} from '@mui/material'
import {
  DragIndicator, ContentCopy, Check as CheckIcon, Delete, ArrowForward, Add
} from '@mui/icons-material'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import InlineToolbar from './InlineToolbar'
import DatabaseBlock from './DatabaseBlock'
import SingleImageDropzone from './SingleImageDropzone'
import hljs from 'highlight.js'
import 'highlight.js/styles/github.css'
import CommentPanel from './CommentPanel'
import LinkPreview from './LinkPreview'
import api from '../services/api'

const SLASH_ITEMS = [
  { type: 'text', label: 'Texto', icon: '📝' },
  { type: 'heading1', label: 'Título 1', icon: '#' },
  { type: 'heading2', label: 'Título 2', icon: '##' },
  { type: 'heading3', label: 'Título 3', icon: '###' },
  { type: 'bulleted_list', label: 'Lista con viñetas', icon: '•' },
  { type: 'numbered_list', label: 'Lista numerada', icon: '1.' },
  { type: 'to_do', label: 'Lista de tareas', icon: '☐' },
  { type: 'toggle', label: 'Toggle', icon: '▶' },
  { type: 'quote', label: 'Cita', icon: '"' },
  { type: 'callout', label: 'Callout', icon: '💡' },
  { type: 'divider', label: 'Divisor', icon: '—' },
  { type: 'code', label: 'Código', icon: '</>' },
  { type: 'image', label: 'Imagen', icon: '🖼️' },
  { type: 'video', label: 'Video', icon: '🎬' },
  { type: 'file', label: 'Archivo', icon: '📎' },
  { type: 'audio', label: 'Audio', icon: '🎵' },
  { type: 'math', label: 'Fórmula matemática', icon: '∑' },
  { type: 'breadcrumb', label: 'Miga de pan', icon: '🔗' },
  { type: 'toc', label: 'Tabla de contenidos', icon: '📋' },
  { type: 'columns', label: 'Columnas', icon: '📰' },
  { type: 'table', label: 'Tabla simple', icon: '📊' },
  { type: 'template_button', label: 'Botón de plantilla', icon: '🔘' },
  { type: 'database', label: 'Base de datos', icon: '🗄️' },
  { type: 'page', label: 'Crear página', icon: '📄' },
]

const BLOCK_STYLES = {
  text: { fontSize: 16, fontWeight: 400 },
  heading1: { fontSize: 32, fontWeight: 700 },
  heading2: { fontSize: 24, fontWeight: 600 },
  heading3: { fontSize: 20, fontWeight: 600 },
  bulleted_list: { fontSize: 16, fontWeight: 400 },
  numbered_list: { fontSize: 16, fontWeight: 400 },
  to_do: { fontSize: 16, fontWeight: 400 },
  toggle: { fontSize: 16, fontWeight: 400 },
  quote: { fontSize: 16, fontWeight: 400, borderLeft: 3, borderColor: 'text.primary', pl: 2, fontStyle: 'italic' },
  callout: { fontSize: 16, fontWeight: 400, bgcolor: 'action.hover', borderRadius: 1, p: 2 },
}

export default function BlockItem({ block, pageId, onUpdate, onDelete, onConvert, userRole }) {
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}')
  const [content, setContent] = useState(block.content || '')
  const [type, setType] = useState(block.type || 'text')
  const [checked, setChecked] = useState(block.checked || false)
  const [showSlash, setShowSlash] = useState(false)
  const [slashFilter, setSlashFilter] = useState('')
  const [contextMenu, setContextMenu] = useState(null)
  const handleContextMenu = (e) => { e.preventDefault(); setContextMenu({ mouseX: e.clientX, mouseY: e.clientY }) }
  const contextMenuEl = (
    <Menu open={contextMenu !== null} onClose={() => setContextMenu(null)}
      anchorReference="anchorPosition"
      anchorPosition={contextMenu !== null ? { top: contextMenu.mouseY, left: contextMenu.mouseX } : undefined}>
      {SLASH_ITEMS.filter(i => i.type !== 'page').map(item => (
        <MenuItem key={item.type} dense onClick={() => handleContextAction(item.type)}
          sx={{ fontSize: 14 }}>
          <ListItemIcon sx={{ minWidth: 28, fontSize: 16 }}>{item.icon}</ListItemIcon>
          <ListItemText>{item.label}</ListItemText>
        </MenuItem>
      ))}
      <MenuItem dense onClick={() => handleContextAction('page')} sx={{ fontSize: 14 }}>
        <ListItemIcon sx={{ minWidth: 28, fontSize: 16 }}>📄</ListItemIcon>
        <ListItemText>Crear página</ListItemText>
      </MenuItem>
      <MenuItem dense onClick={() => handleContextAction('delete')} sx={{ fontSize: 14, color: 'error.main' }}>
        <ListItemIcon sx={{ minWidth: 28, fontSize: 16 }}><Delete fontSize="small" /></ListItemIcon>
        <ListItemText>Eliminar</ListItemText>
      </MenuItem>
    </Menu>
  )
  const [copied, setCopied] = useState(false)
  const [toggleOpen, setToggleOpen] = useState(false)
  const [colCount, setColCount] = useState(2)
  const [codeLang, setCodeLang] = useState('')
  const [fileUploading, setFileUploading] = useState(false)
  const [fileMeta, setFileMeta] = useState(null)
  const [commentOpen, setCommentOpen] = useState(false)
  const [commentAnchor, setCommentAnchor] = useState(null)
  const [commentCount, setCommentCount] = useState(0)
  const [mentionOpen, setMentionOpen] = useState(false)
  const [mentionSearch, setMentionSearch] = useState('')
  const [mentionUsers, setMentionUsers] = useState([])
  const [mentionPos, setMentionPos] = useState(null)
  const [mentionStart, setMentionStart] = useState(null)
  const mentionRef = useRef(null)
  const detectedUrl = (type === 'text' && content && !content.includes('<') && content.match(/^https?:\/\/[^\s]+$/)) ? content.match(/^https?:\/\/[^\s]+$/)[0] : null
  const mentionTimeoutRef = useRef(null)
  const editorRef = useRef(null)
  const slashRef = useRef(null)
  const debounceRef = useRef(null)
  const isInternalRef = useRef(false)
  const savedCursorRef = useRef(null)
  const navigate = useNavigate()

  const saveCursorPosition = (el) => {
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0) return null
    const range = sel.getRangeAt(0)
    if (!el.contains(range.startContainer)) return null
    let offset = 0
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let node
    while ((node = walker.nextNode())) {
      if (node === range.startContainer) {
        offset += range.startOffset
        break
      }
      offset += node.textContent.length
    }
    return offset
  }

  const restoreCursorPosition = (el, offset) => {
    if (offset === null || offset === undefined || !el) return
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let node
    let remaining = offset
    while ((node = walker.nextNode())) {
      const len = node.textContent.length
      if (remaining <= len) {
        const range = document.createRange()
        range.setStart(node, remaining)
        range.collapse(true)
        const sel = window.getSelection()
        sel.removeAllRanges()
        sel.addRange(range)
        return
      }
      remaining -= len
    }
    const range = document.createRange()
    range.selectNodeContents(el)
    range.collapse(false)
    const sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(range)
  }

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
    disabled: userRole === 'viewer'
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  useEffect(() => {
    const saved = savedCursorRef.current
    setContent(block.content || '')
    if (editorRef.current && !isInternalRef.current) {
      editorRef.current.innerHTML = block.content || ''
    }
    isInternalRef.current = false
    if (saved !== null && editorRef.current) {
      requestAnimationFrame(() => restoreCursorPosition(editorRef.current, saved))
    }
    savedCursorRef.current = null
  }, [block.content])
  useEffect(() => { setType(block.type || 'text') }, [block.type])
  useEffect(() => { setChecked(block.checked || false) }, [block.checked])
  useEffect(() => {
    if (block.type === 'file' && block.meta) {
      try { setFileMeta(JSON.parse(block.meta)) } catch {}
    }
  }, [block.meta, block.type])

  useEffect(() => {
    if (type !== 'divider' && type !== 'code' && type !== 'database' && type !== 'table' && type !== 'template_button') {
      api.get(`/blocks/${block.id}/comments`).then(res => setCommentCount(res.data.length)).catch(() => {})
    }
  }, [block.id, type])

  const saveContent = useCallback((newContent, newType) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      try {
        const payload = { content: newContent }
        if (newType) payload.type = newType
        await api.patch(`/pages/${pageId}/blocks/${block.id}`, payload)
        onUpdate()
      } catch (err) { console.error(err) }
    }, 1500)
  }, [pageId, block.id, onUpdate])

  const handleMentionSearch = useCallback(async (query) => {
    if (!query) { setMentionUsers([]); return }
    try {
      const res = await api.get(`/auth/users?q=${encodeURIComponent(query)}`)
      setMentionUsers(res.data.filter(u => u.id !== currentUser?.id))
    } catch (err) { console.error(err) }
  }, [])

  useEffect(() => {
    if (mentionSearch) {
      if (mentionTimeoutRef.current) clearTimeout(mentionTimeoutRef.current)
      mentionTimeoutRef.current = setTimeout(() => handleMentionSearch(mentionSearch), 200)
    }
    return () => { if (mentionTimeoutRef.current) clearTimeout(mentionTimeoutRef.current) }
  }, [mentionSearch, handleMentionSearch])

  const handleMentionSelect = async (user) => {
    if (mentionStart === null || !editorRef.current) return
    const range = document.createRange()
    const sel = window.getSelection()
    try {
      const textNode = document.createTextNode('\u00A0')
      const mentionSpan = document.createElement('span')
      mentionSpan.contentEditable = 'false'
      mentionSpan.style.cssText = 'background:#e8f0fe;color:#1967d2;border-radius:4px;padding:0 4px;font-size:14px'
      mentionSpan.textContent = `@${user.name || user.email}`
      const spaceNode = document.createTextNode('\u200B')

      const fullRange = document.createRange()
      fullRange.setStart(editorRef.current, 0)
      fullRange.setEnd(editorRef.current, editorRef.current.childNodes.length || 0)
      const fullText = fullRange.toString()
      const atPos = fullText.lastIndexOf('@', mentionStart)

      if (atPos >= 0) {
        const walker = document.createTreeWalker(editorRef.current, NodeFilter.SHOW_TEXT, null, false)
        let node
        let charCount = 0
        while (node = walker.nextNode()) {
          const nextCount = charCount + node.textContent.length
          if (nextCount > atPos) {
            const localStart = atPos - charCount
            const endLocal = localStart + mentionSearch.length + 1
            const before = node.textContent.slice(0, localStart)
            const after = node.textContent.slice(endLocal)
            node.textContent = before + after
            if (after) {
              const parent = node.parentNode
              parent.insertBefore(textNode, node.nextSibling)
              parent.insertBefore(mentionSpan, textNode.nextSibling)
              parent.insertBefore(spaceNode, mentionSpan.nextSibling)
            } else {
              const parent = node.parentNode
              parent.insertBefore(mentionSpan, node.nextSibling)
              mentionSpan.after(spaceNode)
            }
            break
          }
          charCount = nextCount
        }
      }
    } catch (e) { console.error(e) }

    try {
      await api.post('/notifications/mention', {
        mentioned_user_id: user.id,
        page_id: pageId,
        block_id: block.id
      })
    } catch (err) { console.error(err) }

    setMentionOpen(false)
    setMentionSearch('')
    setMentionStart(null)

    const newHtml = editorRef.current.innerHTML
    setContent(newHtml)
    saveContent(newHtml)
  }

  const handleInput = (e) => {
    if (type === 'code' && editorRef.current) {
      savedCursorRef.current = saveCursorPosition(editorRef.current)
    }
    const html = e.currentTarget.innerHTML
    isInternalRef.current = true
    setContent(html)
    saveContent(html)

    if (type === 'text') {
      clearTimeout(aiDebounce.current)
      aiDebounce.current = setTimeout(() => fetchAiSuggestions(e.currentTarget.textContent), 600)
    }

    const sel = window.getSelection()
    const text = e.currentTarget.textContent

    if (sel.rangeCount) {
      const r = sel.getRangeAt(0)
      const beforeText = text.slice(0, r.startOffset)
      const atIdx = beforeText.lastIndexOf('@')
      if (atIdx >= 0) {
        const afterAt = beforeText.slice(atIdx + 1)
        if (!afterAt.includes(' ') && !afterAt.includes('\n')) {
          setMentionSearch(afterAt)
          setMentionStart(r.startOffset)
          const rect = r.getBoundingClientRect()
          setMentionPos({ top: rect.bottom + window.scrollY + 4, left: rect.left + window.scrollX })
          setMentionOpen(true)
        } else {
          setMentionOpen(false)
        }
      } else {
        setMentionOpen(false)
      }
    }

    if (text === '/' && type === 'text') {
      setShowSlash(true)
      setSlashFilter('')
    } else if (text.startsWith('/') && showSlash) {
      setSlashFilter(text.slice(1))
    } else {
      handleMarkdownShortcut(text, e)
    }
  }

  const handleMarkdownShortcut = (text, e) => {
    if (!text) return
    const shortcuts = {
      '# ': 'heading1', '## ': 'heading2', '### ': 'heading3',
      '- ': 'bulleted_list', '[] ': 'to_do', '```': 'code',
    }
    for (const [key, val] of Object.entries(shortcuts)) {
      if (text.startsWith(key)) {
        if (e && e.currentTarget) e.currentTarget.innerHTML = ''
        setContent('')
        setType(val)
        onConvert(block.id, val)
        saveContent('', val)
        return
      }
    }
  }

  const handleSlashSelect = async (item) => {
    setShowSlash(false)
    if (item.type === 'page') {
      const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
      try {
        const suggestedTitle = content.replace(/<[^>]*>/g, '') || 'Nueva página'
        const res = await api.post(`/workspaces/${wsId}/pages`, {
          title: suggestedTitle, parent_id: pageId
        })
        const newPage = res.data
        await api.patch(`/pages/${pageId}/blocks/${block.id}`, {
          type: 'page', content: String(newPage.id),
          meta: JSON.stringify({ title: newPage.title, icon: newPage.icon })
        })
        onUpdate()
      } catch (err) { console.error(err) }
    } else if (item.type === 'template_button') {
      const templateName = prompt('Nombre de la plantilla:', 'Mi plantilla')
      if (!templateName) return
      const currentBlocks = []
      try {
        const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
        const res = await api.get(`/workspaces/${wsId}/pages/${pageId}`)
        currentBlocks.push(...(res.data.blocks || []).slice(0, 20).map(b => ({
          type: b.type, content: b.content, checked: b.checked, meta: b.meta
        })))
      } catch (e) {}
      const meta = JSON.stringify({ name: templateName, blocks: currentBlocks })
      setType(item.type)
      setContent(templateName)
      if (editorRef.current) editorRef.current.innerHTML = templateName
      onConvert(block.id, item.type)
      saveContent(templateName, item.type)
      try {
        await api.patch(`/pages/${pageId}/blocks/${block.id}`, { meta, content: templateName })
      } catch (err) { console.error(err) }
    } else if (item.type === 'table') {
      const defaultTable = `<table style="width:100%;border-collapse:collapse;font-size:14px">
        <thead><tr>${Array(3).fill('').map(() => '<th style="border:1px solid #ccc;padding:6px;font-weight:600;background:#f8f9fa">Columna</th>').join('')}</tr></thead>
        <tbody>${Array(2).fill('').map(() => '<tr>' + Array(3).fill('').map(() => '<td style="border:1px solid #ccc;padding:6px">Celda</td>').join('') + '</tr>').join('')}</tbody>
      </table>`
      setType(item.type)
      setContent(defaultTable)
      if (editorRef.current) editorRef.current.innerHTML = defaultTable
      onConvert(block.id, item.type)
      saveContent(defaultTable, item.type)
    } else {
      setType(item.type)
      setContent('')
      if (editorRef.current) editorRef.current.innerHTML = ''
      onConvert(block.id, item.type)
      saveContent('', item.type)
    }
  }

  const handleContextAction = (action) => {
    setContextMenu(null)
    if (action === 'delete') {
      onDelete(block.id)
    } else if (action === 'page') {
      handleSlashSelect({ type: 'page' })
    } else {
      setType(action)
      setContent('')
      if (editorRef.current) editorRef.current.innerHTML = ''
      onConvert(block.id, action)
      saveContent('', action)
    }
  }

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(content.replace(/<[^>]*>/g, ''))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) { console.error(err) }
  }

  const handleBlockFileUpload = async (file) => {
    if (!file || !pageId || !block.id) return
    setFileUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await api.post(`/pages/${pageId}/blocks/${block.id}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      if (res.data.meta) {
        try { setFileMeta(JSON.parse(res.data.meta)) } catch {}
      }
      setContent(res.data.content || '')
      saveContent(res.data.content || '', 'file')
      onUpdate()
    } catch (err) { console.error(err) }
    setFileUploading(false)
  }

  const handleRemoveFile = async () => {
    setContent('')
    setFileMeta(null)
    saveContent('', 'file')
    try {
      await api.patch(`/pages/${pageId}/blocks/${block.id}`, { content: '', meta: null })
      onUpdate()
    } catch (err) { console.error(err) }
  }

  const [aiSuggestions, setAiSuggestions] = useState(null)
  const [aiSuggestionPos, setAiSuggestionPos] = useState(null)
  const aiDebounce = useRef(null)

  const fetchAiSuggestions = useCallback(async (text) => {
    if (!text || text.trim().split(/\s+/).length < 3) { setAiSuggestions(null); return }
    try {
      const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
      const res = await api.get(`/workspaces/${wsId}/ai-ask/autocomplete`, { params: { text: text.trim() } })
      if (res.data.suggestions?.length > 0) {
        setAiSuggestions(res.data.suggestions)
      } else {
        setAiSuggestions(null)
      }
    } catch { setAiSuggestions(null) }
  }, [])

  const handleKeyDown = (e) => {
    if (e.key === 'Tab' && aiSuggestions?.length > 0) {
      e.preventDefault()
      if (editorRef.current) {
        editorRef.current.innerHTML = aiSuggestions[0]
        saveContent(aiSuggestions[0])
      }
      setAiSuggestions(null)
      return
    }
    if (e.key === 'Enter' && !e.shiftKey && type !== 'code') {
      e.preventDefault()
      const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
      api.post(`/pages/${pageId}/blocks`, { type: 'text', content: '', page_id: pageId }).then(() => {
        onUpdate()
      }).catch(() => {})
    }
    if (e.key === 'Backspace' && !content.replace(/<[^>]*>/g, '').trim()) {
      e.preventDefault()
      onDelete(block.id)
    }
  }

  const handleCheckbox = async () => {
    const newVal = !checked
    setChecked(newVal)
    try {
      await api.patch(`/pages/${pageId}/blocks/${block.id}`, { checked: newVal })
    } catch (err) { console.error(err) }
  }

  const filteredSlash = SLASH_ITEMS.filter(item =>
    item.label.toLowerCase().includes(slashFilter.toLowerCase()) || item.type.includes(slashFilter)
  )

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (slashRef.current && !slashRef.current.contains(e.target)) setShowSlash(false)
      if (mentionRef.current && !mentionRef.current.contains(e.target)) setMentionOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  let blockContent = null
  const sharedProps = { ref: setNodeRef, style, onContextMenu: handleContextMenu }

  if (type === 'divider') {
    blockContent = (
      <Box {...sharedProps} sx={{ my: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, opacity: 0, '&:hover': { opacity: 1 }, '.group:hover &': { opacity: 0.6 } }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        <Box sx={{ flex: 1, height: 1, bgcolor: 'divider' }} />
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'code') {
    const rawText = (content || '').replace(/<[^>]*>/g, '')
    let highlighted = rawText
    try {
      if (codeLang) {
        const langResult = hljs.highlight(rawText, { language: codeLang })
        highlighted = langResult.value
      } else {
        const autoResult = hljs.highlightAuto(rawText)
        highlighted = autoResult.value
      }
    } catch (e) { highlighted = rawText.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') }

    const LANGUAGES = ['', 'javascript', 'python', 'html', 'css', 'sql', 'json', 'typescript', 'bash', 'java', 'cpp', 'go', 'rust', 'ruby', 'php']

    return (
      <Box ref={setNodeRef} style={style} className="group" onContextMenu={handleContextMenu}
        sx={{ position: 'relative', my: 1, borderRadius: 1, bgcolor: '#f8f9fa',
          border: '1px solid #e9ecef', overflow: 'hidden' }}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: 4, top: 4, zIndex: 1, opacity: 0.4,
              '&:hover': { opacity: 1 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.5,
          bgcolor: '#f0f0f0', borderBottom: '1px solid #e0e0e0' }}>
          {userRole !== 'viewer' && (
            <Select size="small" value={codeLang} onChange={(e) => setCodeLang(e.target.value)}
              displayEmpty sx={{ fontSize: 11, height: 24, '& .MuiSelect-select': { py: 0 } }}>
              <MenuItem value="" sx={{ fontSize: 11 }}>Auto</MenuItem>
              {LANGUAGES.filter(Boolean).map(l => (
                <MenuItem key={l} value={l} sx={{ fontSize: 11 }}>{l}</MenuItem>
              ))}
            </Select>
          )}
          <Box sx={{ flex: 1 }} />
          <Tooltip title={copied ? 'Copiado' : 'Copiar'}>
            <IconButton size="small" onClick={handleCopyCode}
              sx={{ bgcolor: 'rgba(255,255,255,0.8)', backdropFilter: 'blur(4px)',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.95)' } }}>
              {copied ? <CheckIcon sx={{ fontSize: 16, color: 'success.main' }} /> :
                <ContentCopy sx={{ fontSize: 16 }} />}
            </IconButton>
          </Tooltip>
        </Box>
        <Box sx={{ p: 2, pt: 1, position: 'relative' }}>
          <Box
            ref={editorRef}
            contentEditable={userRole !== 'viewer'}
            suppressContentEditableWarning
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            onBlur={() => { if (editorRef.current) { const text = editorRef.current.textContent || ''; setContent(text); saveContent(text) } }}
            dangerouslySetInnerHTML={{ __html: highlighted }}
            sx={{ fontFamily: 'monospace', fontSize: 14, whiteSpace: 'pre-wrap',
              outline: 'none', minHeight: 40, color: '#333' }}
          />
        </Box>
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'page') {
    let pageData = { title: 'Cargando...', icon: '📄' }
    try {
      if (block.meta) pageData = JSON.parse(block.meta)
    } catch (e) {}
    return (
      <Box ref={setNodeRef} style={style} className="group" onContextMenu={handleContextMenu}
        sx={{ position: 'relative', my: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, opacity: 0, '&:hover': { opacity: 1 }, '.group:hover &': { opacity: 0.6 },
              touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        <Box onClick={() => navigate(`/page/${block.content}`)}
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, cursor: 'pointer',
            borderRadius: 1, px: 1, py: 0.5,
            '&:hover': { bgcolor: 'rgba(55,53,47,0.08)', textDecoration: 'underline' } }}>
          <Typography variant="body2">{pageData.icon || '📄'}</Typography>
          <Typography variant="body1" sx={{ fontSize: 16, color: 'text.primary' }}>
            {pageData.title || 'Sin título'}
          </Typography>
        </Box>
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'database') {
    return (
      <Box ref={setNodeRef} style={style} className="group" sx={{ position: 'relative', my: 1 }} onContextMenu={handleContextMenu}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, top: 12, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab', zIndex: 2 }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        <DatabaseBlock block={block} pageId={pageId} onUpdate={onUpdate} userRole={userRole} />
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'toc') {
    return (
      <Box ref={setNodeRef} style={style} onContextMenu={handleContextMenu} sx={{ my: 1, p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
        <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>📋 Tabla de contenidos</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Los encabezados aparecerán aquí automáticamente...
        </Typography>
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'columns') {
    const cols = colCount
    return (
      <Box ref={setNodeRef} style={style} className="group" sx={{ position: 'relative', my: 1 }} onContextMenu={handleContextMenu}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        <Box sx={{ display: 'flex', gap: 2 }}>
          {Array.from({ length: cols }).map((_, i) => (
            <Box key={i} sx={{ flex: 1, p: 1.5, bgcolor: 'action.hover', borderRadius: 1, minHeight: 60 }}
              contentEditable={userRole !== 'viewer'} suppressContentEditableWarning
              dangerouslySetInnerHTML={{ __html: i === 0 ? content : '' }} />
          ))}
        </Box>
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'table') {
    return (
      <Box ref={setNodeRef} style={style} className="group" sx={{ position: 'relative', my: 1 }} onContextMenu={handleContextMenu}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, top: 4, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        <Box sx={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}
            contentEditable={userRole !== 'viewer'} suppressContentEditableWarning
            dangerouslySetInnerHTML={{ __html: content || '<tbody><tr><td style="border:1px solid #ccc;padding:6px"> </td></tr></tbody>' }} />
        </Box>
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'template_button') {
    let templateData = {}
    try {
      if (block.meta) templateData = JSON.parse(block.meta)
    } catch (e) {}
    const templateName = templateData.name || content || 'Plantilla'
    const blockCount = (templateData.blocks || []).length

    const handleApplyTemplate = async () => {
      try {
        const res = await api.post(`/pages/${pageId}/blocks/${block.id}/apply-template`)
        const newPage = res.data
        navigate(`/page/${newPage.page_id}`)
        onUpdate()
      } catch (err) { console.error(err) }
    }

    return (
      <Box ref={setNodeRef} style={style} className="group"
        sx={{ position: 'relative', my: 1 }} onContextMenu={handleContextMenu}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, top: 4, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        <Button variant="outlined" startIcon={<Add />}
          onClick={handleApplyTemplate}
          sx={{ textTransform: 'none', borderRadius: 2, px: 2, py: 1, fontSize: 14, width: '100%',
            borderStyle: 'dashed', justifyContent: 'flex-start',
            '&:hover': { borderStyle: 'dashed', bgcolor: 'action.hover' } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>+ {templateName}</Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {blockCount} bloques
            </Typography>
          </Box>
        </Button>
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'image') {
    const imgUrl = content.replace(/<[^>]*>/g, '').trim()
    return (
      <Box ref={setNodeRef} style={style} className="group" sx={{ position: 'relative', my: 1 }} onContextMenu={handleContextMenu}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, top: 4, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        {imgUrl.startsWith('http') ? (
          <Box component="img" src={imgUrl} alt="" sx={{ maxWidth: '100%', borderRadius: 1, maxHeight: 400 }} />
        ) : userRole !== 'viewer' ? (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <TextField size="small" placeholder="Pegar URL de imagen..."
              value={imgUrl.includes('http') ? '' : imgUrl}
              onChange={(e) => { const v = e.target.value; if (v.startsWith('http')) { setContent(v); saveContent(v) } }}
              sx={{ flex: 1, '& input': { fontSize: 13 } }} />
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>o solta una imagen aquí</Typography>
          </Box>
        ) : null}
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'video') {
    const videoUrl = content.replace(/<[^>]*>/g, '').trim()
    const embedUrl = videoUrl.includes('youtube') || videoUrl.includes('vimeo') ? videoUrl.replace(/.*(?:youtu\.be\/|youtube\.com\/watch\?v=|vimeo\.com\/)/, 'https://www.youtube.com/embed/') : videoUrl
    return (
      <Box ref={setNodeRef} style={style} className="group" sx={{ position: 'relative', my: 1 }} onContextMenu={handleContextMenu}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, top: 4, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        {videoUrl.startsWith('http') ? (
          <Box sx={{ position: 'relative', pb: '56.25%', height: 0 }}>
            <iframe src={embedUrl} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderRadius: 1 }} allowFullScreen title="video" />
          </Box>
        ) : userRole !== 'viewer' ? (
          <TextField size="small" fullWidth placeholder="Pegar URL de video (YouTube, Vimeo...)"
            value={videoUrl}
            onChange={(e) => { const v = e.target.value; if (v.startsWith('http')) { setContent(v); saveContent(v) } }}
            sx={{ '& input': { fontSize: 13 } }} />
        ) : null}
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'file') {
    const fileUrl = content.replace(/<[^>]*>/g, '').trim()
    const fileName = fileMeta?.filename || fileUrl.split('/').pop() || ''
    const fileSize = fileMeta?.size
    return (
      <Box ref={setNodeRef} style={style} className="group" sx={{ position: 'relative', my: 1 }} onContextMenu={handleContextMenu}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, top: 4, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        {fileUrl ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Typography sx={{ fontSize: 24 }}>📎</Typography>
            <Box sx={{ flex: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>{fileName || 'Archivo'}</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {fileSize ? (fileSize > 1024 * 1024 ? `${(fileSize / 1024 / 1024).toFixed(1)} MB` : `${(fileSize / 1024).toFixed(1)} KB`) : fileUrl}
              </Typography>
            </Box>
            <Box component="a" href={`/${fileUrl}`} target="_blank" download
              sx={{ textDecoration: 'none' }}>
              <IconButton size="small"><Typography sx={{ fontSize: 12 }}>⬇</Typography></IconButton>
            </Box>
            {userRole !== 'viewer' && (
              <IconButton size="small" onClick={handleRemoveFile} sx={{ color: 'text.secondary' }}>
                <Delete sx={{ fontSize: 16 }} />
              </IconButton>
            )}
          </Box>
        ) : userRole !== 'viewer' ? (
          <Box sx={{ p: 1, border: '2px dashed', borderColor: fileUploading ? 'primary.main' : 'divider',
            borderRadius: 1, bgcolor: fileUploading ? 'action.hover' : 'transparent', transition: 'all 0.2s' }}>
            <SingleImageDropzone value={null} onChange={handleBlockFileUpload} disabled={fileUploading}
              width="100%" height={80} />
          </Box>
        ) : null}
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'audio') {
    const audioUrl = content.replace(/<[^>]*>/g, '').trim()
    return (
      <Box ref={setNodeRef} style={style} className="group" sx={{ position: 'relative', my: 1 }} onContextMenu={handleContextMenu}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, top: 4, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        {audioUrl.startsWith('http') ? (
          <Box component="audio" src={audioUrl} controls sx={{ width: '100%' }} />
        ) : userRole !== 'viewer' ? (
          <TextField size="small" fullWidth placeholder="Pegar URL de audio..."
            onChange={(e) => { const v = e.target.value; if (v.startsWith('http')) { setContent(v); saveContent(v) } }}
            sx={{ '& input': { fontSize: 13 } }} />
        ) : null}
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'math') {
    const formula = content.replace(/<[^>]*>/g, '').trim() || 'E = mc^2'
    return (
      <Box ref={setNodeRef} style={style} className="group" sx={{ position: 'relative', my: 1 }} onContextMenu={handleContextMenu}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, top: 4, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        <Box ref={editorRef} contentEditable={userRole !== 'viewer'} suppressContentEditableWarning
          onInput={handleInput} onKeyDown={handleKeyDown}
          sx={{ fontFamily: '"Times New Roman", serif', fontSize: 20, fontStyle: 'italic',
            textAlign: 'center', py: 1.5, outline: 'none', minHeight: 32 }}
        />
        {contextMenuEl}
      </Box>
    )
  }

  if (type === 'breadcrumb') {
    return (
      <Box ref={setNodeRef} style={style} className="group" onContextMenu={handleContextMenu}
        sx={{ position: 'relative', my: 0.5 }}>
        {userRole !== 'viewer' && (
          <IconButton size="small" {...attributes} {...listeners}
            sx={{ position: 'absolute', left: -26, top: 0, opacity: 0, '&:hover': { opacity: 1 },
              '.group:hover &': { opacity: 0.6 }, touchAction: 'none', cursor: 'grab' }}>
            <DragIndicator sx={{ fontSize: 16 }} />
          </IconButton>
        )}
        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
          📍 Página actual
        </Typography>
        {contextMenuEl}
      </Box>
    )
  }

  const blockStyle = BLOCK_STYLES[type] || BLOCK_STYLES.text

  return (
    <Box ref={setNodeRef} style={style} className="group"
      sx={{ position: 'relative', my: 0.25, display: 'flex', alignItems: 'flex-start',
        mx: -1, px: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}>
      {userRole !== 'viewer' && (
        <IconButton size="small" {...attributes} {...listeners}
          onClick={(e) => { setContextMenu({ mouseX: e.clientX, mouseY: e.clientY }) }}
          sx={{ position: 'absolute', left: -26, top: 4, opacity: 0, '&:hover': { opacity: 1 },
            '.group:hover &': { opacity: 0.5 }, touchAction: 'none', cursor: 'grab' }}>
          <DragIndicator sx={{ fontSize: 16 }} />
        </IconButton>
      )}

      {userRole !== 'viewer' && type !== 'divider' && type !== 'code' && type !== 'database' && type !== 'table' && type !== 'template_button' && (
        <IconButton size="small"
          onClick={(e) => { setCommentAnchor(e.currentTarget); setCommentOpen(true) }}
          sx={{ position: 'absolute', left: -46, top: 4, opacity: 0, '&:hover': { opacity: 1 },
            '.group:hover &': { opacity: 0.5 }, p: 0.5 }}>
          <Box component="span" sx={{ fontSize: 14, position: 'relative' }}>
            💬
            {commentCount > 0 && (
              <Box component="span" sx={{
                position: 'absolute', top: -6, right: -8, bgcolor: 'error.main',
                color: 'white', borderRadius: '50%', width: 14, height: 14,
                fontSize: 9, display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>{commentCount}</Box>
            )}
          </Box>
        </IconButton>
      )}

      <CommentPanel blockId={block.id} open={commentOpen} anchorEl={commentAnchor}
        onClose={() => { setCommentOpen(false); setCommentAnchor(null) }} onUpdate={() => {}} />

      {(type === 'bulleted_list') && (
        <Typography sx={{ mr: 1, mt: 0.6, fontSize: 16 }}>•</Typography>
      )}
      {type === 'numbered_list' && (
        <Typography sx={{ mr: 1, mt: 0.6, fontSize: 16, minWidth: 20 }}>1.</Typography>
      )}
      {type === 'to_do' && (
        <Checkbox checked={checked} onChange={handleCheckbox} size="small" sx={{ py: 0, mr: 0.5 }}
          disabled={userRole === 'viewer'} />
      )}
      {type === 'toggle' && (
        <IconButton size="small" onClick={() => setToggleOpen(!toggleOpen)} sx={{ mr: 0.25, mt: 0.25 }}>
          <ArrowForward sx={{ fontSize: 14, transform: toggleOpen ? 'rotate(90deg)' : 'rotate(0deg)',
            transition: '0.2s' }} />
        </IconButton>
      )}

      {type === 'callout' ? (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, flex: 1, ...blockStyle }}>
          <Typography sx={{ fontSize: 20, mt: 0.25 }}>💡</Typography>
          <Box ref={editorRef}
            contentEditable={userRole !== 'viewer'} suppressContentEditableWarning
            onInput={handleInput} onKeyDown={handleKeyDown}
            sx={{ outline: 'none', flex: 1, minHeight: 24 }}
          />
        </Box>
      ) : (
        <Box sx={{ flex: 1, position: 'relative' }}>
          <Box ref={editorRef}
            id={type?.startsWith('heading') ? `heading-${block.id}` : undefined}
            contentEditable={userRole !== 'viewer'} suppressContentEditableWarning
            onInput={handleInput} onKeyDown={handleKeyDown}
            sx={{ ...blockStyle, outline: 'none', minHeight: 24, py: 0.25 }}
          />
          {detectedUrl && <LinkPreview url={detectedUrl} />}
          {aiSuggestions && type === 'text' && (
            <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: 11, mt: 0.5, display: 'block' }}>
              ⚡ {aiSuggestions[0]?.substring(0, 60)}... <Box component="span" sx={{ color: 'primary.light' }}>[Tab]</Box>
            </Typography>
          )}
          {toggleOpen && type === 'toggle' && (
            <Box sx={{ pl: 3, mt: 1 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
                Contenido del toggle...
              </Typography>
            </Box>
          )}
        </Box>
      )}

      <InlineToolbar editorRef={editorRef} />

      {mentionOpen && mentionPos && (
        <Paper ref={mentionRef} sx={{
          position: 'fixed', top: mentionPos.top, left: mentionPos.left, zIndex: 9999,
          minWidth: 200, maxHeight: 200, overflow: 'auto', borderRadius: 2, boxShadow: 3,
          border: 1, borderColor: 'divider'
        }}>
          {mentionUsers.length === 0 ? (
            <Typography variant="body2" sx={{ p: 1.5, color: 'text.secondary', fontSize: 13 }}>
              Escribí para buscar...
            </Typography>
          ) : mentionUsers.map(u => (
            <ListItemButton key={u.id} dense onClick={() => handleMentionSelect(u)} sx={{ gap: 1, fontSize: 13 }}>
              <Avatar sx={{ width: 24, height: 24, fontSize: 11 }}>{(u.name || '?')[0].toUpperCase()}</Avatar>
              <Box>
                <Typography variant="body2" sx={{ fontSize: 13 }}>{u.name || u.email}</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>{u.role}</Typography>
              </Box>
            </ListItemButton>
          ))}
        </Paper>
      )}

      <Menu open={contextMenu !== null} onClose={() => setContextMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={contextMenu !== null ? { top: contextMenu.mouseY, left: contextMenu.mouseX } : undefined}>
        {SLASH_ITEMS.filter(i => i.type !== 'page').map(item => (
          <MenuItem key={item.type} dense onClick={() => handleContextAction(item.type)}
            sx={{ fontSize: 14 }}>
            <ListItemIcon sx={{ minWidth: 28, fontSize: 16 }}>{item.icon}</ListItemIcon>
            <ListItemText>{item.label}</ListItemText>
          </MenuItem>
        ))}
        <MenuItem dense onClick={() => handleContextAction('page')} sx={{ fontSize: 14 }}>
          <ListItemIcon sx={{ minWidth: 28, fontSize: 16 }}>📄</ListItemIcon>
          <ListItemText>Crear página</ListItemText>
        </MenuItem>
        <MenuItem dense onClick={() => handleContextAction('delete')} sx={{ fontSize: 14, color: 'error.main' }}>
          <ListItemIcon sx={{ minWidth: 28, fontSize: 16 }}><Delete fontSize="small" /></ListItemIcon>
          <ListItemText>Eliminar</ListItemText>
        </MenuItem>
      </Menu>

      {showSlash && (
        <Box ref={slashRef} sx={{
          position: 'absolute', left: 0, top: '100%', zIndex: 9999, mt: 0.5,
          bgcolor: 'background.paper', borderRadius: 2, boxShadow: 3,
          maxHeight: 300, overflow: 'auto', minWidth: 280, border: 1, borderColor: 'divider'
        }}>
          {filteredSlash.map(item => (
            <MenuItem key={item.type} dense onClick={() => handleSlashSelect(item)} sx={{ fontSize: 14 }}>
              <ListItemIcon sx={{ minWidth: 28, fontSize: 16 }}>{item.icon}</ListItemIcon>
              <ListItemText>{item.label}</ListItemText>
            </MenuItem>
          ))}
        </Box>
      )}
    </Box>
  )
}
