import { describe, it, expect, beforeEach } from 'vitest'
import useCoverImage from '../../hooks/useCoverImage'

beforeEach(() => {
  useCoverImage.setState({ isOpen: false, url: undefined })
})

describe('useCoverImage store', () => {
  it('has initial state', () => {
    const { isOpen, url } = useCoverImage.getState()
    expect(isOpen).toBe(false)
    expect(url).toBeUndefined()
  })

  it('onOpen sets isOpen to true and url to undefined', () => {
    useCoverImage.getState().onOpen()
    const { isOpen, url } = useCoverImage.getState()
    expect(isOpen).toBe(true)
    expect(url).toBeUndefined()
  })

  it('onClose sets isOpen to false and url to undefined', () => {
    useCoverImage.getState().onOpen()
    useCoverImage.getState().onClose()
    const { isOpen, url } = useCoverImage.getState()
    expect(isOpen).toBe(false)
    expect(url).toBeUndefined()
  })

  it('onReplace sets isOpen to true and url to value', () => {
    useCoverImage.getState().onReplace('https://example.com/image.jpg')
    const { isOpen, url } = useCoverImage.getState()
    expect(isOpen).toBe(true)
    expect(url).toBe('https://example.com/image.jpg')
  })

  it('onReplace overwrites previous url', () => {
    useCoverImage.getState().onReplace('first.jpg')
    useCoverImage.getState().onReplace('second.jpg')
    const { url } = useCoverImage.getState()
    expect(url).toBe('second.jpg')
  })

  it('onClose clears url set by onReplace', () => {
    useCoverImage.getState().onReplace('image.jpg')
    useCoverImage.getState().onClose()
    const { isOpen, url } = useCoverImage.getState()
    expect(isOpen).toBe(false)
    expect(url).toBeUndefined()
  })
})
