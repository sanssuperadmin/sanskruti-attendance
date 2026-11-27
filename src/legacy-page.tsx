import { useEffect, useRef, useState } from 'react'
import { getLegacyRuntime, loadLegacyPage } from './legacy'
import type { LegacyRuntime } from './legacy'
import { LoadingState } from './portal-ui'
import type { NavItem } from './navigation'

export function LegacyPage({ item, me, staffId }: { item: NavItem; me: any; staffId: string | null }) {
  const host = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [message, setMessage] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const [loadedRoute, setLoadedRoute] = useState('')
  const routeId = `${item.key}${staffId ? `/${staffId}` : ''}`
  const isReady = status === 'ready' && loadedRoute === routeId

  useEffect(() => {
    let alive = true
    const renderPage = async () => {
      try {
        const runtime: LegacyRuntime = await getLegacyRuntime()
        runtime.main.ctx.me = me
        runtime.main.ctx.param = staffId
        if (item.data && !runtime.main.ctx.data) await runtime.main.reload()
        const modulePath = item.key === 'staff' && staffId ? 'staff-profile' : item.key
        const page = await loadLegacyPage(`/js/pages/${modulePath}.js`)
        if (!alive || !host.current) return
        host.current.replaceChildren()
        await page.default(host.current, runtime.main.ctx)
        if (alive) {
          setLoadedRoute(routeId)
          setStatus('ready')
          document.title = `${item.label} · Sanskruti Attendance`
          document.getElementById('main')?.focus({ preventScroll: true })
        }
      } catch (error) {
        if (!alive) return
        setMessage(error instanceof Error ? error.message : 'This page could not be loaded.')
        setStatus('error')
      }
    }
    setStatus('loading')
    void renderPage()
    return () => { alive = false }
  }, [item, me, staffId, retryKey])

  return (
    <div className="legacy-page-frame" data-legacy-route={routeId} data-legacy-ready={isReady}>
      {!isReady && status !== 'error' ? <LoadingState label={`Opening ${item.label.toLowerCase()}`} /> : null}
      {status === 'error' ? (
        <section className="legacy-load-error" role="alert">
          <strong>This page could not load</strong>
          <p>{message}</p>
          <button className="ui-button ui-button--soft" type="button" onClick={() => setRetryKey((value) => value + 1)}>Try again</button>
        </section>
      ) : null}
      <div className="legacy-page-content" ref={host} hidden={!isReady} />
    </div>
  )
}
