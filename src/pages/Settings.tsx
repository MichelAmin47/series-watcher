import { Button, Card, PageTitle } from '../components/ui'
import { t } from '../i18n/strings'
import { promptInstall, usePwa } from '../lib/pwa'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'

export function Settings() {
  const { session } = useAuth()
  const { canInstall } = usePwa()
  const email = session?.user.email

  return (
    <div className="flex flex-col gap-4">
      <PageTitle>{t.settings.title}</PageTitle>

      {canInstall && (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold">{t.pwa.installTitle}</h2>
          <p className="text-sm text-muted">{t.pwa.installHint}</p>
          <Button onClick={() => void promptInstall()}>{t.pwa.install}</Button>
        </Card>
      )}

      <Card className="flex flex-col gap-3">
        {email && <p className="text-sm text-muted">{t.settings.signedInAs(email)}</p>}
        <Button variant="secondary" onClick={() => void supabase.auth.signOut()}>
          {t.settings.signOut}
        </Button>
      </Card>
    </div>
  )
}
