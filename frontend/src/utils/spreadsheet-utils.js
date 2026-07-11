/**
 * @file Utilidades puras para el bloque Spreadsheet (sin React, sin MUI).
 * Portado desde notionclone/src/lib/spreadsheet-utils.ts (TS) a JS plano.
 * Tipos documentados con JSDoc.
 */

/**
 * @typedef {'text'|'number'|'date'|'checkbox'|'select'|'url'} ColumnType
 * @typedef {{ value: string, formula?: string }} SheetCell
 * @typedef {{ id: string, type: ColumnType, title: string, width: number, options?: Array<{ value: string, color?: string }> }} SheetColumn
 * @typedef {{ columns: SheetColumn[], rows: SheetCell[][] }} SheetData
 * @typedef {{ row: number, col: number }} CellPos
 * @typedef {{ col: number, query: string }} ColumnFilter
 * @typedef {{ start: CellPos, end: CellPos }} CellRange
 */

export const DEFAULT_COL_WIDTH = 120
export const MIN_COL_WIDTH = 40
export const MAX_COL_WIDTH = 600

export function genId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export function emptyCell(value = '') {
  return { value }
}

export function makeColumn(type = 'text', title = '', width = DEFAULT_COL_WIDTH) {
  return { id: genId('col'), type, title, width }
}

export function columnToLetter(index) {
  let n = Math.max(0, Math.floor(index))
  let s = ''
  while (n >= 0) {
    const rem = n % 26
    s = String.fromCharCode(65 + rem) + s
    n = Math.floor(n / 26) - 1
    if (n < 0) break
  }
  return s || 'A'
}

export function letterToColumn(letter) {
  const m = letter.match(/^([A-Z]+)$/i)
  if (!m) return -1
  let n = 0
  const upper = letter.toUpperCase()
  for (let i = 0; i < upper.length; i++) {
    n = n * 26 + (upper.charCodeAt(i) - 64)
  }
  return n - 1
}

export function coordsToCellId(row, col) {
  return `${columnToLetter(col)}${row + 1}`
}

export function cellIdToCoords(cellId) {
  const m = cellId.match(/^([A-Za-z]+)(\d+)$/)
  if (!m) return null
  const col = letterToColumn(m[1])
  const row = parseInt(m[2], 10) - 1
  if (col < 0 || row < 0) return null
  return { row, col }
}

export function defaultSheetData(rows = 10, cols = 5) {
  const columns = Array.from({ length: cols }, (_, i) => makeColumn('text', columnToLetter(i)))
  const data = Array.from({ length: rows }, () => Array.from({ length: cols }, () => emptyCell()))
  return { columns, rows: data }
}

export function normalizeSheetData(input, rows = 10, cols = 5) {
  if (!input) return defaultSheetData(rows, cols)
  if (
    Array.isArray(input) &&
    input.length > 0 &&
    Array.isArray(input[0]) &&
    typeof input[0][0] === 'string'
  ) {
    return fromLegacyGrid(input, cols)
  }
  const sd = input
  if (!sd.columns || !sd.rows) return defaultSheetData(rows, cols)
  return sd
}

export function fromLegacyGrid(grid, fallbackCols = 5) {
  const rowCount = Math.max(1, grid.length)
  const colCount = grid.reduce((m, r) => Math.max(m, r.length), 0) || fallbackCols
  const columns = Array.from({ length: colCount }, (_, i) => makeColumn('text', columnToLetter(i)))
  const rows = Array.from({ length: rowCount }, (_, r) =>
    Array.from({ length: colCount }, (_, c) => emptyCell(grid[r]?.[c] ?? ''))
  )
  return { columns, rows }
}

export function insertRow(data, at) {
  const idx = Math.max(0, Math.min(at, data.rows.length))
  const newRow = Array.from({ length: data.columns.length }, () => emptyCell())
  const rows = [...data.rows.slice(0, idx), newRow, ...data.rows.slice(idx)]
  return { ...data, rows }
}

export function appendRow(data) {
  return insertRow(data, data.rows.length)
}

export function deleteRow(data, at) {
  if (data.rows.length <= 1) return data
  const idx = Math.max(0, Math.min(at, data.rows.length - 1))
  return { ...data, rows: data.rows.filter((_, i) => i !== idx) }
}

export function duplicateRow(data, at) {
  if (data.rows.length === 0) return data
  const idx = Math.max(0, Math.min(at, data.rows.length - 1))
  const dup = data.rows[idx].map((c) => ({ ...c }))
  return { ...data, rows: [...data.rows.slice(0, idx + 1), dup, ...data.rows.slice(idx + 1)] }
}

