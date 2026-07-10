import { createTheme } from '@mui/material/styles'

export const getTheme = (mode) => createTheme({
  palette: {
    mode,
    ...(mode === 'dark' ? {
      background: {
        default: '#191919',
        paper: '#202020',
      },
      text: {
        primary: '#e3e2e0',
        secondary: '#9b9a98',
      },
      divider: '#2F2F2F',
    } : {
      background: {
        default: '#ffffff',
        paper: '#ffffff',
      },
      text: {
        primary: '#37352f',
        secondary: '#6b6b6b',
      },
      divider: '#e9e9e7',
    }),
  },
  typography: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, "Apple Color Emoji", Arial, sans-serif',
  },
  shape: {
    borderRadius: 8,
  },
})
