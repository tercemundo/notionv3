import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, TextField, Button, Select, MenuItem, Chip, IconButton,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
  Collapse, Card, CardContent, CardMedia, FormControl, InputLabel,
  Popover, List, ListItemButton, ListItemText, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions
} from '@mui/material'
import {
  Add, Delete, ViewModule, ViewKanban, TableChart,
  CalendarMonth, Timeline, FormatListBulleted, ArrowUpward, ArrowDownward,
  FilterList
} from '@mui/icons-material'
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import dayjs from 'dayjs'

import api from '../services/api'

const SELECT_COLORS = ['#e3f2fd', '#fce4ec', '#e8f5e9', '#fff3e0', '#f3e5f5', '#e0f7fa', '#fbe9e7', '#f1f8e9']
const VIEWS = [
  { key: 'table', icon: <TableChart sx={{ fontSize: 16 }} />, label: 'Tabla' },
  { key: 'kanban', icon: <ViewKanban sx={{ fontSize: 16 }} />, label: 'Kanban' },
  { key: 'gallery', icon: <ViewModule sx={{ fontSize: 16 }} />, label: 'Galería' },
  { key: 'calendar', icon: <CalendarMonth sx={{ fontSize: 16 }} />, label: 'Calendario' },
  { key: 'timeline', icon: <Timeline sx={{ fontSize: 16 }} />, label: 'Línea de tiempo' },
  { key: 'list', icon: <FormatListBulleted sx={{ fontSize: 16 }} />, label: 'Lista' },
]

