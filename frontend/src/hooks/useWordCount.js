import { create } from 'zustand'

const useWordCount = create((set) => ({
  wordCount: 0,
  charCount: 0,
  setCounts: (wordCount, charCount) => set({ wordCount, charCount }),
  reset: () => set({ wordCount: 0, charCount: 0 }),
}))

export default useWordCount
