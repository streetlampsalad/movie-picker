// Each component of the design system, in the states worth seeing. The browser tests screenshot and
// scan every one, so a new story needs its id adding to test/browser/design.spec.ts.
import { useState, type ReactNode } from 'react'
import type { Answer } from '../../shared/card.ts'
import type { Years } from '../../shared/view.ts'
import { Button } from '../design/Button.tsx'
import { Choice } from '../design/Choice.tsx'
import { DecisionButtons } from '../design/DecisionButtons.tsx'
import { DetailsSheet } from '../design/DetailsSheet.tsx'
import { ChipGroup, GenreChip } from '../design/GenreChip.tsx'
import { MatchList, type Match } from '../design/MatchList.tsx'
import { MovieCard } from '../design/MovieCard.tsx'
import { MovieList, MovieRow } from '../design/MovieRow.tsx'
import { Notice, Notices } from '../design/Notice.tsx'
import { Page } from '../design/Page.tsx'
import { Panel, PanelRow } from '../design/Panel.tsx'
import { Popcorn } from '../design/Popcorn.tsx'
import { Progress } from '../design/Progress.tsx'
import { QrCode } from '../design/QrCode.tsx'
import { Screen, themeStyle } from '../design/Screen.tsx'
import { SuperYesDialog } from '../design/SuperYesDialog.tsx'
import { SwipeDeck } from '../design/SwipeDeck.tsx'
import { TextField } from '../design/TextField.tsx'
import { MenuButton, TopBar } from '../design/TopBar.tsx'
import { usePosterHue } from '../design/usePosterHue.ts'
import { WhereToWatch } from '../design/WhereToWatch.tsx'
import { YearRange } from '../design/YearRange.tsx'
import { MISSING_FACTS, NO_POSTER, SAMPLES, type Sample } from './samples.ts'
import styles from './gallery.module.css'

const PARTNER = 'Sam'

function at(index: number): Sample {
  const found = SAMPLES[index % SAMPLES.length]
  if (!found) throw new Error('The gallery has no sample movies')
  return found
}

function Swatch({ sample }: { sample: Sample }) {
  const colour = usePosterHue(sample.poster.src)
  return (
    <li
      className={styles.swatch}
      style={themeStyle(colour)}
      data-colour={colour.pending ? 'pending' : 'ready'}
    >
      <img src={sample.poster.src} alt="" />
      <span>{sample.card.title}</span>
    </li>
  )
}

function ColoursAndType() {
  return (
    <Screen>
      <div className={styles.page} tabIndex={0}>
        <h1>Heading</h1>
        <h2 className={styles.title}>Movie title</h2>
        <p className={styles.detail}>2018 · 1h 52m · M · Drama</p>
        <p>Body text is Plus Jakarta Sans. Titles and headings are Oswald, in capitals.</p>
        <p className={styles.muted}>Quieter text, for captions.</p>
        <h2 className={styles.title}>Each poster colours its screen</h2>
        <ul className={styles.swatches}>
          {SAMPLES.map((sample) => (
            <Swatch key={sample.card.movieId} sample={sample} />
          ))}
        </ul>
      </div>
    </Screen>
  )
}

function Controls() {
  const [picked, setPicked] = useState(['Comedy', 'Heist'])
  return (
    <Screen>
      <div className={styles.page} tabIndex={0}>
        <h1>Controls</h1>
        <ChipGroup label="Genres and themes">
          {['Comedy', 'Drama', 'Science Fiction', 'Thriller', 'Heist', 'Time travel'].map(
            (name) => (
              <GenreChip
                key={name}
                name={name}
                selected={picked.includes(name)}
                onToggle={() => {
                  setPicked((all) =>
                    all.includes(name) ? all.filter((n) => n !== name) : [...all, name],
                  )
                }}
              />
            ),
          )}
        </ChipGroup>
        <div className={styles.row}>
          <Button variant="primary">Done</Button>
          <Button>Change picks</Button>
          <Button disabled>Start</Button>
        </div>
        <Progress answered={3} total={10} onUndo={() => undefined} />
        <DecisionButtons onAnswer={() => undefined} onSuper={() => undefined} />
        <DecisionButtons
          superUsedOn="Night Harbour"
          onAnswer={() => undefined}
          onSuper={() => undefined}
        />
      </div>
    </Screen>
  )
}

function OneCard({ sample }: { sample: Sample }) {
  return (
    <Screen poster={sample.poster}>
      <h1 className="visually-hidden">Movie card</h1>
      <div className={styles.card}>
        <MovieCard card={sample.card} poster={sample.poster} onMore={() => undefined} />
      </div>
    </Screen>
  )
}

