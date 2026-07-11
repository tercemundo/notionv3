import { describe, it, expect } from 'vitest'
import {
  genId,
  createColumn,
  createCard,
  addColumn,
  removeColumn,
  renameColumn,
  setColumnColor,
  addCard,
  removeCard,
  updateCardContent,
  updateCard,
  moveCard,
  reorderColumns,
  defaultColumns,
} from '../../utils/kanban-utils'

describe('genId', () => {
  it('returns unique IDs', () => {
    const ids = new Set(Array.from({ length: 100 }, () => genId()))
    expect(ids.size).toBe(100)
  })

  it('returns a string', () => {
    expect(typeof genId()).toBe('string')
  })
})

describe('createColumn', () => {
  it('returns column with title and empty cards', () => {
    const col = createColumn('To Do')
    expect(col).toHaveProperty('id')
    expect(col.title).toBe('To Do')
    expect(col.cards).toEqual([])
  })

  it('includes color if provided', () => {
    const col = createColumn('Done', '#ff0000')
    expect(col.color).toBe('#ff0000')
  })

  it('generates unique IDs', () => {
    const a = createColumn('A')
    const b = createColumn('B')
    expect(a.id).not.toBe(b.id)
  })
})

describe('createCard', () => {
  it('returns card with content', () => {
    const card = createCard('Buy milk')
    expect(card).toHaveProperty('id')
    expect(card.content).toBe('Buy milk')
  })

  it('generates unique IDs', () => {
    const a = createCard('A')
    const b = createCard('B')
    expect(a.id).not.toBe(b.id)
  })
})

describe('addColumn', () => {
  it('appends new column', () => {
    const cols = [createColumn('A')]
    const result = addColumn(cols, 'B')
    expect(result.length).toBe(2)
    expect(result[1].title).toBe('B')
  })

  it('does not mutate original', () => {
    const cols = [createColumn('A')]
    addColumn(cols, 'B')
    expect(cols.length).toBe(1)
  })
})

describe('removeColumn', () => {
  it('removes column by id', () => {
    const a = createColumn('A')
    const b = createColumn('B')
    const result = removeColumn([a, b], a.id)
    expect(result.length).toBe(1)
    expect(result[0].title).toBe('B')
  })

  it('returns same length if id not found', () => {
    const cols = [createColumn('A')]
    const result = removeColumn(cols, 'nonexistent')
    expect(result.length).toBe(1)
  })
})

describe('renameColumn', () => {
  it('renames column by id', () => {
    const col = createColumn('Old')
    const result = renameColumn([col], col.id, 'New')
    expect(result[0].title).toBe('New')
  })

  it('does not rename other columns', () => {
    const a = createColumn('A')
    const b = createColumn('B')
    const result = renameColumn([a, b], a.id, 'Renamed')
    expect(result[1].title).toBe('B')
  })
})

describe('setColumnColor', () => {
  it('sets color on column by id', () => {
    const col = createColumn('Col')
    const result = setColumnColor([col], col.id, '#ff0000')
    expect(result[0].color).toBe('#ff0000')
  })
})

describe('addCard', () => {
  it('adds card to specified column', () => {
    const col = createColumn('Col')
    const result = addCard([col], col.id, 'New card')
    expect(result[0].cards.length).toBe(1)
    expect(result[0].cards[0].content).toBe('New card')
  })

  it('does not add empty content', () => {
    const col = createColumn('Col')
    const result = addCard([col], col.id, '  ')
    expect(result[0].cards.length).toBe(0)
  })

  it('does not add to wrong column', () => {
    const a = createColumn('A')
    const b = createColumn('B')
    const result = addCard([a, b], a.id, 'Card')
    expect(result[0].cards.length).toBe(1)
    expect(result[1].cards.length).toBe(0)
  })

  it('does not mutate original', () => {
    const col = createColumn('Col')
    addCard([col], col.id, 'Card')
    expect(col.cards.length).toBe(0)
  })
})

describe('removeCard', () => {
  it('removes card from column', () => {
    const col = createColumn('Col')
    const card = createCard('Card')
    col.cards = [card]
    const result = removeCard([col], col.id, card.id)
    expect(result[0].cards.length).toBe(0)
  })
})

describe('updateCardContent', () => {
  it('updates card content', () => {
    const col = createColumn('Col')
    const card = createCard('Old')
    col.cards = [card]
    const result = updateCardContent([col], col.id, card.id, 'New')
    expect(result[0].cards[0].content).toBe('New')
  })
})

