import { useState, useRef, useEffect, useCallback } from 'react'
import { Box } from '@mui/material'
import api from '../services/api'

export default function Title({ pageId, workspaceId, initialValue, onUpdated, disabled }) {
  const [value, setValue] = useState(initialValue || '')
  const [editing, setEditing] = useState(false)
  const inputRef = useRef(null)
  const timerRef = useRef(null)

  useEffect(() => { setValue(initialValue || '') }, [initialValue])

  const save = useCallback(async (val) => {
    const trimmed = (val || '').trim()
    if (trimmed && trimmed !== (initialValue || '')) {
      try {
        await api.patch(`/workspaces/${workspaceId}/pages/${pageId}`, { title: trimmed })
        onUpdated?.()
      } catch (err) { console.error(err) }
    }
  }, [pageId, workspaceId, initialValue, onUpdated])

  const handleChange = (e) => {
    const val = e.target.value
    setValue(val)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => save(val), 500)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      clearTimeout(timerRef.current)
      save(value)
      setEditing(false)
      inputRef.current?.blur()
    }
    if (e.key === 'Escape') {
      setValue(initialValue || '')
      setEditing(false)
      inputRef.current?.blur()
    }
  }

  const handleBlur = () => {
    setEditing(false)
    clearTimeout(timerRef.current)
    save(value)
  }

  if (disabled) {
    return (
      <Box sx={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.3, color: 'text.primary', minWidth: 100 }}>
        {value || 'Sin título'}
      </Box>
    )
  }

  return (
    <Box
      ref={inputRef}
      component="input"
      value={value}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onFocus={() => setEditing(true)}
      onBlur={handleBlur}
      placeholder="Sin título"
      readOnly={disabled}
      sx={{
        fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.3,
        border: 'none', outline: 'none', background: 'transparent',
        color: 'text.primary', width: '100%', p: 0,
        '&::placeholder': { color: 'text.disabled' },
      }}
    />
  )
}
