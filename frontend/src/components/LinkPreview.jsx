import { useState, useEffect } from 'react'
import { Box, Typography, CircularProgress } from '@mui/material'
import api from '../services/api'

const URL_REGEX = /^https?:\/\/[^\s]+$/

export default function LinkPreview({ url }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!url || !URL_REGEX.test(url)) { setData(null); return }
    setLoading(true)
    api.get(`/link-preview?url=${encodeURIComponent(url)}`)
      .then(res => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [url])

  if (loading) return <CircularProgress size={16} sx={{ mx: 1, my: 0.5 }} />
  if (!data || !data.title) return null

  return (
    <Box component="a" href={data.url} target="_blank" rel="noopener noreferrer"
      sx={{ display: 'flex', gap: 1, textDecoration: 'none', color: 'inherit',
        border: 1, borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden',
        my: 0.5, '&:hover': { bgcolor: 'action.hover' } }}>
      {data.image && (
        <Box component="img" src={data.image} alt=""
          sx={{ width: 100, height: 70, objectFit: 'cover', flexShrink: 0 }} />
      )}
      <Box sx={{ p: 1, minWidth: 0, flex: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {data.title}
        </Typography>
        {data.description && (
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, display: 'block',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {data.description}
          </Typography>
        )}
        <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: 10 }}>
          {new URL(data.url).hostname}
        </Typography>
      </Box>
    </Box>
  )
}