function PageAndFields() {
  const [name, setName] = useState('Alex')
  const [size, setSize] = useState<10 | 20>(10)
  return (
    <Screen>
      <Page
        heading="A page"
        top={
          <TopBar>
            <MenuButton onClick={() => undefined} />
          </TopBar>
        }
        footer={<Button variant="primary">Start</Button>}
      >
        <TextField label="Your name" value={name} onChange={setName} />
        <QrCode text="http://192.168.1.20:3000" label="QR code for the app’s address" />
        <Choice
          label="Movies in a batch"
          options={[10, 20] as const}
          value={size}
          onChange={setSize}
        />
      </Page>
    </Screen>
  )
}

function YearLists() {
  const [years, setYears] = useState<Years>({ from: 2000, to: null })
  return (
    <Screen>
      <Page heading="Year range">
        <YearRange
          label="Release years"
          value={years}
          latest={2027}
          onChange={(end, year) => {
            setYears((all) => ({ ...all, [end]: year }))
          }}
        />
      </Page>
    </Screen>
  )
}

function Rows() {
  const [text, setText] = useState('the twin')
  const [tag, setTag] = useState<'Want to watch' | 'Something like this'>('Want to watch')
  return (
    <Screen>
      <Page heading="Movie rows">
        <TextField label="Search for a movie" type="search" value={text} onChange={setText} />
        <MovieList label="Search results">
          <MovieRow title={at(0).card.title} year={at(0).card.year} poster={at(0).poster}>
            <Button>Want to watch</Button>
            <Button>Something like this</Button>
          </MovieRow>
          <MovieRow title={NO_POSTER.card.title} year={NO_POSTER.card.year} poster={{}}>
            <Choice
              label="How to use it"
              hideLabel
              options={['Want to watch', 'Something like this'] as const}
              value={tag}
              onChange={setTag}
            />
            <Button>Remove</Button>
          </MovieRow>
        </MovieList>
      </Page>
    </Screen>
  )
}

function Messages() {
  const [open, setOpen] = useState(true)
  return (
    <Screen>
      <h1 className="visually-hidden">Messages</h1>
      <Notices>
        <Notice message="Reconnecting…" />
        <Notice message="That change didn’t go through." onDismiss={() => undefined} />
      </Notices>
      {open && (
        <Panel
          heading="Start over?"
          onClose={() => {
            setOpen(false)
          }}
        >
          <p>This ends the session on both phones.</p>
          <PanelRow>
            <Button>Cancel</Button>
            <Button variant="primary">Start over</Button>
          </PanelRow>
        </Panel>
      )}
    </Screen>
  )
}

interface Start {
  answers?: Answer[]
  confirming?: boolean
  details?: boolean
}

/** The whole swipe screen, working, with nothing behind it but this page's own memory. */
function SwipeScreen({ answers: first = [], confirming: ask = false, details = false }: Start) {
  const [answers, setAnswers] = useState<Answer[]>(first)
  const [exit, setExit] = useState<Answer | null>(null)
  const [confirming, setConfirming] = useState(ask)
  const [open, setOpen] = useState(details)

  const total = SAMPLES.length
  const current = SAMPLES[answers.length]
  const next = SAMPLES[answers.length + 1]
  const shown = current ?? at(total - 1)
  const superUsedOn = SAMPLES[answers.indexOf('super')]?.card.title

  const answer = (given: Answer) => {
    setOpen(false)
    setConfirming(false)
    setExit(given)
    setAnswers((all) => [...all, given])
  }
  const buttons = (
    <DecisionButtons
      superUsedOn={superUsedOn}
      onAnswer={answer}
      onSuper={() => {
        setOpen(false)
        setConfirming(true)
      }}
    />
  )

  return (
    <Screen poster={shown.poster}>
      <h1 className="visually-hidden">Choose movies</h1>
      <Progress
        answered={answers.length}
        total={total}
        onUndo={() => {
          setExit(null)
          setAnswers((all) => all.slice(0, -1))
        }}
      />
      <SwipeDeck
        current={current}
        next={next}
        exit={exit}
        onAnswer={answer}
        onMore={() => {
          setOpen(true)
        }}
      >
        <div className={styles.done}>
          <h2>That’s all {total}.</h2>
          <Button
            variant="primary"
            onClick={() => {
              setExit(null)
              setAnswers([])
            }}
          >
            Start again
          </Button>
        </div>
      </SwipeDeck>
      {current && buttons}
      <p className="visually-hidden" data-testid="answers">
        {answers.join(' ')}
      </p>
      {confirming && current && (
        <SuperYesDialog
          title={current.card.title}
          partner={PARTNER}
          onCancel={() => {
            setConfirming(false)
          }}
          onConfirm={() => {
            answer('super')
          }}
        />
      )}
      {open && current && (
        <DetailsSheet
          card={current.card}
          details={current.details}
          onClose={() => {
            setOpen(false)
          }}
        >
          {buttons}
        </DetailsSheet>
      )}
    </Screen>
  )
}

