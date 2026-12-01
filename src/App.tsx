import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { OfflineNotice, OfflineScreen, UpdateToast } from './components/Pwa'
import { Button, Card, ErrorNote, Spinner } from './components/ui'
import { t } from './i18n/strings'
import { isNetworkError } from './lib/network'
import { supabase } from './lib/supabase'
import { List } from './pages/List'
import { Login } from './pages/Login'
import { Search } from './pages/Search'
import { Settings } from './pages/Settings'
import { ShowDetail } from './pages/ShowDetail'
import { AuthProvider, useAuth } from './state/auth'
import { BacklogProvider, useBacklog } from './state/backlog'

function SignedIn() {
  const { loading, error, householdId, refresh } = useBacklog()

  // A start without connection ends in the error state; pick the data up by
  // itself once the connection is back.
  useEffect(() => {
    if (!error) return
    const retry = () => void refresh()
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [error, refresh])

  if (loading) return <Spinner />
  if (error) {
    // The device can claim to be online without a working connection.
    if (isNetworkError(error)) return <OfflineNotice onRetry={() => void refresh()} />
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
        <ErrorNote>{t.common.genericError}</ErrorNote>
        <Button onClick={() => void refresh()}>{t.common.retry}</Button>
      </main>
    )
  }
  if (!householdId) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
        <Card className="flex flex-col gap-3 text-center">
          <h1 className="text-xl font-extrabold">{t.noHousehold.title}</h1>
          <p className="text-muted">{t.noHousehold.body}</p>
          <Button variant="secondary" onClick={() => void supabase.auth.signOut()}>
            {t.settings.signOut}
          </Button>
        </Card>
      </main>
    )
  }

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<List />} />
          <Route path="add" element={<Search />} />
          <Route path="show/:tmdbId" element={<ShowDetail />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}

function Root() {
  const { ready, session } = useAuth()
  if (!ready) return <Spinner />
  if (!session) return <Login />
  return (
    <BacklogProvider key={session.user.id} userId={session.user.id}>
      <SignedIn />
    </BacklogProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
      <UpdateToast />
      <OfflineScreen />
    </AuthProvider>
  )
}