export default function DatabaseBlock({ block, pageId, onUpdate, userRole }) {
  const [schema, setSchema] = useState(() => {
    try { return block.meta ? JSON.parse(block.meta) : { columns: [], view: 'table' } }
    catch { return { columns: [], view: 'table' } }
  })
  const [rows, setRows] = useState([])
  const [newColName, setNewColName] = useState('')
  const [newColType, setNewColType] = useState('text')
  const [addingCol, setAddingCol] = useState(false)
  const [sortCol, setSortCol] = useState(null)
  const [sortDir, setSortDir] = useState('asc')
  const [filters, setFilters] = useState([])
  const [linkDbOpen, setLinkDbOpen] = useState(false)
  const [linkSearch, setLinkSearch] = useState('')
  const [allPages, setAllPages] = useState([])
  const navigate = useNavigate()

  const loadRows = useCallback(async () => {
    try {
      const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
      const res = await api.get(`/workspaces/${wsId}/pages`)
      const allRows = []
      const targetPageId = schema.source_page_id || pageId
      const extract = (pages) => {
        pages.forEach(p => {
          if (p.parent_id === targetPageId) allRows.push(p)
          extract(p.children || [])
        })
      }
      extract(res.data)
      setRows(allRows)
      if (schema.source_page_id && schema.source_page_id !== pageId) {
        const sourceBlockRes = await api.get(`/workspaces/${wsId}/pages/${schema.source_page_id}/blocks/reorder`)
        const sourceBlocks = sourceBlockRes.data
        const dbBlock = sourceBlocks.find(b => b.type === 'database')
        if (dbBlock && dbBlock.meta) {
          const sourceSchema = JSON.parse(dbBlock.meta)
          if (sourceSchema.columns) setSchema(prev => ({ ...prev, columns: sourceSchema.columns }))
        }
      }
    } catch (err) { console.error(err) }
  }, [pageId, schema.source_page_id])

  useEffect(() => { loadRows() }, [loadRows])

  useEffect(() => {
    if (!linkDbOpen) return
    const loadAll = async () => {
      try {
        const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
        const res = await api.get(`/workspaces/${wsId}/pages`)
        const flat = []
        const flatten = (pages) => { pages.forEach(p => { flat.push(p); if (p.children) flatten(p.children) }) }
        flatten(res.data)
        setAllPages(flat)
      } catch (e) {}
    }
    loadAll()
  }, [linkDbOpen])

  const saveSchema = async (newSchema) => {
    setSchema(newSchema)
    try {
      await api.patch(`/pages/${pageId}/blocks/${block.id}`, { meta: JSON.stringify(newSchema) })
    } catch (err) { console.error(err) }
  }

  const addColumn = () => {
    if (!newColName.trim()) return
    const newSchema = { ...schema, columns: [...(schema.columns || []), {
      name: newColName.trim(), type: newColType, options: []
    }]}
    saveSchema(newSchema)
    setNewColName('')
    setAddingCol(false)
  }

  const addRow = async () => {
    if (userRole === 'viewer') return
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      await api.post(`/workspaces/${wsId}/pages`, { title: 'Nueva fila', parent_id: pageId })
      loadRows()
    } catch (err) { console.error(err) }
  }

  const updateRowProperty = async (rowId, key, value) => {
    try {
      const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
      const row = rows.find(r => r.id === rowId)
      const props = { ...(row.properties || {}), [key]: value }
      await api.patch(`/workspaces/${wsId}/pages/${rowId}`, { properties: props })
      loadRows()
    } catch (err) { console.error(err) }
  }

  const updateRowTitle = async (rowId, title) => {
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      await api.patch(`/workspaces/${wsId}/pages/${rowId}`, { title })
    } catch (err) { console.error(err) }
  }

  const deleteRow = async (rowId) => {
    if (userRole === 'viewer') return
    const wsId = JSON.parse(localStorage.getItem('user') || '{}').workspace_id || 1
    try {
      await api.delete(`/workspaces/${wsId}/pages/${rowId}`)
      loadRows()
    } catch (err) { console.error(err) }
  }

  const columns = schema.columns || []

  const processedRows = useMemo(() => {
    let result = [...rows]
    if (filters.length > 0) {
      result = result.filter(r => {
        return filters.every(f => {
          const val = r.properties?.[f.col] || ''
          switch (f.op) {
            case 'eq': return val === f.val
            case 'neq': return val !== f.val
            case 'contains': return String(val).toLowerCase().includes(String(f.val).toLowerCase())
            case 'empty': return !val
            case 'notempty': return !!val
            default: return true
          }
        })
      })
    }
    if (sortCol) {
      result.sort((a, b) => {
        const va = a.properties?.[sortCol] || ''
        const vb = b.properties?.[sortCol] || ''
        const cmp = String(va).localeCompare(String(vb))
        return sortDir === 'asc' ? cmp : -cmp
      })
    }
    return result
  }, [rows, filters, sortCol, sortDir])

  const computeFormula = (formula, row) => {
    try {
      const props = row.properties || {}
      const ctx = Object.keys(props).reduce((acc, k) => {
        const v = props[k]
        acc[k] = isNaN(Number(v)) ? v : Number(v)
        return acc
      }, {})
      const keys = Object.keys(ctx)
      const vals = Object.values(ctx)
      const fn = new Function(...keys, `return (${formula})`)
      const result = fn(...vals)
      return result !== undefined && result !== null ? String(result) : ''
    } catch { return '' }
  }

  const renderCell = (row, col, inline = false) => {
    const value = row.properties?.[col.name]

    if (col.type === 'formula') {
      return <Typography variant="body2" sx={{ fontSize: 13, fontStyle: 'italic' }}>{computeFormula(col.formula || col.options?.formula || '', row)}</Typography>
    }

    if (col.type === 'relation') {
      if (value) {
        return (
          <Chip label={value} size="small" clickable
            onClick={() => navigate(`/page/${col.relation_page_id || value}`)}
            sx={{ fontSize: 11 }} />
        )
      }
      if (userRole !== 'viewer' && !inline) {
        return (
          <Select size="small" value={value || ''} onChange={(e) => updateRowProperty(row.id, col.name, e.target.value)}
            sx={{ fontSize: 13, minWidth: 120 }} displayEmpty
            renderValue={(v) => v || <Typography color="text.disabled">Vincular página</Typography>}>
            {rows.map(r => (
              <MenuItem key={r.id} value={r.id} sx={{ fontSize: 13 }}>{r.title || 'Sin título'}</MenuItem>
            ))}
          </Select>
        )
      }
      return <Typography variant="body2">{value || ''}</Typography>
    }

    if (col.type === 'rollup') {
      const relationCol = (schema.columns || []).find(c => c.name === col.rollup_relation)
      const targetCol = col.rollup_property
      if (relationCol && targetCol) {
        const relatedRowValue = row.properties?.[relationCol.name]
        if (relatedRowValue) {
          const related = rows.find(r => String(r.id) === String(relatedRowValue))
          const vals = [related?.properties?.[targetCol]].filter(Boolean).map(v => isNaN(Number(v)) ? v : Number(v))
          if (vals.length > 0) {
            const rollupFn = col.rollup_function || 'show_original'
            if (rollupFn === 'count') return <Typography variant="body2" sx={{ fontSize: 13 }}>{vals.length}</Typography>
            if (rollupFn === 'sum') return <Typography variant="body2" sx={{ fontSize: 13 }}>{vals.reduce((a, b) => Number(a) + Number(b), 0)}</Typography>
            if (rollupFn === 'average') return <Typography variant="body2" sx={{ fontSize: 13 }}>{vals.reduce((a, b) => Number(a) + Number(b), 0) / vals.length}</Typography>
            if (rollupFn === 'min') return <Typography variant="body2" sx={{ fontSize: 13 }}>{Math.min(...vals.map(Number))}</Typography>
            if (rollupFn === 'max') return <Typography variant="body2" sx={{ fontSize: 13 }}>{Math.max(...vals.map(Number))}</Typography>
          }
        }
      }
      return <Typography variant="body2" sx={{ fontSize: 13, color: 'text.disabled' }}>—</Typography>
    }

    if (col.type === 'select') {
      const options = col.options || ['To Do', 'In Progress', 'Done']
      if (userRole === 'viewer' || inline) {
        return <Typography variant="body2">{value || ''}</Typography>
      }
      return (
        <Select size="small" value={value || ''} onChange={(e) => updateRowProperty(row.id, col.name, e.target.value)}
          sx={{ fontSize: 13, minWidth: 120 }} displayEmpty
          renderValue={(v) => v || <Typography color="text.disabled">Seleccionar</Typography>}>
          {options.map(opt => (
            <MenuItem key={opt} value={opt} sx={{ fontSize: 13 }}>
              <Chip label={opt} size="small" sx={{ bgcolor: SELECT_COLORS[options.indexOf(opt) % SELECT_COLORS.length] }} />
            </MenuItem>
          ))}
        </Select>
      )
    }
    if (col.type === 'date') {
      if (userRole === 'viewer' || inline) {
        return <Typography variant="body2">{value || ''}</Typography>
      }
      return (
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <DatePicker value={value ? dayjs(value) : null}
            onChange={(newVal) => updateRowProperty(row.id, col.name, newVal ? newVal.format('YYYY-MM-DD') : '')}
            slotProps={{ textField: { size: 'small', sx: { '& input': { fontSize: 13, py: 0.5 } } } }}
            format="YYYY-MM-DD" />
        </LocalizationProvider>
      )
    }
    if (col.type === 'email') {
      if (value) {
        return <Typography variant="body2" component="a" href={`mailto:${value}`} sx={{ fontSize: 13, color: 'primary.main' }}>{value}</Typography>
      }
      if (userRole === 'viewer' || inline) return <Typography variant="body2">{value || ''}</Typography>
      return <TextField size="small" type="email" value={value || ''} onChange={(e) => updateRowProperty(row.id, col.name, e.target.value)} sx={{ '& input': { fontSize: 13 } }} />
    }
    if (col.type === 'phone') {
      if (value) return <Typography variant="body2" component="a" href={`tel:${value}`} sx={{ fontSize: 13 }}>{value}</Typography>
      if (userRole === 'viewer' || inline) return <Typography variant="body2">{value || ''}</Typography>
      return <TextField size="small" type="tel" value={value || ''} onChange={(e) => updateRowProperty(row.id, col.name, e.target.value)} sx={{ '& input': { fontSize: 13 } }} />
    }
    if (col.type === 'url') {
      if (value) return <Typography variant="body2" component="a" href={value} target="_blank" sx={{ fontSize: 13, color: 'primary.main' }}>{value}</Typography>
      if (userRole === 'viewer' || inline) return <Typography variant="body2">{value || ''}</Typography>
      return <TextField size="small" type="url" value={value || ''} onChange={(e) => updateRowProperty(row.id, col.name, e.target.value)} sx={{ '& input': { fontSize: 13 } }} />
    }
    if (col.type === 'number') {
      if (userRole === 'viewer' || inline) return <Typography variant="body2">{value || ''}</Typography>
      return <TextField size="small" type="number" value={value || ''} onChange={(e) => updateRowProperty(row.id, col.name, e.target.value)} sx={{ '& input': { fontSize: 13 } }} />
    }
    if (userRole === 'viewer' || inline) {
      return <Typography variant="body2">{value || ''}</Typography>
    }
    return (
      <TextField size="small" value={value || ''}
        onChange={(e) => updateRowProperty(row.id, col.name, e.target.value)}
        sx={{ '& input': { fontSize: 13 } }} />
    )
  }

  const toggleSort = (colName) => {
    if (sortCol === colName) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortCol(colName)
      setSortDir('asc')
    }
  }

  const addFilter = (col, op, val) => {
    setFilters(f => [...f, { col, op, val }])
  }
  const removeFilter = (idx) => {
    setFilters(f => f.filter((_, i) => i !== idx))
  }

  const viewButtons = (
    <Box sx={{ display: 'flex', gap: 0.5, mb: 1, flexWrap: 'wrap', alignItems: 'center' }}>
      {VIEWS.map(v => (
        <Button key={v.key} size="small"
          variant={schema.view === v.key ? 'contained' : 'outlined'}
          onClick={() => saveSchema({ ...schema, view: v.key })}
          sx={{ minWidth: 36, px: 1, fontSize: 11 }}
          startIcon={v.icon}>
          {v.label}
        </Button>
      ))}
      <Tooltip title={schema.source_page_id ? 'Desvincular base de datos' : 'Vincular base de datos existente'}>
        <Button size="small" onClick={() => setLinkDbOpen(true)}
          sx={{ minWidth: 36, px: 1, fontSize: 11, color: schema.source_page_id ? 'primary.main' : undefined }}
          variant={schema.source_page_id ? 'contained' : 'outlined'}>
          🔗
        </Button>
      </Tooltip>
    </Box>
  )

  const filterBar = filters.length > 0 && (
    <Box sx={{ display: 'flex', gap: 0.5, mb: 1, flexWrap: 'wrap', alignItems: 'center' }}>
      <FilterList sx={{ fontSize: 16, color: 'text.secondary' }} />
      {filters.map((f, i) => (
        <Chip key={i} label={`${f.col} ${f.op} ${f.val}`} size="small"
          onDelete={() => removeFilter(i)} sx={{ fontSize: 11 }} />
      ))}
      <Button size="small" onClick={() => setFilters([])} sx={{ fontSize: 11, textTransform: 'none' }}>
        Limpiar
      </Button>
    </Box>
  )

  /* ========== KANBAN VIEW ========== */
  if (schema.view === 'kanban') {
    const groupByCol = columns.find(c => c.type === 'select')
    const groups = {}
    if (groupByCol) {
      const options = groupByCol.options || ['To Do', 'In Progress', 'Done']
      options.forEach(o => { groups[o] = [] })
      processedRows.forEach(r => {
        const val = r.properties?.[groupByCol.name] || options[0]
        if (groups[val]) groups[val].push(r)
        else groups[options[0]].push(r)
      })
    } else {
      groups['General'] = processedRows
    }
    return (
      <Box sx={{ my: 1 }}>
        {viewButtons}
        {filterBar}
        <Box sx={{ display: 'flex', gap: 1.5, overflow: 'auto', pb: 1 }}>
          {Object.entries(groups).map(([groupName, groupRows]) => (
            <Box key={groupName} sx={{ minWidth: 220, bgcolor: 'action.hover', borderRadius: 1.5, p: 1.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, fontSize: 13 }}>
                {groupName} ({groupRows.length})
              </Typography>
              {groupRows.map(row => (
                <Card key={row.id} sx={{ mb: 1, cursor: 'pointer', '&:hover': { boxShadow: 2 } }}
                  onClick={() => navigate(`/page/${row.id}`)}>
                  <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Typography variant="body2" sx={{ fontWeight: 500, fontSize: 13 }}>
                      {row.icon} {row.title}
                    </Typography>
                    {columns.filter(c => c.type !== 'select').slice(0, 2).map(col => (
                      <Typography key={col.name} variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: 11 }}>
                        {col.name}: {row.properties?.[col.name] || '-'}
                      </Typography>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </Box>
          ))}
        </Box>
        {userRole !== 'viewer' && (
          <Button size="small" startIcon={<Add />} onClick={addRow} sx={{ mt: 1, textTransform: 'none', fontSize: 13 }}>
            + Nueva fila
          </Button>
        )}
      </Box>
    )
  }

  /* ========== GALLERY VIEW ========== */
  if (schema.view === 'gallery') {
    return (
      <Box sx={{ my: 1 }}>
        {viewButtons}
        {filterBar}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 1.5 }}>
          {processedRows.map(row => (
            <Card key={row.id} sx={{ cursor: 'pointer', '&:hover': { boxShadow: 2 } }}
              onClick={() => navigate(`/page/${row.id}`)}>
              {row.cover && (
                <CardMedia component={row.cover?.startsWith('linear-gradient') ? 'div' : 'img'}
                  {...(row.cover?.startsWith('linear-gradient') ? { sx: { height: 100, background: row.cover } } : { height: 100 })}
                  alt="" />
              )}
              <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>{row.icon} {row.title}</Typography>
                {columns.slice(0, 3).map(col => (
                  <Typography key={col.name} variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: 11 }}>
                    {col.name}: {row.properties?.[col.name] || '-'}
                  </Typography>
                ))}
              </CardContent>
            </Card>
          ))}
        </Box>
        {userRole !== 'viewer' && (
          <Button size="small" startIcon={<Add />} onClick={addRow} sx={{ mt: 1, textTransform: 'none', fontSize: 13 }}>
            + Nueva fila
          </Button>
        )}
      </Box>
    )
  }

  /* ========== CALENDAR VIEW ========== */
  if (schema.view === 'calendar') {
    const dateCols = columns.filter(c => c.type === 'date')
    const dateCol = dateCols[0] || null
    const today = dayjs()
    const [currentMonth, setCurrentMonth] = useState(today)
    const startOfMonth = currentMonth.startOf('month')
    const endOfMonth = currentMonth.endOf('month')
    const startDay = startOfMonth.startOf('week')

    const days = []
    for (let i = 0; i < 42; i++) {
      days.push(startDay.add(i, 'day'))
    }

    const eventsByDate = {}
    processedRows.forEach(r => {
      const dateVal = r.properties?.[dateCol?.name]
      if (dateVal) {
        const key = dayjs(dateVal).format('YYYY-MM-DD')
        if (!eventsByDate[key]) eventsByDate[key] = []
        eventsByDate[key].push(r)
      }
    })

    return (
      <Box sx={{ my: 1 }}>
        {viewButtons}
        {filterBar}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Button size="small" onClick={() => setCurrentMonth(m => m.subtract(1, 'month'))}>&lt;</Button>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: 14 }}>
            {currentMonth.format('MMMM YYYY')}
          </Typography>
          <Button size="small" onClick={() => setCurrentMonth(m => m.add(1, 'month'))}>&gt;</Button>
          <Button size="small" onClick={() => setCurrentMonth(today)} sx={{ fontSize: 11, textTransform: 'none' }}>
            Hoy
          </Button>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.25 }}>
          {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(d => (
            <Typography key={d} variant="caption" sx={{ textAlign: 'center', fontWeight: 600, fontSize: 11, py: 0.5 }}>
              {d}
            </Typography>
          ))}
          {days.map(day => {
            const key = day.format('YYYY-MM-DD')
            const events = eventsByDate[key] || []
            const isCurrentMonth = day.month() === currentMonth.month()
            const isToday = day.isSame(today, 'day')
            return (
              <Box key={key} sx={{
                minHeight: 70, p: 0.25, borderRadius: 0.5,
                bgcolor: isToday ? 'primary.light' : isCurrentMonth ? 'background.paper' : 'action.hover',
                opacity: isCurrentMonth ? 1 : 0.5,
                overflow: 'hidden', cursor: 'pointer',
                '&:hover': { bgcolor: isToday ? 'primary.light' : 'action.hover' },
                border: '1px solid', borderColor: 'divider'
              }}>
                <Typography variant="caption" sx={{
                  fontSize: 10, fontWeight: isToday ? 700 : 400,
                  color: isToday ? 'white' : 'text.secondary', display: 'block', textAlign: 'right', px: 0.25
                }}>
                  {day.format('D')}
                </Typography>
                {events.slice(0, 3).map(e => (
                  <Chip key={e.id} label={e.title}
                    size="small" onClick={() => navigate(`/page/${e.id}`)}
                    sx={{ height: 18, fontSize: 9, mb: 0.25, width: '100%',
                      '& .MuiChip-label': { px: 0.5 } }} />
                ))}
                {events.length > 3 && (
                  <Typography variant="caption" sx={{ fontSize: 9, color: 'text.secondary', px: 0.25 }}>
                    +{events.length - 3} más
                  </Typography>
                )}
              </Box>
            )
          })}
        </Box>
        {userRole !== 'viewer' && (
          <Button size="small" startIcon={<Add />} onClick={addRow} sx={{ mt: 1, textTransform: 'none', fontSize: 13 }}>
            + Nueva fila
          </Button>
        )}
      </Box>
    )
  }

  /* ========== TIMELINE VIEW ========== */
  if (schema.view === 'timeline') {
    const dateCols = columns.filter(c => c.type === 'date')
    const startDateCol = dateCols[0] || null
    const endDateCol = dateCols[1] || null
    const today = dayjs()

    const allDates = processedRows.flatMap(r => {
      const s = r.properties?.[startDateCol?.name]
      const e = r.properties?.[endDateCol?.name]
      const dates = []
      if (s) dates.push(dayjs(s))
      if (e) dates.push(dayjs(e))
      return dates
    })
    const minDate = allDates.length > 0 ? dayjs.min(allDates) : today.subtract(7, 'day')
    const maxDate = allDates.length > 0 ? dayjs.max(allDates) : today.add(7, 'day')
    const totalDays = maxDate.diff(minDate, 'day') + 1 || 30

    return (
      <Box sx={{ my: 1 }}>
        {viewButtons}
        {filterBar}
        <Box sx={{ overflowX: 'auto' }}>
          <Box sx={{ minWidth: 600, position: 'relative' }}>
            <Box sx={{ display: 'flex', ml: 200 }}>
              {Array.from({ length: Math.min(totalDays, 60) }).map((_, i) => {
                const d = minDate.add(i, 'day')
                return (
                  <Typography key={i} variant="caption"
                    sx={{ width: 30, fontSize: 9, flexShrink: 0, color: 'text.disabled', textAlign: 'center' }}>
                    {d.format('D')}
                  </Typography>
                )
              })}
            </Box>
            {processedRows.map(row => {
              const s = row.properties?.[startDateCol?.name] ? dayjs(row.properties[startDateCol.name]) : null
              const e = row.properties?.[endDateCol?.name] ? dayjs(row.properties[endDateCol.name]) : s
              const startOffset = s ? s.diff(minDate, 'day') : 0
              const duration = s && e ? Math.max(e.diff(s, 'day') + 1, 1) : 1
              return (
                <Box key={row.id} sx={{ display: 'flex', alignItems: 'center', height: 28, my: 0.25 }}>
                  <Typography variant="body2" sx={{ width: 200, fontSize: 12, flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }}
                    onClick={() => navigate(`/page/${row.id}`)}>
                    {row.icon} {row.title}
                  </Typography>
                  <Box sx={{ position: 'relative', flex: 1, height: 24 }}>
                    {s && (
                      <Box sx={{
                        position: 'absolute', left: `${(startOffset / Math.min(totalDays, 60)) * 100}%`,
                        width: `${(duration / Math.min(totalDays, 60)) * 100}%`, height: 20,
                        bgcolor: 'primary.main', borderRadius: 1, opacity: 0.7, minWidth: 8
                      }} />
                    )}
                  </Box>
                </Box>
              )
            })}
          </Box>
        </Box>
        {userRole !== 'viewer' && (
          <Button size="small" startIcon={<Add />} onClick={addRow} sx={{ mt: 1, textTransform: 'none', fontSize: 13 }}>
            + Nueva fila
          </Button>
        )}
      </Box>
    )
  }

  /* ========== LIST VIEW ========== */
  if (schema.view === 'list') {
    return (
      <Box sx={{ my: 1 }}>
        {viewButtons}
        {filterBar}
        <List dense>
          {processedRows.map(row => (
            <ListItemButton key={row.id} onClick={() => navigate(`/page/${row.id}`)} sx={{ borderRadius: 1, mb: 0.25 }}>
              <ListItemText primary={
                <Typography variant="body2" sx={{ fontSize: 14 }}>{row.icon} {row.title}</Typography>
              } secondary={
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                  {columns.slice(0, 3).map(col => `${col.name}: ${row.properties?.[col.name] || '-'}`).join(' · ')}
                </Typography>
              } />
              {userRole !== 'viewer' && (
                <IconButton size="small" edge="end" onClick={(e) => { e.stopPropagation(); deleteRow(row.id) }}>
                  <Delete sx={{ fontSize: 16 }} />
                </IconButton>
              )}
            </ListItemButton>
          ))}
        </List>
        {userRole !== 'viewer' && (
          <Button size="small" startIcon={<Add />} onClick={addRow} sx={{ mt: 1, textTransform: 'none', fontSize: 13 }}>
            + Nueva fila
          </Button>
        )}
      </Box>
    )
  }

  /* ========== TABLE VIEW (default) ========== */
  return (
    <Box sx={{ my: 1 }}>
      {viewButtons}
      {filterBar}
      <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1.5 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600, fontSize: 12, minWidth: 150 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }}
                  onClick={() => toggleSort('title')}>
                  Nombre
                  {sortCol === 'title' && (sortDir === 'asc' ? <ArrowUpward sx={{ fontSize: 14 }} /> : <ArrowDownward sx={{ fontSize: 14 }} />)}
                </Box>
              </TableCell>
              {columns.map(col => (
                <TableCell key={col.name} sx={{ fontWeight: 600, fontSize: 12 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer' }}
                    onClick={() => toggleSort(col.name)}>
                    {col.type === 'select' ? '🎯' : col.type === 'date' ? '📅' : '📝'}
                    {col.name}
                    {sortCol === col.name && (sortDir === 'asc' ? <ArrowUpward sx={{ fontSize: 14 }} /> : <ArrowDownward sx={{ fontSize: 14 }} />)}
                  </Box>
                </TableCell>
              ))}
              {userRole !== 'viewer' && <TableCell sx={{ width: 40 }} />}
            </TableRow>
          </TableHead>
          <TableBody>
            {processedRows.map(row => (
              <TableRow key={row.id} hover>
                <TableCell sx={{ cursor: 'pointer', fontSize: 13 }}
                  onClick={() => navigate(`/page/${row.id}`)}>
                  {row.icon} {row.title}
                </TableCell>
                {columns.map(col => (
                  <TableCell key={col.name} sx={{ fontSize: 13 }}>
                    {renderCell(row, col)}
                  </TableCell>
                ))}
                {userRole !== 'viewer' && (
                  <TableCell>
                    <IconButton size="small" onClick={() => deleteRow(row.id)}>
                      <Delete sx={{ fontSize: 16 }} />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {addingCol && (
        <Box sx={{ display: 'flex', gap: 1, mt: 1, alignItems: 'center' }}>
          <TextField size="small" label="Nombre" value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            sx={{ '& input': { fontSize: 13 } }} />
          <FormControl size="small" sx={{ minWidth: 100 }}>
            <Select value={newColType} onChange={(e) => setNewColType(e.target.value)} sx={{ fontSize: 13 }}>
              <MenuItem value="text">Texto</MenuItem>
              <MenuItem value="number">Número</MenuItem>
              <MenuItem value="select">Select</MenuItem>
              <MenuItem value="date">Fecha</MenuItem>
              <MenuItem value="email">Email</MenuItem>
              <MenuItem value="phone">Teléfono</MenuItem>
              <MenuItem value="url">URL</MenuItem>
              <MenuItem value="formula">Fórmula</MenuItem>
              <MenuItem value="relation">Relación</MenuItem>
              <MenuItem value="rollup">Acumular</MenuItem>
            </Select>
          </FormControl>
          <Button size="small" variant="contained" onClick={addColumn}>Añadir</Button>
          <IconButton size="small" onClick={() => setAddingCol(false)}><Delete sx={{ fontSize: 16 }} /></IconButton>
        </Box>
      )}
      <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap' }}>
        {userRole !== 'viewer' && (
          <>
            <Button size="small" startIcon={<Add />} onClick={addRow}
              sx={{ textTransform: 'none', fontSize: 13 }}>
              + Nueva fila
            </Button>
            <Button size="small" startIcon={<Add />} onClick={() => setAddingCol(true)}
              sx={{ textTransform: 'none', fontSize: 13 }}>
              + Añadir Propiedad
            </Button>
            <Button size="small" startIcon={<FilterList />}
              onClick={() => {
                const col = columns[0]
                if (col) addFilter(col.name, 'contains', '')
              }}
              sx={{ textTransform: 'none', fontSize: 13 }}>
              + Filtro
            </Button>
          </>
        )}
      </Box>

      <Dialog open={linkDbOpen} onClose={() => setLinkDbOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Vincular base de datos existente</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary', fontSize: 13 }}>
            Selecciona una página que contenga una base de datos para mostrar sus datos aquí.
          </Typography>
          <TextField fullWidth size="small" placeholder="Buscar páginas..." value={linkSearch}
            onChange={(e) => setLinkSearch(e.target.value)} sx={{ mb: 2 }} />
          <List sx={{ maxHeight: 300, overflow: 'auto' }}>
            {(schema.source_page_id ? [{ id: null, title: 'Desvincular', icon: '✖️' }] : [])
              .concat(allPages.filter(p => p.id !== pageId && (!linkSearch || (p.title || '').toLowerCase().includes(linkSearch.toLowerCase()))))
              .map(p => (
                <ListItemButton key={p.id || 'unlink'} dense onClick={() => {
                  saveSchema({ ...schema, source_page_id: p.id, columns: [], view: 'table' })
                  setLinkDbOpen(false)
                }} sx={{ borderRadius: 1 }}>
                  <ListItemText primary={p.title || 'Sin título'} primaryTypographyProps={{ fontSize: 13 }}
                    secondary={p.id ? `ID: ${p.id}` : ''} secondaryTypographyProps={{ fontSize: 11 }} />
                </ListItemButton>
              ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLinkDbOpen(false)}>Cancelar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