function List() {
  const [open, setOpen] = useState<number>()
  const matches: Match[] = [
    { card: at(0).card, superBy: ['me'] },
    { card: at(1).card, superBy: [] },
    { card: at(2).card, superBy: [], isNew: true },
    { card: at(3).card, superBy: ['partner'] },
    { card: at(4).card, superBy: ['me', 'partner'] },
  ]
  const chosen = SAMPLES.find((s) => s.card.movieId === open)
  return (
    <Screen poster={at(0).poster}>
      <MatchList
        matches={matches}
        partner={PARTNER}
        posterFor={(card) => SAMPLES.find((s) => s.card.movieId === card.movieId)?.poster ?? {}}
        onOpen={setOpen}
      >
        <Button variant="primary">Find more</Button>
        <Button>Done</Button>
      </MatchList>
      {chosen && (
        <DetailsSheet
          card={chosen.card}
          details={chosen.details}
          onClose={() => {
            setOpen(undefined)
          }}
        />
      )}
    </Screen>
  )
}

function Watching() {
  // The drawn posters stand in for the services' logos.
  const logo = (index: number) => at(index).poster.src
  const service = (name: string, index: number) => ({ name, logoPath: logo(index) })
  return (
    <Screen poster={at(0).poster}>
      <h1 className="visually-hidden">Where to watch</h1>
      <DetailsSheet
        card={at(0).card}
        details={at(0).details}
        onClose={() => undefined}
        extra={
          <WhereToWatch
            options={{
              stream: [service('Fakeflix', 1), service('Free Telly', 2)],
              rentOrBuy: [service('Corner Video', 3), { name: 'A Service With No Logo' }],
              link: 'https://www.themoviedb.org/',
            }}
            logoFor={(path) => path}
          />
        }
      />
    </Screen>
  )
}

export const STORIES: { id: string; name: string; render: () => ReactNode }[] = [
  { id: 'colours-and-type', name: 'Colours and type', render: () => <ColoursAndType /> },
  { id: 'controls', name: 'Chips and buttons', render: () => <Controls /> },
  { id: 'movie-card', name: 'Movie card', render: () => <OneCard sample={at(0)} /> },
  {
    id: 'movie-card-missing-facts',
    name: 'Card with long text and missing facts',
    render: () => <OneCard sample={MISSING_FACTS} />,
  },
  {
    id: 'movie-card-no-poster',
    name: 'Card with no poster',
    render: () => <OneCard sample={NO_POSTER} />,
  },
  {
    id: 'movie-card-yellow-poster',
    name: 'Card with a yellow poster',
    render: () => <OneCard sample={at(1)} />,
  },
  { id: 'swipe-screen', name: 'Swipe deck (try it)', render: () => <SwipeScreen /> },
  {
    id: 'super-yes-used',
    name: 'Super Yes, used up',
    render: () => <SwipeScreen answers={['super']} />,
  },
  {
    id: 'super-yes-dialog',
    name: 'Super Yes, confirming',
    render: () => <SwipeScreen confirming />,
  },
  { id: 'details-sheet', name: 'Movie details', render: () => <SwipeScreen details /> },
  { id: 'match-list', name: 'Match list', render: () => <List /> },
  { id: 'page-and-fields', name: 'Page and fields', render: () => <PageAndFields /> },
  { id: 'messages', name: 'Notices and panel', render: () => <Messages /> },
  { id: 'movie-rows', name: 'Search and movie rows', render: () => <Rows /> },
  { id: 'year-range', name: 'Year range', render: () => <YearLists /> },
  { id: 'where-to-watch', name: 'Where to watch a movie', render: () => <Watching /> },
  {
    id: 'loading',
    name: 'Loading',
    render: () => (
      <Screen>
        <Page heading="Getting movies" art={<Popcorn />}>
          <p>This usually takes a few seconds.</p>
        </Page>
      </Screen>
    ),
  },
]
