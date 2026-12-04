import { lazy, Suspense } from 'react'
import Home from './Home'
import Privacy from './Privacy'

// El panel de DJs se descarga aparte: los clientes no cargan ese código.
const DjView = lazy(() => import('./panel/DjView'))
const Settings = lazy(() => import('./panel/Settings'))

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '')
  if (path === '/privacidad') return <Privacy />
  if (path === '/dj' || path === '/ajustes') {
    return <Suspense fallback={null}>{path === '/dj' ? <DjView /> : <Settings />}</Suspense>
  }
  return <Home />
}
