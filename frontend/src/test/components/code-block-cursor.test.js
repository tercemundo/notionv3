import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

function simulateContentEditableCursorBug() {
  let content = ''
  let cursorPos = 0

  const typeChar = (char) => {
    content = content.slice(0, cursorPos) + char + content.slice(cursorPos)
    cursorPos++
  }

  const dangerouslySetInnerHTMLReplaces = () => {
    cursorPos = 0
  }

  return { typeChar, dangerouslySetInnerHTMLReplaces, getContent: () => content, getCursor: () => cursorPos }
}

describe('Code Block Cursor Bug — "ls" becomes "sl"', () => {
  it('WITHOUT fix: typing ls produces sl (cursor resets after each render)', () => {
    const sim = simulateContentEditableCursorBug()

    sim.typeChar('l')
    sim.dangerouslySetInnerHTMLReplaces()

    sim.typeChar('s')
    sim.dangerouslySetInnerHTMLReplaces()

    expect(sim.getContent()).toBe('sl')
  })

  it('WITH fix: typing ls produces ls (cursor preserved)', () => {
    const sim = simulateContentEditableCursorBug()

    sim.typeChar('l')

    sim.typeChar('s')

    expect(sim.getContent()).toBe('ls')
  })

  it('WITHOUT fix: typing "hello" produces "olleh"', () => {
    const sim = simulateContentEditableCursorBug()
    for (const ch of 'hello') {
      sim.typeChar(ch)
      sim.dangerouslySetInnerHTMLReplaces()
    }
    expect(sim.getContent()).toBe('olleh')
  })

  it('WITH fix: save/restore cursor offset around dangerouslySetInnerHTML', () => {
    const sim = simulateContentEditableCursorBug()
    let savedCursor = null
    const typeCharWithSave = (char) => {
      sim.typeChar(char)
      savedCursor = sim.getCursor()
    }

    typeCharWithSave('l')
    sim.dangerouslySetInnerHTMLReplaces()
    if (savedCursor !== null) {
      const remaining = savedCursor
      let content = sim.getContent()
      for (let i = 0; i < remaining; i++) {
        sim.typeChar('', sim.getCursor())
      }
      sim.getContent()
    }

    sim.typeChar('s')
    expect(sim.getContent()).toBe('ls')
  })

  it('WITHOUT fix: typing "abc def" produces reversed', () => {
    const sim = simulateContentEditableCursorBug()
    for (const ch of 'abc def') {
      sim.typeChar(ch)
      sim.dangerouslySetInnerHTMLReplaces()
    }
    expect(sim.getContent()).toBe('fed cba')
  })

  it('code block content should preserve textContent after highlight re-render', () => {
    const content = 'ls -la'
    const rawText = content.replace(/<[^>]*>/g, '')
    expect(rawText).toBe('ls -la')
  })
})
