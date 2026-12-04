import { createContext, useContext, useState } from 'react'

const Ctx = createContext(null)
const KEY = 'petclinic_user'

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(load)

  const login = (u) => {
    setUser(u)
    try {
      localStorage.setItem(KEY, JSON.stringify(u))
    } catch {
      /* storage unavailable, keep in memory */
    }
  }
  const logout = () => {
    setUser(null)
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
  }
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

// Which sidebar pages each role can open.
export const NAV_BY_ROLE = {
  admin: ['dashboard', 'owners', 'pets', 'appointments', 'billing', 'vaccinations'],
  doctor: ['dashboard', 'appointments', 'pets', 'vaccinations'],
  receptionist: ['dashboard', 'owners', 'pets', 'appointments', 'billing', 'vaccinations'],
  owner: ['dashboard', 'pets', 'appointments', 'billing', 'vaccinations'],
}

export const ROLE_LABEL = { admin: 'Administrator', doctor: 'Veterinarian', receptionist: 'Receptionist', owner: 'Pet Owner' }
