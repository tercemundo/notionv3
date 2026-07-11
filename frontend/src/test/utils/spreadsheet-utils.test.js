import { describe, it, expect } from 'vitest'
import {
  genId,
  emptyCell,
  makeColumn,
  columnToLetter,
  letterToColumn,
  coordsToCellId,
  cellIdToCoords,
  defaultSheetData,
  insertRow,
  deleteRow,
  duplicateRow,
  insertColumn,
  deleteColumn,
  duplicateColumn,
  setCell,
  parseFormula,
  toCSV,
  fromCSV,
  sortByColumn,
  applyFilter,
} from '../../utils/spreadsheet-utils'

describe('genId', () => {
  it('returns a string with prefix', () => {
    const id = genId('test')
    expect(typeof id).toBe('string')
    expect(id).toMatch(/^test_/)
  })

  it('returns unique IDs', () => {
    const ids = new Set(Array.from({ length: 100 }, () => genId()))
    expect(ids.size).toBe(100)
  })
})

describe('emptyCell', () => {
  it('returns {value: ""} by default', () => {
    expect(emptyCell()).toEqual({ value: '' })
  })

  it('returns {value: "hello"} when given a value', () => {
    expect(emptyCell('hello')).toEqual({ value: 'hello' })
  })
})

describe('makeColumn', () => {
  it('returns column with defaults', () => {
    const col = makeColumn()
    expect(col).toHaveProperty('id')
    expect(col.type).toBe('text')
    expect(col.title).toBe('')
    expect(col.width).toBe(120)
  })

  it('accepts custom type, title, and width', () => {
    const col = makeColumn('number', 'Age', 200)
    expect(col.type).toBe('number')
    expect(col.title).toBe('Age')
    expect(col.width).toBe(200)
  })
})

describe('columnToLetter', () => {
  it('0 -> A', () => expect(columnToLetter(0)).toBe('A'))
  it('1 -> B', () => expect(columnToLetter(1)).toBe('B'))
  it('25 -> Z', () => expect(columnToLetter(25)).toBe('Z'))
  it('26 -> AA', () => expect(columnToLetter(26)).toBe('AA'))
  it('27 -> AB', () => expect(columnToLetter(27)).toBe('AB'))
  it('51 -> AZ', () => expect(columnToLetter(51)).toBe('AZ'))
  it('52 -> BA', () => expect(columnToLetter(52)).toBe('BA'))

  it('handles negative index gracefully', () => {
    const result = columnToLetter(-1)
    expect(result).toBe('A')
  })
})

describe('letterToColumn', () => {
  it('A -> 0', () => expect(letterToColumn('A')).toBe(0))
  it('B -> 1', () => expect(letterToColumn('B')).toBe(1))
  it('Z -> 25', () => expect(letterToColumn('Z')).toBe(25))
  it('AA -> 26', () => expect(letterToColumn('AA')).toBe(26))
  it('AB -> 27', () => expect(letterToColumn('AB')).toBe(27))
  it('AZ -> 51', () => expect(letterToColumn('AZ')).toBe(51))

  it('returns -1 for invalid input', () => {
    expect(letterToColumn('123')).toBe(-1)
    expect(letterToColumn('')).toBe(-1)
  })

  it('is inverse of columnToLetter', () => {
    for (let i = 0; i < 100; i++) {
      expect(letterToColumn(columnToLetter(i))).toBe(i)
    }
  })
})

describe('coordsToCellId', () => {
  it('(0,0) -> A1', () => expect(coordsToCellId(0, 0)).toBe('A1'))
  it('(0,1) -> B1', () => expect(coordsToCellId(0, 1)).toBe('B1'))
  it('(2,0) -> A3', () => expect(coordsToCellId(2, 0)).toBe('A3'))
  it('(0,25) -> Z1', () => expect(coordsToCellId(0, 25)).toBe('Z1'))
  it('(0,26) -> AA1', () => expect(coordsToCellId(0, 26)).toBe('AA1'))
})

describe('cellIdToCoords', () => {
  it('A1 -> {row:0, col:0}', () => expect(cellIdToCoords('A1')).toEqual({ row: 0, col: 0 }))
  it('B1 -> {row:0, col:1}', () => expect(cellIdToCoords('B1')).toEqual({ row: 0, col: 1 }))
  it('C1 -> {row:0, col:2}', () => expect(cellIdToCoords('C1')).toEqual({ row: 0, col: 2 }))
  it('A3 -> {row:2, col:0}', () => expect(cellIdToCoords('A3')).toEqual({ row: 2, col: 0 }))
  it('AA1 -> {row:0, col:26}', () => expect(cellIdToCoords('AA1')).toEqual({ row: 0, col: 26 }))

  it('returns null for invalid input', () => {
    expect(cellIdToCoords('123')).toBe(null)
    expect(cellIdToCoords('A')).toBe(null)
  })

  it('is inverse of coordsToCellId', () => {
    const cases = [[0, 0], [2, 5], [9, 26], [0, 25]]
    for (const [r, c] of cases) {
      expect(cellIdToCoords(coordsToCellId(r, c))).toEqual({ row: r, col: c })
    }
  })
})

