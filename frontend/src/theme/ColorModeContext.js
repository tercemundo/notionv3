import React from 'react'

const ColorModeContext = React.createContext({ toggleColorMode: () => {}, mode: 'light' })
export default ColorModeContext
