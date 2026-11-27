import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Eye, EyeOff, LockKeyhole, Sparkles } from 'lucide-react'
import useSWR from 'swr'
import type { LegacyRuntime } from './legacy'
import { Brand, Button, LoadingState } from './portal-ui'

interface AuthStatus {
  needsSetup: boolean
  google: boolean
}

export function AuthPage({ runtime, query, onAuthenticated }: {
  runtime: LegacyRuntime
  query: URLSearchParams
  onAuthenticated: (me: any) => Promise<void>
}) {
  const { data: status, error: statusError, isLoading, mutate } = useSWR<AuthStatus>(
    'auth-status',
    () => runtime.api.api('/auth/status'),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  )
  const [visiblePassword, setVisiblePassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const queryError = query.get('error')
  const pending = query.get('pending') !== null

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setSubmitting(true)
    const form = event.currentTarget
    const fields = new FormData(form)
    const credentials = {
      name: String(fields.get('name') || '').trim(),
      username: String(fields.get('username') || '').trim(),
      password: String(fields.get('password') || ''),
    }
    if (!credentials.username || !credentials.password) {
      setErrorMessage('Enter your username and password.')
      setSubmitting(false)
      return
    }
    try {
      if (status?.needsSetup) await runtime.api.api('/auth/setup', 'POST', credentials)
      const result = await runtime.api.api('/auth/login', 'POST', credentials)
      runtime.api.setToken(result.token)
      localStorage.setItem('user', JSON.stringify(result.user))
      const me = await runtime.api.api('/me')
      await onAuthenticated(me)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Sign-in failed. Please try again.')
      setSubmitting(false)
      form.querySelector<HTMLInputElement>('input[name="password"]')?.select()
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-showcase" aria-labelledby="auth-promise">
        <div className="auth-glow auth-glow--one" />
        <div className="auth-glow auth-glow--two" />
        <div className="auth-showcase-content">
          <div className="auth-showcase-brand"><Brand /></div>
          <div className="auth-story">
            <div className="auth-eyebrow"><Sparkles size={15} aria-hidden="true" /> A calmer way to run the school day</div>
            <h1 id="auth-promise">Every day on record.<br /><span>Every teacher, counted.</span></h1>
            <p>One thoughtful workspace for attendance, leave and the people who make Sanskruti.</p>
            <div className="auth-feature-card">
              <div className="feature-orbit" aria-hidden="true"><span /><span /><span /></div>
              <div className="feature-card-copy"><small>YOUR SCHOOL, IN SYNC</small><strong>From first bell to monthly close.</strong><span>Clear records. Confident decisions.</span></div>
              <div className="feature-card-mark" aria-hidden="true"><LockKeyhole /></div>
            </div>
            <div className="auth-benefits" aria-label="Workspace features">
              <span><i /> Attendance</span><span><i /> Leave & approvals</span><span><i /> Staff records</span>
            </div>
          </div>
          <p className="auth-copyright">© {new Date().getFullYear()} Sanskruti – An English Medium School</p>
        </div>
        <div className="auth-art" aria-hidden="true"><img src="/assets/attendance-hero.png" alt="" /></div>
      </section>

      <section className="auth-panel" aria-labelledby="sign-in-title">
        <div className="auth-panel-top"><Brand compact /><span className="secure-label"><LockKeyhole size={14} aria-hidden="true" /> Secure staff access</span></div>
        <div className="auth-form-wrap">
          {isLoading ? <LoadingState label="Preparing secure sign-in" /> : null}
          {statusError ? (
            <div className="auth-status-error" role="alert">
              <strong>We could not reach the sign-in service.</strong>
              <p>{statusError instanceof Error ? statusError.message : 'Check your connection and try again.'}</p>
              <Button type="button" variant="soft" onClick={() => void mutate()}>Try again</Button>
            </div>
          ) : null}
          {status ? (
            <>
              <div className="form-intro">
                <span className="form-kicker">STAFF WORKSPACE</span>
                <h2 id="sign-in-title">{status.needsSetup ? 'Set up your admin account' : 'Welcome back'}</h2>
                <p>{status.needsSetup ? 'Create the first administrator account to get started.' : 'Sign in to continue to your school workspace.'}</p>
              </div>

              {queryError ? <div className="form-notice form-notice--error" role="alert">{queryError}</div> : null}
              {pending ? <div className="form-notice form-notice--info" role="status">Access requested. A school administrator will review your request.</div> : null}

              {status.google && !status.needsSetup ? (
                <>
                  <a className="google-signin" href="/api/auth/google/start"><span className="google-g" aria-hidden="true">G</span>Continue with Google<ArrowUpRight size={16} aria-hidden="true" /></a>
                  <div className="auth-divider"><span />or use your username<span /></div>
                </>
              ) : null}

              <form className="signin-form" onSubmit={submit} noValidate>
                {status.needsSetup ? (
                  <label className="form-field"><span>Your name</span><input name="name" autoComplete="name" placeholder="Your full name" /></label>
                ) : null}
                <label className="form-field"><span>Username or email</span><input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required placeholder="Enter your username" /></label>
                <label className="form-field"><span>Password</span><span className="password-wrap"><input name="password" type={visiblePassword ? 'text' : 'password'} autoComplete={status.needsSetup ? 'new-password' : 'current-password'} required placeholder="Enter your password" /><button type="button" className="password-toggle" aria-label={visiblePassword ? 'Hide password' : 'Show password'} aria-pressed={visiblePassword} onClick={() => setVisiblePassword((value) => !value)}>{visiblePassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>{status.needsSetup ? <small>Use at least 8 characters with letters and numbers.</small> : null}</label>
                {errorMessage ? <p className="form-error" role="alert">{errorMessage}</p> : null}
                <Button className="signin-submit" type="submit" disabled={submitting} icon={<ArrowUpRight size={17} aria-hidden="true" />}>
                  {submitting ? 'Signing you in…' : status.needsSetup ? 'Create account and sign in' : 'Sign in to workspace'}
                </Button>
              </form>
              <p className="forgot-copy">Need a password reset? Contact your school administrator.</p>
            </>
          ) : null}
        </div>
        <p className="auth-panel-foot">Access is managed by your school. Your records stay protected.</p>
      </section>
    </main>
  )
}
