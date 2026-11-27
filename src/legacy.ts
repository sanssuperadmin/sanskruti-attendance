export interface LegacyContext {
  data: unknown
  month: string | null
  me: unknown
  param: string | null
  [key: string]: unknown
}

export interface LegacyRuntime {
  main: {
    ctx: LegacyContext
    reload: () => Promise<unknown>
    can: (permission?: string | string[] | null) => boolean
    getUser: () => Record<string, unknown>
  }
  api: {
    api: (path: string, method?: string, data?: unknown) => Promise<any>
    setToken: (token: string | null) => void
    hasToken: () => boolean
  }
  ui: {
    applyTheme: (theme?: string) => void
    getTheme: () => string
    setTheme: (theme: string) => void
    pwa: { prompt: { prompt: () => Promise<unknown> } | null }
    isInstalled: () => boolean
  }
}

export interface LegacyPageModule {
  default: (element: HTMLElement, context: LegacyContext) => void | Promise<void>
}

let runtimePromise: Promise<LegacyRuntime> | undefined

export function getLegacyRuntime(): Promise<LegacyRuntime> {
  window.__SANSKRUTI_REACT__ = true
  if (!runtimePromise) {
    const load = (path: string) => import(/* @vite-ignore */ new URL(path, window.location.origin).href)
    runtimePromise = Promise.all([load('/js/main.js'), load('/js/api.js'), load('/js/ui.js')]).then(([main, api, ui]) => ({
      main: main as LegacyRuntime['main'],
      api: api as LegacyRuntime['api'],
      ui: ui as LegacyRuntime['ui'],
    }))
  }
  return runtimePromise
}

export function loadLegacyPage(path: string): Promise<LegacyPageModule> {
  return import(/* @vite-ignore */ new URL(path, window.location.origin).href) as Promise<LegacyPageModule>
}
