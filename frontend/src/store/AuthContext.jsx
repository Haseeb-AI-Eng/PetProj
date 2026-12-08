
import { createContext, useContext, useState } from 'react'
import { apiRequest } from '../services/api'

const Ctx = createContext(null)

const USER_KEY = 'petclinic_user'
const TOKEN_KEY = 'petclinic_token'

const loadUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser)

  // Save user and token after successful login
  const login = (newUser, token) => {
    setUser(newUser)

    try {
      localStorage.setItem(USER_KEY, JSON.stringify(newUser))

      if (token) {
        localStorage.setItem(TOKEN_KEY, token)
      }
    } catch (error) {
      console.error('Session storage error:', error)
    }
  }

  // Login through backend API with selected role
  const loginWithCredentials = async (email, password, expectedRole) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        expectedRole,
      }),
    })

    login(data.user, data.token)
    return data
  }

  // Register a pet owner or physician through the backend API
  const registerAccount = async (formData) => {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(formData),
    })

    login(data.user, data.token)
    return data
  }

  const logout = () => {
    setUser(null)

    try {
      localStorage.removeItem(USER_KEY)
      localStorage.removeItem(TOKEN_KEY)
    } catch (error) {
      console.error('Logout storage error:', error)
    }
  }

  return (
    <Ctx.Provider
      value={{
        user,
        login,
        loginWithCredentials,
        registerAccount,
        logout,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)

export const NAV_BY_ROLE = {
  admin: [
    'dashboard',
    'owners',
    'pets',
    'appointments',
    'farm-visits',
    'billing',
    'vaccinations',
    'staff',
  ],

  doctor: [
    'dashboard',
    'appointments',
    'farm-visits',
  ],

  receptionist: [
    'dashboard',
    'owners',
    'pets',
    'appointments',
    'farm-visits',
    'billing',
    'vaccinations',
  ],

  owner: [
    'dashboard',
    'pets',
    'appointments',
    'farm-visits',
  ],
}

export const ROLE_LABEL = {
  admin: 'Administrator',
  doctor: 'Physician',
  receptionist: 'Receptionist',
  owner: 'Animal Owner',
}
