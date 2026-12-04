// Minimal hash router so the project has no extra dependency.
// To move to react-router-dom later, replace this file and keep the same
// Link / navigate / useParams-style usage in the pages.
import { useEffect, useState } from 'react'

const getPath = () => window.location.hash.replace(/^#/, '') || '/'

export function usePath() {
  const [path, setPath] = useState(getPath())
  useEffect(() => {
    const onChange = () => setPath(getPath())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return path
}

export const navigate = (to) => {
  window.location.hash = to
}

export function Link({ to, children, ...rest }) {
  return (
    <a href={'#' + to} {...rest}>
      {children}
    </a>
  )
}

export function matchRoute(routes, path) {
  for (const route of routes) {
    const keys = []
    const pattern = route.path.replace(/:([^/]+)/g, (_, k) => {
      keys.push(k)
      return '([^/]+)'
    })
    const m = path.match(new RegExp('^' + pattern + '/?$'))
    if (m) {
      const params = {}
      keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])))
      return { route, params }
    }
  }
  return null
}
