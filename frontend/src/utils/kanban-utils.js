/**
 * @file Utilidades puras para el bloque Kanban (sin React, sin MUI).
 * Portado desde notionclone/src/lib/kanban-utils.ts (TS) a JS plano.
 *
 * @typedef {{ id: string, content: string, description?: string, dueDate?: string, labels?: string[], priority?: 'low'|'medium'|'high', subtasks?: Array<{ id: string, text: string, done: boolean }> }} KanbanCard
 * @typedef {{ id: string, title: string, cards: KanbanCard[], color?: string }} KanbanColumn
 * @typedef {{ cardId: string, fromId: string, toId: string, targetIndex?: number }} MoveSpec
 */

export function genId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function createColumn(title, color) {
  return { id: genId(), title, cards: [], color }
}

export function createCard(content) {
  return { id: genId(), content }
}

export function addColumn(columns, title, color) {
  return [...columns, createColumn(title, color)]
}

export function removeColumn(columns, id) {
  return columns.filter((c) => c.id !== id)
}

export function renameColumn(columns, id, title) {
  return columns.map((c) => (c.id === id ? { ...c, title } : c))
}

export function setColumnColor(columns, id, color) {
  return columns.map((c) => (c.id === id ? { ...c, color } : c))
}

export function addCard(columns, columnId, content) {
  if (!content.trim()) return columns
  const card = createCard(content)
  return columns.map((c) =>
    c.id === columnId ? { ...c, cards: [...c.cards, card] } : c
  )
}

export function removeCard(columns, columnId, cardId) {
  return columns.map((c) =>
    c.id === columnId ? { ...c, cards: c.cards.filter((card) => card.id !== cardId) } : c
  )
}

export function updateCardContent(columns, columnId, cardId, content) {
  return columns.map((c) =>
    c.id === columnId
      ? { ...c, cards: c.cards.map((card) => (card.id === cardId ? { ...card, content } : card)) }
      : c
  )
}

export function updateCard(columns, columnId, cardId, patch) {
  return columns.map((c) =>
    c.id === columnId
      ? { ...c, cards: c.cards.map((card) => (card.id === cardId ? { ...card, ...patch } : card)) }
      : c
  )
}

export function removeCardGlobal(columns, cardId) {
  return columns.map((c) => ({ ...c, cards: c.cards.filter((card) => card.id !== cardId) }))
}

export function moveCard(columns, spec) {
  const { cardId, fromId, toId, targetIndex } = spec
  const fromCol = columns.find((c) => c.id === fromId)
  if (!fromCol) return columns
  const card = fromCol.cards.find((c) => c.id === cardId)
  if (!card) return columns

  const toCol = columns.find((c) => c.id === toId)
  const removed = fromCol.cards.filter((c) => c.id !== cardId)

  if (fromId === toId) {
    const insertAt = targetIndex === undefined ? removed.length : Math.max(0, Math.min(targetIndex, removed.length))
    const inserted = [...removed.slice(0, insertAt), card, ...removed.slice(insertAt)]
    return columns.map((c) => (c.id === toId ? { ...c, cards: inserted } : c))
  }

  if (!toCol) return columns
  const insertAt =
    targetIndex === undefined ? toCol.cards.length : Math.max(0, Math.min(targetIndex, toCol.cards.length))
  const targetCards = [...toCol.cards.slice(0, insertAt), card, ...toCol.cards.slice(insertAt)]

  return columns.map((c) => {
    if (c.id === fromId) return { ...c, cards: removed }
    if (c.id === toId) return { ...c, cards: targetCards }
    return c
  })
}

export function reorderColumns(columns, fromIndex, toIndex) {
  if (fromIndex === toIndex) return columns
  if (fromIndex < 0 || fromIndex >= columns.length || toIndex < 0 || toIndex >= columns.length) return columns
  const next = [...columns]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}

export function defaultColumns() {
  return [
    createColumn('To Do'),
    createColumn('In Progress'),
    createColumn('Done'),
  ]
}
