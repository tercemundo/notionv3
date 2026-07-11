import { describe, it, expect, beforeEach } from 'vitest'
import useWordCount from '../../hooks/useWordCount'

beforeEach(() => {
  useWordCount.setState({ wordCount: 0, charCount: 0 })
})

describe('useWordCount store', () => {
  it('has initial state', () => {
    const { wordCount, charCount } = useWordCount.getState()
    expect(wordCount).toBe(0)
    expect(charCount).toBe(0)
  })

  it('setCounts updates both values', () => {
    useWordCount.getState().setCounts(10, 50)
    const { wordCount, charCount } = useWordCount.getState()
    expect(wordCount).toBe(10)
    expect(charCount).toBe(50)
  })

  it('reset returns to initial state', () => {
    useWordCount.getState().setCounts(100, 500)
    useWordCount.getState().reset()
    const { wordCount, charCount } = useWordCount.getState()
    expect(wordCount).toBe(0)
    expect(charCount).toBe(0)
  })

  it('setCounts overwrites previous values', () => {
    useWordCount.getState().setCounts(10, 50)
    useWordCount.getState().setCounts(20, 100)
    const { wordCount, charCount } = useWordCount.getState()
    expect(wordCount).toBe(20)
    expect(charCount).toBe(100)
  })
})