describe('defaultSheetData', () => {
  it('returns correct structure', () => {
    const data = defaultSheetData(10, 5)
    expect(data.columns.length).toBe(5)
    expect(data.rows.length).toBe(10)
    expect(data.columns[0].title).toBe('A')
    expect(data.columns[4].title).toBe('E')
    expect(data.rows[0][0]).toEqual({ value: '' })
  })

  it('supports custom dimensions', () => {
    const data = defaultSheetData(3, 2)
    expect(data.rows.length).toBe(3)
    expect(data.columns.length).toBe(2)
  })
})

describe('insertRow', () => {
  it('inserts at given index', () => {
    const data = defaultSheetData(3, 2)
    const result = insertRow(data, 1)
    expect(result.rows.length).toBe(4)
    expect(result.rows[1]).toEqual([{ value: '' }, { value: '' }])
  })

  it('clamps index to 0 for negative', () => {
    const data = defaultSheetData(3, 2)
    const result = insertRow(data, -1)
    expect(result.rows.length).toBe(4)
    expect(result.rows[0]).toEqual([{ value: '' }, { value: '' }])
  })

  it('clamps index to end for out of bounds', () => {
    const data = defaultSheetData(3, 2)
    const result = insertRow(data, 100)
    expect(result.rows.length).toBe(4)
  })
})

describe('deleteRow', () => {
  it('deletes row at index', () => {
    const data = defaultSheetData(3, 2)
    data.rows[1][0] = { value: 'keep' }
    data.rows[2][0] = { value: 'delete me' }
    const result = deleteRow(data, 2)
    expect(result.rows.length).toBe(2)
    expect(result.rows[1][0].value).toBe('keep')
  })

  it('does not delete if only 1 row', () => {
    const data = defaultSheetData(1, 2)
    const result = deleteRow(data, 0)
    expect(result.rows.length).toBe(1)
  })
})

describe('duplicateRow', () => {
  it('duplicates row at index', () => {
    const data = defaultSheetData(3, 2)
    data.rows[0][0] = { value: 'dup me' }
    const result = duplicateRow(data, 0)
    expect(result.rows.length).toBe(4)
    expect(result.rows[0][0].value).toBe('dup me')
    expect(result.rows[1][0].value).toBe('dup me')
  })

  it('clamps index', () => {
    const data = defaultSheetData(3, 2)
    const result = duplicateRow(data, 100)
    expect(result.rows.length).toBe(4)
  })

  it('returns data if empty rows', () => {
    const data = { columns: [], rows: [] }
    expect(duplicateRow(data, 0)).toBe(data)
  })
})

describe('insertColumn', () => {
  it('inserts column at index', () => {
    const data = defaultSheetData(2, 3)
    const result = insertColumn(data, 1, 'number')
    expect(result.columns.length).toBe(4)
    expect(result.columns[1].type).toBe('number')
    expect(result.rows[0].length).toBe(4)
  })
})

describe('deleteColumn', () => {
  it('deletes column at index', () => {
    const data = defaultSheetData(2, 3)
    const result = deleteColumn(data, 1)
    expect(result.columns.length).toBe(2)
    expect(result.rows[0].length).toBe(2)
  })

  it('does not delete if only 1 column', () => {
    const data = defaultSheetData(2, 1)
    const result = deleteColumn(data, 0)
    expect(result.columns.length).toBe(1)
  })
})

describe('duplicateColumn', () => {
  it('duplicates column at index', () => {
    const data = defaultSheetData(2, 3)
    const result = duplicateColumn(data, 0)
    expect(result.columns.length).toBe(4)
    expect(result.columns[1].title).toContain('copia')
    expect(result.rows[0].length).toBe(4)
  })
})

