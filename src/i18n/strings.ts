import type { Audience, Status } from '../lib/database.types'

/**
 * All user-facing UI text lives here (Dutch). To add another language,
 * create a second object with the same shape and switch the export.
 */
export const nl = {
  appName: 'Serie Watcher',
  tagline: 'Welke series we nog willen kijken.',
  common: {
    loading: 'Even geduld…',
    back: 'Terug',
    retry: 'Opnieuw proberen',
    genericError: 'Er ging iets mis. Probeer het opnieuw.',
  },
  nav: {
    list: 'Lijst',
    add: 'Toevoegen',
    settings: 'Instellingen',
  },
  audience: {
    together: 'Samen',
    me: 'Ik',
  } satisfies Record<Audience, string>,
  audienceLong: {
    together: 'Samen met Zhara',
    me: 'Alleen ik',
  } satisfies Record<Audience, string>,
  status: {
    watching: 'Bezig',
    want: 'Willen we zien',
    done: 'Uitgekeken',
    dropped: 'Gestopt',
  } satisfies Record<Status, string>,
  statusMe: {
    watching: 'Bezig',
    want: 'Wil ik zien',
    done: 'Uitgekeken',
    dropped: 'Gestopt',
  } satisfies Record<Status, string>,
  login: {
    title: 'Inloggen',
    intro: 'Vul je e-mailadres in. Je krijgt een mail met een link waarmee je direct bent ingelogd.',
    emailLabel: 'E-mailadres',
    emailPlaceholder: 'jij@voorbeeld.nl',
    submit: 'Stuur inloglink',
    sending: 'Versturen…',
    sentTitle: 'Check je mail!',
    sentBody: (email: string) =>
      `We hebben een inloglink gestuurd naar ${email}. Open de link op dit apparaat om in te loggen.`,
    otherEmail: 'Ander e-mailadres gebruiken',
    linkError: 'De inloglink werkte niet (misschien verlopen). Vraag een nieuwe aan.',
  },
  noHousehold: {
    title: 'Geen huishouden gevonden',
    body: 'Serie Watcher gebruikt hetzelfde huishouden als Filmavond. Log in met het e-mailadres dat je daar gebruikt.',
  },
  list: {
    empty: 'Nog niets op de lijst.',
    emptyHint: 'Zoek een serie en zet hem op de lijst.',
    addFirst: 'Serie zoeken',
    count: (n: number) => (n === 1 ? '1 serie' : `${n} series`),
    reorderFailed: 'De nieuwe volgorde kon niet worden opgeslagen.',
    startFailed: 'Het nieuwe seizoen kon niet worden gestart.',
    hasNewSeason: 'heeft een nieuw seizoen',
  },
  reorder: {
    instructions:
      'Houd een serie ingedrukt en sleep hem naar een andere plek. Met het toetsenbord: druk op spatie om op te pakken, ' +
      'gebruik de pijltjes omhoog en omlaag om te verplaatsen, en druk op spatie of Enter om neer te zetten of op Escape om te annuleren.',
    pickedUp: (name: string, at: number, of: number) => `${name} opgepakt, plek ${at} van ${of}.`,
    movedTo: (name: string, at: number, of: number) => `${name} verplaatst naar plek ${at} van ${of}.`,
    dropped: (name: string, at: number, of: number) => `${name} neergezet op plek ${at} van ${of}.`,
    cancelled: (name: string) => `Verplaatsen van ${name} geannuleerd.`,
  },
  season: {
    current: (n: number) => `Seizoen ${n}`,
    of: (n: number, total: number) => `Seizoen ${n} van ${total}`,
    upTo: (n: number) => `Gezien t/m seizoen ${n}`,
    seasons: (n: number) => (n === 1 ? '1 seizoen' : `${n} seizoenen`),
    newSeason: 'Nieuw seizoen',
    start: (n: number) => `Begin aan seizoen ${n}`,
    announcedFrom: (n: number, date: string) => `Seizoen ${n} vanaf ${date}`,
    announced: (n: number) => `Seizoen ${n} aangekondigd`,
    nextAir: (date: string) => `Nieuwe aflevering ${date}`,
    label: 'Seizoen',
    lower: 'Seizoen lager',
    higher: 'Seizoen hoger',
    none: 'Nog niet begonnen',
  },
  tmdbStatus: {
    ended: 'Afgelopen',
    canceled: 'Gestopt door de zender',
    running: 'Loopt nog',
  },
  search: {
    title: 'Serie toevoegen',
    placeholder: 'Zoek een serie…',
    label: 'Zoek een serie',
    hint: 'Typ de naam van een serie.',
    empty: (q: string) => `Geen series gevonden voor "${q}".`,
    onList: (who: string) => `Op de lijst · ${who}`,
  },
  detail: {
    notFound: 'Deze serie kon niet geladen worden.',
    addTitle: 'Op de lijst zetten',
    addFor: (who: string) => `+ ${who}`,
    who: 'Voor wie',
    status: 'Status',
    remove: 'Van de lijst halen',
    removeConfirm: 'Weet je het zeker? Tik nog een keer om te verwijderen.',
    added: 'Op de lijst gezet!',
    saved: 'Opgeslagen',
    noOverview: 'Geen beschrijving beschikbaar.',
  },
  pwa: {
    updateAvailable: 'Nieuwe versie beschikbaar',
    reload: 'Vernieuwen',
    offlineTitle: 'Geen verbinding',
    offlineBody: 'Probeer het later opnieuw.',
    installTitle: 'App',
    installHint: 'Zet Serie Watcher op je startscherm, dan opent het als een gewone app.',
    install: 'Installeer als app',
  },
  settings: {
    title: 'Instellingen',
    signedInAs: (email: string) => `Ingelogd als ${email}`,
    signOut: 'Uitloggen',
  },
  footer: {
    tmdb: 'Deze app gebruikt TMDB en de TMDB API’s, maar wordt niet onderschreven, gecertificeerd of anderszins goedgekeurd door TMDB.',
  },
}

export type Strings = typeof nl
export const t: Strings = nl
