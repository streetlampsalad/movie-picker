// Naming movies while picking: a search, and the ones added with how each is to be used.
import { useState } from 'react'
import { WANT_LIMIT, type AddedMovie, type Found, type Tag } from '../../shared/view.ts'
import { send, useConfig, useSearch, type Search } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { Choice } from '../design/Choice.tsx'
import { MovieList, MovieRow } from '../design/MovieRow.tsx'
import { tmdbPoster } from '../design/poster.ts'
import { TextField } from '../design/TextField.tsx'
import styles from './screens.module.css'

const LABELS = { want: 'Want to watch', like: 'Something like this' } as const
const OPTIONS = [LABELS.want, LABELS.like] as const

function words({ query, results, problem }: Search): string {
  if (!query) return ''
  if (problem === 'busy') return 'Search is busy. It will try again shortly.'
  if (problem) return 'Search is unavailable right now. It will try again shortly.'
  if (!results) return 'Searching…'
  return results.length ? '' : `No movies found for “${query}”.`
}

export function MovieSearch({ added }: { added: AddedMovie[] }) {
  const imageBase = useConfig()?.imageBase ?? ''
  const [text, setText] = useState('')
  const [full, setFull] = useState(false)
  const search = useSearch(text)
  const posterOf = (movie: Found) => tmdbPoster(imageBase, movie.posterPath, 'thumb')

  const set = ({ movieId, title, year, posterPath, genreIds }: Found, tag: Tag | null) => {
    const wanted = added.filter((m) => m.tag === 'want' && m.movieId !== movieId).length
    if (tag === 'want' && wanted >= WANT_LIMIT) {
      setFull(true)
      return
    }
    setFull(false)
    // A movie just added: put the search away, so that it is on screen with its tag.
    if (!added.some((m) => m.movieId === movieId)) setText('')
    send({
      type: 'setMovie',
      movieId,
      title,
      genreIds,
      ...(year !== undefined && { year }),
      ...(posterPath !== undefined && { posterPath }),
      tag,
    })
  }

  return (
    <section className={styles.section}>
      <h2>Or name some movies</h2>
      <TextField
        label="Search for a movie"
        type="search"
        value={text}
        maxLength={100}
        onChange={(value) => {
          setText(value)
          setFull(false)
        }}
      />
      {full && (
        <p role="status">
          You can have {WANT_LIMIT} to watch at most. Tag this one “{LABELS.like}”.
        </p>
      )}
      <p role="status">{words(search)}</p>
      {search.results && search.results.length > 0 && (
        <MovieList label="Search results">
          {search.results.map((movie) => (
            <MovieRow
              key={movie.movieId}
              title={movie.title}
              year={movie.year}
              poster={posterOf(movie)}
            >
              {added.some((m) => m.movieId === movie.movieId) ? (
                <p>Added</p>
              ) : (
                (['want', 'like'] as const).map((tag) => (
                  <Button
                    key={tag}
                    onClick={() => {
                      set(movie, tag)
                    }}
                  >
                    {LABELS[tag]}
                  </Button>
                ))
              )}
            </MovieRow>
          ))}
        </MovieList>
      )}
      {added.length > 0 && (
        <MovieList label="Added movies">
          {added.map((movie) => (
            <MovieRow
              key={movie.movieId}
              title={movie.title}
              year={movie.year}
              poster={posterOf(movie)}
            >
              <Choice
                label={`How to use ${movie.title}`}
                hideLabel
                options={OPTIONS}
                value={LABELS[movie.tag]}
                onChange={(label) => {
                  set(movie, label === LABELS.want ? 'want' : 'like')
                }}
              />
              <Button
                onClick={() => {
                  set(movie, null)
                }}
              >
                Remove
              </Button>
            </MovieRow>
          ))}
        </MovieList>
      )}
    </section>
  )
}
