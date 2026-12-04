import Home from './Home'
import Privacy from './Privacy'

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '')
  if (path === '/privacidad') return <Privacy />
  return <Home />
}
