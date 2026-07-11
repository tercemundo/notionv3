import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import SingleImageDropzone from '../../components/SingleImageDropzone'

describe('SingleImageDropzone', () => {
  it('renders upload prompt when no file', () => {
    render(<SingleImageDropzone value={null} onChange={vi.fn()} />)
    expect(screen.getByText(/Click o arrastra para subir/i)).toBeInTheDocument()
  })

  it('calls onChange with File when input receives a file', async () => {
    const onChange = vi.fn()
    render(<SingleImageDropzone value={null} onChange={onChange} />)
    const input = document.querySelector('input[type="file"]')
    expect(input).toBeTruthy()

    const file = new File(['fake image'], 'test.png', { type: 'image/png' })
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(file)
    })
  })

  it('shows image preview when value is a File', () => {
    const file = new File(['fake image'], 'test.png', { type: 'image/png' })
    render(<SingleImageDropzone value={file} onChange={vi.fn()} />)
    const img = document.querySelector('img')
    expect(img).toBeTruthy()
    expect(img.alt).toBe('preview')
  })

  it('shows image preview when value is a string URL', () => {
    render(<SingleImageDropzone value="http://example.com/image.png" onChange={vi.fn()} />)
    const img = document.querySelector('img')
    expect(img).toBeTruthy()
    expect(img.src).toContain('example.com')
  })

  it('clears value when X button clicked', async () => {
    const onChange = vi.fn()
    const file = new File(['fake image'], 'test.png', { type: 'image/png' })
    render(<SingleImageDropzone value={file} onChange={onChange} />)
    const clearBtn = screen.getByRole('button')
    fireEvent.click(clearBtn)
    expect(onChange).toHaveBeenCalledWith(undefined)
  })

  it('renders without error when disabled', () => {
    render(<SingleImageDropzone value={null} onChange={vi.fn()} disabled />)
    expect(screen.getByText(/Click o arrastra/i)).toBeInTheDocument()
  })
})
