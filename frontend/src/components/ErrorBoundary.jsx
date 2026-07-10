import { Component } from 'react'
import { Box, Typography, Button } from '@mui/material'
import { ErrorOutline } from '@mui/icons-material'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, gap: 2 }}>
          <ErrorOutline sx={{ fontSize: 48, color: 'error.main' }} />
          <Typography variant="h6">Algo salió mal</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 400, textAlign: 'center' }}>
            {this.state.error?.message || 'Ha ocurrido un error inesperado.'}
          </Typography>
          <Button variant="outlined" size="small" onClick={() => this.setState({ hasError: false, error: null })}>
            Reintentar
          </Button>
        </Box>
      )
    }
    return this.props.children
  }
}