describe('setCell', () => {
  it('sets cell value', () => {
    const data = defaultSheetData(3, 3)
    const result = setCell(data, 1, 1, 'hello')
    expect(result.rows[1][1].value).toBe('hello')
  })

  it('marks formula cells', () => {
    const data = defaultSheetData(3, 3)
    data.rows[0][1] = { value: '5' }
    data.rows[0][2] = { value: '3' }
    const result = setCell(data, 0, 0, '=SUM(B1,C1)')
    expect(result.rows[0][0].formula).toBe('=SUM(B1,C1)')
    expect(result.rows[0][0].value).toBe('8')
  })

  it('does not mutate original', () => {
    const data = defaultSheetData(3, 3)
    setCell(data, 0, 0, 'changed')
    expect(data.rows[0][0].value).toBe('')
  })
})

describe('parseFormula', () => {
  it('returns plain text as-is', () => {
    const data = defaultSheetData(3, 3)
    expect(parseFormula('hello', data)).toBe('hello')
  })

  it('=SUM(A1:A3) sums range', () => {
    const data = defaultSheetData(3, 3)
    data.rows[0][0] = { value: '1' }
    data.rows[1][0] = { value: '2' }
    data.rows[2][0] = { value: '3' }
    expect(parseFormula('=SUM(A1:A3)', data)).toBe(6)
  })

  it('=AVERAGE(B1:B2) averages range', () => {
    const data = defaultSheetData(3, 3)
    data.rows[0][1] = { value: '10' }
    data.rows[1][1] = { value: '20' }
    expect(parseFormula('=AVERAGE(B1:B2)', data)).toBe(15)
  })

  it('=COUNT(A1:A3) counts cells', () => {
    const data = defaultSheetData(3, 3)
    data.rows[0][0] = { value: '1' }
    data.rows[1][0] = { value: '' }
    data.rows[2][0] = { value: '3' }
    expect(parseFormula('=COUNT(A1:A3)', data)).toBe(3)
  })

  it('=MIN(A1:A3) returns min', () => {
    const data = defaultSheetData(3, 3)
    data.rows[0][0] = { value: '5' }
    data.rows[1][0] = { value: '2' }
    data.rows[2][0] = { value: '8' }
    expect(parseFormula('=MIN(A1:A3)', data)).toBe(2)
  })

  it('=MAX(A1:A3) returns max', () => {
    const data = defaultSheetData(3, 3)
    data.rows[0][0] = { value: '5' }
    data.rows[1][0] = { value: '2' }
    data.rows[2][0] = { value: '8' }
    expect(parseFormula('=MAX(A1:A3)', data)).toBe(8)
  })

  it('=ABS(-5) returns absolute value', () => {
    const data = defaultSheetData(1, 1)
    expect(parseFormula('=ABS(-5)', data)).toBe(5)
  })

  it('=ROUND(1.5, 0) rounds', () => {
    const data = defaultSheetData(1, 1)
    expect(parseFormula('=ROUND(1.5, 0)', data)).toBe(2)
  })

  it('=SUM(A1:A3,B1:B2) sums multiple ranges', () => {
    const data = defaultSheetData(3, 2)
    data.rows[0][0] = { value: '1' }
    data.rows[1][0] = { value: '2' }
    data.rows[2][0] = { value: '3' }
    data.rows[0][1] = { value: '10' }
    data.rows[1][1] = { value: '20' }
    expect(parseFormula('=SUM(A1:A3,B1:B2)', data)).toBe(36)
  })

  it('=SUM(A1) single cell', () => {
    const data = defaultSheetData(3, 3)
    data.rows[0][0] = { value: '42' }
    expect(parseFormula('=SUM(A1)', data)).toBe(42)
  })
})

describe('toCSV', () => {
  it('converts sheet data to CSV', () => {
    const data = defaultSheetData(2, 2)
    data.rows[0][0] = { value: 'a' }
    data.rows[0][1] = { value: 'b' }
    data.rows[1][0] = { value: 'c' }
    data.rows[1][1] = { value: 'd' }
    const csv = toCSV(data)
    expect(csv).toBe('a,b\nc,d')
  })

  it('quotes values containing commas', () => {
    const data = defaultSheetData(1, 1)
    data.rows[0][0] = { value: 'hello,world' }
    expect(toCSV(data)).toBe('"hello,world"')
  })

  it('escapes double quotes', () => {
    const data = defaultSheetData(1, 1)
    data.rows[0][0] = { value: 'say "hi"' }
    expect(toCSV(data)).toBe('"say ""hi"""')
  })
})