describe('updateCard', () => {
  it('merges patch into card', () => {
    const col = createColumn('Col')
    const card = createCard('Task')
    col.cards = [card]
    const result = updateCard([col], col.id, card.id, { priority: 'high', labels: ['urgent'] })
    expect(result[0].cards[0].priority).toBe('high')
    expect(result[0].cards[0].labels).toEqual(['urgent'])
    expect(result[0].cards[0].content).toBe('Task')
  })
})

describe('moveCard', () => {
  it('moves card within same column (reorder)', () => {
    const col = createColumn('Col')
    const c1 = createCard('A')
    const c2 = createCard('B')
    const c3 = createCard('C')
    col.cards = [c1, c2, c3]
    const result = moveCard([col], { cardId: c3.id, fromId: col.id, toId: col.id, targetIndex: 0 })
    expect(result[0].cards.map((c) => c.content)).toEqual(['C', 'A', 'B'])
  })

  it('moves card to end when targetIndex undefined (same column)', () => {
    const col = createColumn('Col')
    const c1 = createCard('A')
    const c2 = createCard('B')
    col.cards = [c1, c2]
    const result = moveCard([col], { cardId: c1.id, fromId: col.id, toId: col.id })
    expect(result[0].cards.map((c) => c.content)).toEqual(['B', 'A'])
  })

  it('moves card between columns', () => {
    const a = createColumn('A')
    const b = createColumn('B')
    const c1 = createCard('Card1')
    const c2 = createCard('Card2')
    a.cards = [c1]
    b.cards = [c2]
    const result = moveCard([a, b], { cardId: c1.id, fromId: a.id, toId: b.id, targetIndex: 0 })
    expect(result.find((c) => c.id === a.id).cards.length).toBe(0)
    expect(result.find((c) => c.id === b.id).cards.map((c) => c.content)).toEqual(['Card1', 'Card2'])
  })

  it('appends to target column when targetIndex undefined (cross-column)', () => {
    const a = createColumn('A')
    const b = createColumn('B')
    const c1 = createCard('Card1')
    a.cards = [c1]
    b.cards = []
    const result = moveCard([a, b], { cardId: c1.id, fromId: a.id, toId: b.id })
    expect(result.find((c) => c.id === a.id).cards.length).toBe(0)
    expect(result.find((c) => c.id === b.id).cards.map((c) => c.content)).toEqual(['Card1'])
  })

  it('clamps targetIndex to valid range', () => {
    const a = createColumn('A')
    const b = createColumn('B')
    const c1 = createCard('Card1')
    a.cards = [c1]
    b.cards = []
    const result = moveCard([a, b], { cardId: c1.id, fromId: a.id, toId: b.id, targetIndex: 999 })
    expect(result.find((c) => c.id === b.id).cards.length).toBe(1)
  })

  it('returns columns unchanged if card not found', () => {
    const col = createColumn('Col')
    const result = moveCard([col], { cardId: 'missing', fromId: col.id, toId: col.id })
    expect(result).toEqual([col])
  })

  it('returns columns unchanged if from column not found', () => {
    const col = createColumn('Col')
    const result = moveCard([col], { cardId: 'x', fromId: 'nope', toId: col.id })
    expect(result).toEqual([col])
  })

  it('does not mutate original', () => {
    const col = createColumn('Col')
    const card = createCard('Card')
    col.cards = [card]
    moveCard([col], { cardId: card.id, fromId: col.id, toId: col.id, targetIndex: 0 })
    expect(col.cards.length).toBe(1)
  })
})

describe('reorderColumns', () => {
  it('reorders columns', () => {
    const a = createColumn('A')
    const b = createColumn('B')
    const c = createColumn('C')
    const result = reorderColumns([a, b, c], 0, 2)
    expect(result.map((col) => col.title)).toEqual(['B', 'C', 'A'])
  })

  it('returns same array if fromIndex === toIndex', () => {
    const cols = [createColumn('A'), createColumn('B')]
    const result = reorderColumns(cols, 0, 0)
    expect(result).toBe(cols)
  })

  it('returns same array for out of bounds indices', () => {
    const cols = [createColumn('A')]
    expect(reorderColumns(cols, -1, 0)).toBe(cols)
    expect(reorderColumns(cols, 0, 5)).toBe(cols)
  })
})

describe('defaultColumns', () => {
  it('returns 3 columns', () => {
    const cols = defaultColumns()
    expect(cols.length).toBe(3)
  })

  it('has correct titles', () => {
    const cols = defaultColumns()
    expect(cols.map((c) => c.title)).toEqual(['To Do', 'In Progress', 'Done'])
  })

  it('each column has empty cards', () => {
    const cols = defaultColumns()
    for (const col of cols) {
      expect(col.cards).toEqual([])
    }
  })
})
