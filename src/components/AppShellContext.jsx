import { createContext } from 'react'

export const AppShellContext = createContext({
  session: null,
  portalDriver: null,
  setPortalDriver: () => {},
  installAvailable: false,
  installPromptAvailable: false,
  installApp: async () => {},
  signOutEverywhere: async () => {}
})
