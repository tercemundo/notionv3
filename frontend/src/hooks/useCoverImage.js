import { create } from 'zustand'

const useCoverImage = create((set) => ({
  isOpen: false,
  url: undefined,
  onOpen: () => set({ isOpen: true, url: undefined }),
  onClose: () => set({ isOpen: false, url: undefined }),
  onReplace: (url) => set({ isOpen: true, url }),
}))

export default useCoverImage
