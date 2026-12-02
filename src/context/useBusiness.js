import { createContext, useContext } from 'react'

export const Business = createContext(null)
export const useBusiness = () => useContext(Business)
