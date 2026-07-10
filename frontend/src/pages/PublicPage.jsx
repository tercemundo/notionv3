import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Box, Typography, Button, Chip } from '@mui/material'
import { Lock, Download } from '@mui/icons-material'
import api from '../services/api'

export default function PublicPage() {
  const { publicId } = useParams()
  const [page, setPage] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get(`/public/${publicId}`)
        setPage(res.data)
      } catch (err) {
        setError('Página no encontrada o no disponible')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [publicId])

  const exportMarkdown = () => {
    if (!page) return
    let md = `# ${page.title}\n\n`
    ;(page.blocks || []).forEach(b => {
      const text = (b.content || '').replace(/<[^>]*>/g, '')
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
        default: md += `${text}\n\n`; break
      }
    })
    const blob = new Blob([md], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${page.title || 'page'}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <Box sx={{ p: 4, textAlign: 'center' }}>Cargando...</Box>
  if (error) return <Box sx={{ p: 4, textAlign: 'center', color: 'error.main' }}>{error}</Box>
  if (!page) return null

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: { xs: 2, md: 6 }, py: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, p: 1.5,
        bgcolor: 'action.hover', borderRadius: 1 }}>
        <Lock sx={{ fontSize: 16 }} />
        <Typography variant="body2" sx={{ flex: 1 }}>Página pública - Solo lectura</Typography>
        <Button size="small" startIcon={<Download />} onClick={exportMarkdown}
          sx={{ textTransform: 'none', fontSize: 12 }}>
          Exportar MD
        </Button>
      </Box>

      {page.cover && (
        <Box sx={{ height: 200, borderRadius: 2, mb: 2,
          background: page.cover, backgroundSize: 'cover' }} />
      )}

      <Typography variant="h3" sx={{ fontSize: 40, fontWeight: 700, mb: 3 }}>
        {page.icon} {page.title}
      </Typography>

      {(page.blocks || []).map(block => {
        const text = (block.content || '').replace(/<[^>]*>/g, '')
        switch (block.type) {
          case 'heading1': return <Typography key={block.id} variant="h4" sx={{ fontSize: 28, fontWeight: 700, my: 1 }}>{text}</Typography>
          case 'heading2': return <Typography key={block.id} variant="h5" sx={{ fontSize: 22, fontWeight: 600, my: 1 }}>{text}</Typography>
          case 'heading3': return <Typography key={block.id} variant="h6" sx={{ fontSize: 18, fontWeight: 600, my: 1 }}>{text}</Typography>
          case 'bulleted_list': return <Box key={block.id} sx={{ display: 'flex', gap: 1, my: 0.25 }}><Typography>•</Typography><Typography>{text}</Typography></Box>
          case 'numbered_list': return <Box key={block.id} sx={{ display: 'flex', gap: 1, my: 0.25 }}><Typography>1.</Typography><Typography>{text}</Typography></Box>
          case 'to_do': return <Box key={block.id} sx={{ display: 'flex', gap: 1, my: 0.25 }}><Typography>{block.checked ? '☑' : '☐'}</Typography><Typography>{text}</Typography></Box>
          case 'quote': return <Typography key={block.id} sx={{ borderLeft: 3, borderColor: 'text.primary', pl: 2, fontStyle: 'italic', my: 1 }}>{text}</Typography>
          case 'divider': return <Box key={block.id} sx={{ my: 1, height: 1, bgcolor: 'divider' }} />
          case 'code': return <Box key={block.id} sx={{ bgcolor: '#f8f9fa', p: 2, borderRadius: 1, my: 1, fontFamily: 'monospace', fontSize: 14, whiteSpace: 'pre-wrap' }}>{text}</Box>
          default: return <Typography key={block.id} sx={{ my: 0.25 }}>{text}</Typography>
        }
      })}
    </Box>
  )
}