export function insertColumn(data, at, type = 'text') {
  const idx = Math.max(0, Math.min(at, data.columns.length))
  const col = makeColumn(type, columnToLetter(idx))
  const columns = [...data.columns.slice(0, idx), col, ...data.columns.slice(idx)]
  const rows = data.rows.map((r) => {
    const copy = r.slice()
    copy.splice(idx, 0, emptyCell())
    return copy
  })
  return { ...data, columns, rows }
}

export function appendColumn(data, type = 'text') {
  return insertColumn(data, data.columns.length, type)
}

export function deleteColumn(data, at) {
  if (data.columns.length <= 1) return data
  const idx = Math.max(0, Math.min(at, data.columns.length - 1))
  return {
    columns: data.columns.filter((_, i) => i !== idx),
    rows: data.rows.map((r) => r.filter((_, i) => i !== idx)),
  }
}

export function duplicateColumn(data, at) {
  if (data.columns.length === 0) return data
  const idx = Math.max(0, Math.min(at, data.columns.length - 1))
  const src = data.columns[idx]
  const dup = { ...src, id: genId('col'), title: `${src.title || columnToLetter(idx)} (copia)` }
  const columns = [...data.columns.slice(0, idx + 1), dup, ...data.columns.slice(idx + 1)]
  const rows = data.rows.map((r) => {
    const copy = r.slice()
    copy.splice(idx + 1, 0, { ...r[idx] })
    return copy
  })
  return { ...data, columns, rows }
}

export function renameColumn(data, at, title) {
  return {
    ...data,
    columns: data.columns.map((c, i) => (i === at ? { ...c, title } : c)),
  }
}

export function setColumnType(data, at, type) {
  return {
    ...data,
    columns: data.columns.map((c, i) => (i === at ? { ...c, type } : c)),
  }
}

export function setColumnWidth(data, at, width) {
  const clamped = Math.max(MIN_COL_WIDTH, Math.min(MAX_COL_WIDTH, Math.round(width)))
  return {
    ...data,
    columns: data.columns.map((c, i) => (i === at ? { ...c, width: clamped } : c)),
  }
}

export function normalizeCellInput(cell, value) {
  if (value.startsWith('=')) {
    return { value, formula: value }
  }
  return { value, formula: undefined }
}

export function setCell(data, row, col, value) {
  const rows = data.rows.map((r, ri) =>
    ri === row ? r.map((cell, ci) => (ci === col ? normalizeCellInput(cell, value) : cell)) : r
  )
  return recalc({ ...data, rows })
}

export function recalc(data) {
  const rows = data.rows.map((row) =>
    row.map((cell) => {
      if (!cell.formula) return cell
      const result = parseFormula(cell.formula, data)
      return { ...cell, value: typeof result === 'number' ? String(result) : result }
    })
  )
  return { ...data, rows }
}

function cellNumeric(cell) {
  if (!cell) return 0
  const v = cell.value
  if (v == null || v === '') return 0
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

export function getRangeCells(data, from, to) {
  const r1 = Math.min(from.row, to.row)
  const r2 = Math.max(from.row, to.row)
  const c1 = Math.min(from.col, to.col)
  const c2 = Math.max(from.col, to.col)
  const cells = []
  for (let r = r1; r <= r2; r++) {
    const row = data.rows[r]
    if (!row) continue
    for (let c = c1; c <= c2; c++) {
      const cell = row[c]
      if (cell) cells.push(cell)
    }
  }
  return cells
}

export function evalRange(rangeStr, data) {
  const parts = rangeStr.split(':')
  if (parts.length !== 2) return []
  const from = cellIdToCoords(parts[0])
  const to = cellIdToCoords(parts[1])
  if (!from || !to) return []
  return getRangeCells(data, from, to).map(cellNumeric)
}

export class FormulaError extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

const FN_TABLE = {
  SUM: (a) => a.reduce((x, y) => x + y, 0),
  AVERAGE: (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0),
  COUNT: (a) => a.length,
  MIN: (a) => (a.length ? Math.min(...a) : 0),
  MAX: (a) => (a.length ? Math.max(...a) : 0),
  ABS: (a) => Math.abs(a[0] ?? 0),
  ROUND: (a) => {
    const n = a[0] ?? 0
    const d = a[1] ?? 0
    const p = Math.pow(10, Math.max(0, Math.floor(d)))
    return Math.round(n * p) / p
  },
}

function evalNode(expr, ctx) {
  const trimmed = expr.trim()
  if (trimmed === '') return 0
  const fnMatch = trimmed.match(/^([A-Z]+)\((.*)\)$/i)
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase()
    const argExpr = fnMatch[2]
    if (!FN_TABLE[fn]) throw new FormulaError('#NAME?')
    const args = []
    for (const part of argExpr.split(',')) {
      const p = part.trim()
      if (p.includes(':')) {
        args.push(...evalRange(p, ctx.data))
      } else {
        args.push(evalNode(p, ctx))
      }
    }
    return FN_TABLE[fn](args)
  }
  const cellMatch = trimmed.match(/^([A-Za-z]+)(\d+)$/)
  if (cellMatch) {
    const coords = cellIdToCoords(trimmed)
    if (!coords) throw new FormulaError('#REF!')
    const cellId = trimmed.toUpperCase()
    if (ctx.visiting.has(cellId)) throw new FormulaError('#CIRC!')
    ctx.visiting.add(cellId)
    try {
      return ctx.evalCell(coords.row, coords.col, ctx)
    } finally {
      ctx.visiting.delete(cellId)
    }
  }
  const num = Number(trimmed)
  if (Number.isFinite(num)) return num
  throw new FormulaError('#VALUE!')
}

