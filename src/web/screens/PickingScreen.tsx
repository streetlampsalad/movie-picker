import { GENRES, THEMES } from '../../shared/catalogue.ts'
import type { Picks, SessionView } from '../../shared/view.ts'
import { send } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { ChipGroup, GenreChip } from '../design/GenreChip.tsx'
import { Page } from '../design/Page.tsx'
import { Screen } from '../design/Screen.tsx'
import { YearRange } from '../design/YearRange.tsx'
import { MovieSearch } from './MovieSearch.tsx'
import { SessionBar } from './SessionBar.tsx'
import styles from './screens.module.css'
import { noMoreWords } from './years.ts'

const GROUPS = [
  { kind: 'genres', label: 'Genres', options: GENRES },
  { kind: 'themes', label: 'Themes', options: THEMES },
] as const

export function PickingScreen({ session }: { session: SessionView }) {
  const { picks } = session.me
  const count = picks.genres.length + picks.themes.length + session.me.added.length
  const toggle = (kind: keyof Picks, id: number) => {
    const ids = picks[kind]
    const next = ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]
    send({ type: 'setPicks', genres: picks.genres, themes: picks.themes, [kind]: next })
  }
  return (
    <Screen>
      <Page
        heading="What are you in the mood for?"
        top={<SessionBar sessionId={session.id} />}
        footer={
          <>
            <p className={styles.count} aria-live="polite">
              {count} picked
            </p>
            <Button
              variant="primary"
              disabled={count === 0}
              onClick={() => {
                send({ type: 'donePicking' })
              }}
            >
              Done
            </Button>
          </>
        }
      >
        {session.noMoreMovies && (
          <p role="status">{noMoreWords(session.years)} Change them and try again.</p>
        )}
        <section className={styles.section}>
          <h2>Years, for you both</h2>
          <YearRange
            label="Release years"
            value={session.years}
            latest={new Date().getFullYear()}
            onChange={(end, year) => {
              send({ type: 'setYear', end, year })
            }}
          />
        </section>
        <MovieSearch added={session.me.added} />
        {GROUPS.map(({ kind, label, options }) => (
          <section key={kind} className={styles.section}>
            <h2>{label}</h2>
            <ChipGroup label={label}>
              {options.map(({ id, name }) => (
                <GenreChip
                  key={id}
                  name={name}
                  selected={picks[kind].includes(id)}
                  onToggle={() => {
                    toggle(kind, id)
                  }}
                />
              ))}
            </ChipGroup>
          </section>
        ))}
      </Page>
    </Screen>
  )
}
