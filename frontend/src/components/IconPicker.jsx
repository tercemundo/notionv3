import { useState, useRef } from 'react'
import { Box, Popover } from '@mui/material'
import data from '@emoji-mart/data'
import Picker from '@emoji-mart/react'

export default function IconPicker({ value, onChange, children }) {
  const [anchorEl, setAnchorEl] = useState(null)

  const handleOpen = (e) => {
    e.stopPropagation()
    setAnchorEl(e.currentTarget)
  }

  const handleClose = () => setAnchorEl(null)

  const handleSelect = (emoji) => {
    onChange(emoji.native)
    handleClose()
  }

  return (
    <>
      <Box onClick={handleOpen} sx={{ cursor: 'pointer', display: 'inline-flex' }}>
        {children}
      </Box>
      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <Picker
          data={data}
          onEmojiSelect={handleSelect}
          theme="auto"
          locale="es"
          previewPosition="none"
          skinTonePosition="none"
          maxFrequentRows={2}
          perLine={8}
        />
      </Popover>
    </>
  )
}
