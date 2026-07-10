import { useState, useEffect, useCallback } from 'react'
import { Box, IconButton, ToggleButtonGroup, ToggleButton, Tooltip, TextField, Button, Popover } from '@mui/material'
import {
  FormatBold, FormatItalic, FormatUnderlined, StrikethroughS, Code, Link, Palette, BorderColor
} from '@mui/icons-material'

const TEXT_COLORS = ['#000000', '#d73a49', '#e36209', '#b08800', '#22863a', '#005cc5', '#032f62', '#6f42c1', '#6a737d', '#ffffff']
const HIGHLIGHT_COLORS = ['transparent', '#ffc7c7', '#ffe6b3', '#fff9c4', '#c8e6c9', '#bbdefb', '#e1bee7', '#d7ccc8', '#cfd8dc', '#f5f5f5']

export default function InlineToolbar({ editorRef }) {
  const [position, setPosition] = useState(null)
  const [linkDialog, setLinkDialog] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [colorAnchor, setColorAnchor] = useState(null)
  const [highlightAnchor, setHighlightAnchor] = useState(null)

  const getSelectedText = () => {
    const sel = window.getSelection()
    if (!sel.rangeCount || sel.isCollapsed) return null
    const range = sel.getRangeAt(0)
    if (!editorRef.current || !editorRef.current.contains(range.commonAncestorContainer)) return null
    return { range, text: sel.toString() }
  }

  const applyStyle = useCallback((command, value = null) => {
    const sel = window.getSelection()
    if (!sel.rangeCount) return
    document.execCommand(command, false, value)
    if (editorRef.current) editorRef.current.focus()
    setPosition(null)
  }, [editorRef])

  useEffect(() => {
    const handleMouseUp = () => {
      setTimeout(() => {
        const sel = getSelectedText()
        if (sel && sel.text.length > 0) {
          const rect = sel.range.getBoundingClientRect()
          setPosition({
            top: rect.top - 45 + window.scrollY,
            left: rect.left + rect.width / 2 + window.scrollX,
          })
        } else {
          setPosition(null)
        }
      }, 10)
    }
    document.addEventListener('mouseup', handleMouseUp)
    return () => document.removeEventListener('mouseup', handleMouseUp)
  }, [])

  if (!position) return null

  return (
    <>
      <Box sx={{
        position: 'fixed', top: position.top, left: position.left,
        transform: 'translateX(-50%)', zIndex: 9999,
        background: 'rgba(30, 30, 30, 0.85)', backdropFilter: 'blur(12px)',
        borderRadius: 2, px: 0.5, py: 0.3, display: 'flex', gap: 0.25,
        boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
      }}>
        <Tooltip title="Negrita (Ctrl+B)"><IconButton size="small" sx={{ color: '#fff' }}
          onMouseDown={(e) => { e.preventDefault(); applyStyle('bold') }}>
          <FormatBold sx={{ fontSize: 18 }} /></IconButton></Tooltip>
        <Tooltip title="Cursiva (Ctrl+I)"><IconButton size="small" sx={{ color: '#fff' }}
          onMouseDown={(e) => { e.preventDefault(); applyStyle('italic') }}>
          <FormatItalic sx={{ fontSize: 18 }} /></IconButton></Tooltip>
        <Tooltip title="Subrayado (Ctrl+U)"><IconButton size="small" sx={{ color: '#fff' }}
          onMouseDown={(e) => { e.preventDefault(); applyStyle('underline') }}>
          <FormatUnderlined sx={{ fontSize: 18 }} /></IconButton></Tooltip>
        <Tooltip title="Tachado (Ctrl+Shift+S)"><IconButton size="small" sx={{ color: '#fff' }}
          onMouseDown={(e) => { e.preventDefault(); applyStyle('strikeThrough') }}>
          <StrikethroughS sx={{ fontSize: 18 }} /></IconButton></Tooltip>
        <Tooltip title="Código"><IconButton size="small" sx={{ color: '#fff' }}
          onMouseDown={(e) => { e.preventDefault(); const selText = window.getSelection().toString(); const escaped = selText.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); applyStyle('insertHTML', '<code>' + escaped + '</code>') }}>
          <Code sx={{ fontSize: 18 }} /></IconButton></Tooltip>
        <Tooltip title="Enlace"><IconButton size="small" sx={{ color: '#fff' }}
          onClick={() => setLinkDialog(true)}>
          <Link sx={{ fontSize: 18 }} /></IconButton></Tooltip>
        <Tooltip title="Color de texto"><IconButton size="small" sx={{ color: '#fff' }}
          onClick={(e) => setColorAnchor(e.currentTarget)}>
          <Palette sx={{ fontSize: 18 }} /></IconButton></Tooltip>
        <Tooltip title="Resaltado"><IconButton size="small" sx={{ color: '#fff' }}
          onClick={(e) => setHighlightAnchor(e.currentTarget)}>
          <BorderColor sx={{ fontSize: 18 }} /></IconButton></Tooltip>
      </Box>
      {linkDialog && (
        <Box sx={{
          position: 'fixed', top: position.top + 50, left: position.left,
          transform: 'translateX(-50%)', zIndex: 9999, display: 'flex', gap: 0.5,
          bgcolor: 'rgba(30,30,30,0.9)', p: 1, borderRadius: 2,
        }}>
          <TextField size="small" placeholder="https://..." value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            sx={{ '& input': { color: '#fff', fontSize: 13 } }} />
          <Button size="small" variant="contained" onClick={() => {
            if (linkUrl) applyStyle('createLink', linkUrl)
            setLinkDialog(false)
            setLinkUrl('')
          }}>Aplicar</Button>
        </Box>
      )}
      <Popover open={Boolean(colorAnchor)} anchorEl={colorAnchor}
        onClose={() => setColorAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Box sx={{ display: 'flex', gap: 0.3, p: 1, flexWrap: 'wrap', width: 200 }}>
          {TEXT_COLORS.map(c => (
            <Box key={c} onClick={() => { applyStyle('foreColor', c); setColorAnchor(null) }}
              sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: c, cursor: 'pointer',
                border: c === '#ffffff' ? '2px solid #ccc' : '2px solid transparent',
                '&:hover': { transform: 'scale(1.2)' } }} />
          ))}
        </Box>
      </Popover>
      <Popover open={Boolean(highlightAnchor)} anchorEl={highlightAnchor}
        onClose={() => setHighlightAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Box sx={{ display: 'flex', gap: 0.3, p: 1, flexWrap: 'wrap', width: 200 }}>
          {HIGHLIGHT_COLORS.map(c => (
            <Box key={c} onClick={() => { applyStyle('hiliteColor', c === 'transparent' ? null : c); setHighlightAnchor(null) }}
              sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: c === 'transparent' ? '#fff' : c, cursor: 'pointer',
                border: c === 'transparent' ? '2px dashed #999' : '2px solid transparent',
                '&:hover': { transform: 'scale(1.2)' } }} />
          ))}
        </Box>
      </Popover>
    </>
  )
}
