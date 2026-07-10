import { Box, Skeleton } from '@mui/material'

export function PageSkeleton() {
  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: 6, py: 4 }}>
      <Skeleton variant="circular" width={40} height={40} sx={{ mb: 1 }} />
      <Skeleton variant="text" width="60%" height={48} sx={{ mb: 1 }} />
      <Skeleton variant="text" width="30%" height={20} sx={{ mb: 3 }} />
      {Array.from({ length: 8 }).map((_, i) => (
        <Box key={i} sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
          <Skeleton variant="rounded" width={16} height={16} sx={{ flexShrink: 0, mt: 0.5 }} />
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="text" width={`${50 + Math.random() * 40}%`} height={20} />
          </Box>
        </Box>
      ))}
    </Box>
  )
}

export function SidebarSkeleton() {
  return (
    <Box sx={{ width: 260, p: 2, borderRight: 1, borderColor: 'divider' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <Skeleton variant="circular" width={28} height={28} />
        <Skeleton variant="text" width={120} height={24} />
      </Box>
      {Array.from({ length: 6 }).map((_, i) => (
        <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, ml: i > 2 ? 2 : 0 }}>
          <Skeleton variant="circular" width={16} height={16} />
          <Skeleton variant="text" width={`${60 + Math.random() * 30}%`} height={18} />
        </Box>
      ))}
    </Box>
  )
}