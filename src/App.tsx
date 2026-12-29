import { BrowserRouter } from 'react-router'
import AuthProvider from './context/AuthProvider'
import { ThemeProvider } from './context/ThemeContext'
import AppRoutes from './routes/AppRoutes'

import './App.css'
import './styles/theme.css'

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}

export default App