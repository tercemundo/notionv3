import { useMemo } from 'react'
import { useDropzone } from 'react-dropzone'
import { Box, Typography, IconButton } from '@mui/material'
import { CloudUpload as UploadIcon, Close as CloseIcon } from '@mui/icons-material'

const baseStyle = {
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
  border: '2px dashed', borderColor: 'divider', borderRadius: 1, padding: 3,
  cursor: 'pointer', minHeight: 150, transition: 'border-color 0.2s',
  '&:hover': { borderColor: 'primary.main' },
}

const activeStyle = { borderColor: 'primary.main', bgcolor: 'action.hover' }
const acceptStyle = { borderColor: 'primary.main' }
const rejectStyle = { borderColor: 'error.main' }

export default function SingleImageDropzone({ value, onChange, disabled, width, height }) {
  const imageUrl = useMemo(() => {
    if (typeof value === 'string') return value
    if (value) return URL.createObjectURL(value)
    return null
  }, [value])

  const { getRootProps, getInputProps, isFocused, isDragAccept, isDragReject } = useDropzone({
    accept: { 'image/*': [] },
    multiple: false,
    disabled,
    onDrop: (acceptedFiles) => {
      const file = acceptedFiles[0]
      if (file) onChange?.(file)
    },
  })

  const style = {
    ...baseStyle,
    ...(isFocused ? activeStyle : {}),
    ...(isDragAccept ? acceptStyle : {}),
    ...(isDragReject ? rejectStyle : {}),
    ...(disabled ? { opacity: 0.5, cursor: 'default' } : {}),
    ...(imageUrl ? { border: 'none', padding: 0, minHeight: 0 } : {}),
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
  }

  return (
    <Box sx={{ position: 'relative' }}>
      <Box {...getRootProps({ style })}>
        <input {...getInputProps()} />
        {imageUrl ? (
          <Box sx={{ position: 'relative', width: '100%', height: '100%' }}>
            <Box component="img" src={imageUrl} alt="preview"
              sx={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 1 }} />
            {!disabled && (
              <IconButton size="small" onClick={(e) => { e.stopPropagation(); onChange?.(undefined) }}
                sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}>
                <CloseIcon sx={{ fontSize: 16 }} />
              </IconButton>
            )}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center' }}>
            <UploadIcon sx={{ fontSize: 36, color: 'text.secondary', mb: 1 }} />
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Click o arrastra para subir
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  )
}