export function parseFormula(value, data) {
  const trimmed = value.trim()
  if (!trimmed.startsWith('=')) return value
  const expr = trimmed.slice(1)
  const ctx = {
    data,
    visiting: new Set(),
    evalCell: (row, col, c) => {
      const cell = data.rows[row]?.[col]
      if (!cell) return 0
      if (cell.formula) {
        try {
          return evalNode(cell.formula.slice(1), c)
        } catch (err) {
          if (err instanceof FormulaError) throw err
          throw new FormulaError('#ERR!')
        }
      }
      return cellNumeric(cell)
    },
  }
  try {
    const result = evalNode(expr, ctx)
    if (!Number.isFinite(result)) return '#NUM!'
    return mathOut(result)
  } catch (err) {
    if (err instanceof FormulaError) return err.code
    return '#ERR!'
  }
}

function mathOut(n) {
  const r = Math.round(n * 1e10) / 1e10
  return Object.is(r, -0) ? 0 : r
}

export function sortByColumn(data, at, ascending = true) {
  const rows = [...data.rows].sort((a, b) => {
    const av = a[at]?.value ?? ''
    const bv = b[at]?.value ?? ''
    const an = Number(av)
    const bn = Number(bv)
    if (Number.isFinite(an) && Number.isFinite(bn) && av !== '' && bv !== '') {
      return ascending ? an - bn : bn - an
    }
    return ascending ? av.localeCompare(bv) : bv.localeCompare(av)
  })
  return { ...data, rows }
}

export function applyFilter(data, filters) {
  if (!filters.length) return data
  const rows = data.rows.filter((row) =>
    filters.every((f) => {
      const v = row[f.col]?.value ?? ''
      const q = f.query.toLowerCase()
      const nq = Number(f.query)
      if (Number.isFinite(nq) && q !== '') {
        const nv = Number(v)
        return Number.isFinite(nv) && nv === nq
      }
      return v.toLowerCase().includes(q)
    })
  )
  return { ...data, rows }
}

export function toCSV(data) {
  return data.rows
    .map((row) =>
      row
        .map((cell) => {
          const v = cell.value ?? ''
          if (/[\n",]/.test(v)) return `"${v.replace(/"/g, '""')}"`
          return v
        })
        .join(',')
    )
    .join('\n')
}

export function fromCSV(text) {
  const rows = text.split(/\r?\n/).filter((l) => l.length > 0)
  const parsed = []
  for (const line of rows) {
    const row = []
    let cur = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (ch === ',' && !inQuotes) {
        row.push(cur)
        cur = ''
      } else {
        cur += ch
      }
    }
    row.push(cur)
    parsed.push(row)
  }
  return fromLegacyGrid(parsed)
}

export function normalizeRange(a, b) {
  return {
    start: { row: Math.min(a.row, b.row), col: Math.min(a.col, b.col) },
    end: { row: Math.max(a.row, b.row), col: Math.max(a.col, b.col) },
  }
}

export function inRange(pos, range) {
  return (
    pos.row >= range.start.row &&
    pos.row <= range.end.row &&
    pos.col >= range.start.col &&
    pos.col <= range.end.col
  )
}

export function rangeToTSV(data, range) {
  const lines = []
  for (let r = range.start.row; r <= range.end.row; r++) {
    const cells = []
    for (let c = range.start.col; c <= range.end.col; c++) {
      cells.push(data.rows[r]?.[c]?.value ?? '')
    }
    lines.push(cells.join('\t'))
  }
  return lines.join('\n')
}

export function pasteTSV(data, at, tsv) {
  const incoming = tsv.split('\n').map((line) => line.split('\t'))
  let next = data
  const neededRows = at.row + incoming.length
  while (next.rows.length < neededRows) next = appendRow(next)
  const neededCols = at.col + Math.max(...incoming.map((r) => r.length))
  while (next.columns.length < neededCols) next = appendColumn(next)
  let result = next
  incoming.forEach((rowVals, ri) => {
    rowVals.forEach((val, ci) => {
      result = setCell(result, at.row + ri, at.col + ci, val)
    })
  })
  return result
}