describe('fromCSV', () => {
  it('parses simple CSV', () => {
    const result = fromCSV('a,b\nc,d')
    expect(result.rows.length).toBe(2)
    expect(result.rows[0][0].value).toBe('a')
    expect(result.rows[1][1].value).toBe('d')
  })

  it('handles quoted fields', () => {
    const result = fromCSV('"hello,world",b\nx,y')
    expect(result.rows[0][0].value).toBe('hello,world')
    expect(result.rows[0][1].value).toBe('b')
  })

  it('round-trips with toCSV', () => {
    const data = defaultSheetData(3, 2)
    data.rows[0][0] = { value: 'foo' }
    data.rows[0][1] = { value: 'bar' }
    data.rows[1][0] = { value: 'baz' }
    data.rows[1][1] = { value: 'qux' }
    data.rows[2][0] = { value: '' }
    data.rows[2][1] = { value: 'end' }
    const csv = toCSV(data)
    const result = fromCSV(csv)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        expect(result.rows[r][c].value).toBe(data.rows[r][c].value)
      }
    }
  })
})

describe('sortByColumn', () => {
  it('sorts ascending', () => {
    const data = defaultSheetData(3, 1)
    data.rows[0][0] = { value: 'c' }
    data.rows[1][0] = { value: 'a' }
    data.rows[2][0] = { value: 'b' }
    const result = sortByColumn(data, 0, true)
    expect(result.rows[0][0].value).toBe('a')
    expect(result.rows[1][0].value).toBe('b')
    expect(result.rows[2][0].value).toBe('c')
  })

  it('sorts descending', () => {
    const data = defaultSheetData(3, 1)
    data.rows[0][0] = { value: 'a' }
    data.rows[1][0] = { value: 'c' }
    data.rows[2][0] = { value: 'b' }
    const result = sortByColumn(data, 0, false)
    expect(result.rows[0][0].value).toBe('c')
    expect(result.rows[1][0].value).toBe('b')
    expect(result.rows[2][0].value).toBe('a')
  })

  it('sorts numbers numerically', () => {
    const data = defaultSheetData(3, 1)
    data.rows[0][0] = { value: '30' }
    data.rows[1][0] = { value: '5' }
    data.rows[2][0] = { value: '100' }
    const result = sortByColumn(data, 0, true)
    expect(result.rows.map((r) => r[0].value)).toEqual(['5', '30', '100'])
  })

  it('does not mutate original', () => {
    const data = defaultSheetData(3, 1)
    data.rows[0][0] = { value: 'c' }
    data.rows[1][0] = { value: 'a' }
    sortByColumn(data, 0, true)
    expect(data.rows[0][0].value).toBe('c')
  })
})

describe('applyFilter', () => {
  it('returns data unchanged with empty filters', () => {
    const data = defaultSheetData(3, 2)
    expect(applyFilter(data, [])).toBe(data)
  })

  it('filters by text contains', () => {
    const data = defaultSheetData(4, 1)
    data.rows[0][0] = { value: 'apple' }
    data.rows[1][0] = { value: 'banana' }
    data.rows[2][0] = { value: 'apricot' }
    data.rows[3][0] = { value: 'cherry' }
    const result = applyFilter(data, [{ col: 0, query: 'ap' }])
    expect(result.rows.length).toBe(2)
    expect(result.rows[0][0].value).toBe('apple')
    expect(result.rows[1][0].value).toBe('apricot')
  })

  it('filters by number exact match', () => {
    const data = defaultSheetData(3, 1)
    data.rows[0][0] = { value: '10' }
    data.rows[1][0] = { value: '20' }
    data.rows[2][0] = { value: '10' }
    const result = applyFilter(data, [{ col: 0, query: '10' }])
    expect(result.rows.length).toBe(2)
  })

  it('filters case insensitive', () => {
    const data = defaultSheetData(3, 1)
    data.rows[0][0] = { value: 'Hello' }
    data.rows[1][0] = { value: 'world' }
    data.rows[2][0] = { value: 'HELLO' }
    const result = applyFilter(data, [{ col: 0, query: 'hello' }])
    expect(result.rows.length).toBe(2)
  })

  it('applies multiple filters (AND)', () => {
    const data = defaultSheetData(3, 2)
    data.rows[0][0] = { value: 'a' }
    data.rows[0][1] = { value: '10' }
    data.rows[1][0] = { value: 'a' }
    data.rows[1][1] = { value: '20' }
    data.rows[2][0] = { value: 'b' }
    data.rows[2][1] = { value: '10' }
    const result = applyFilter(data, [
      { col: 0, query: 'a' },
      { col: 1, query: '10' },
    ])
    expect(result.rows.length).toBe(1)
    expect(result.rows[0][0].value).toBe('a')
  })

  it('does not mutate original', () => {
    const data = defaultSheetData(2, 1)
    data.rows[0][0] = { value: 'match' }
    data.rows[1][0] = { value: 'no' }
    applyFilter(data, [{ col: 0, query: 'match' }])
    expect(data.rows.length).toBe(2)
  })
})
