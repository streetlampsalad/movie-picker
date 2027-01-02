import { useId } from 'react'
import type { Service, WatchOptions } from '../../shared/card.ts'
import styles from './WhereToWatch.module.css'

/**
 * The services a movie is on in Australia, credited to JustWatch as TMDB's terms ask. "Not on any
 * service" is only said when that is what came back.
 */
export function WhereToWatch({
  options,
  unavailable = false,
  logoFor,
}: {
  /** Leave out while they are being fetched. */
  options?: WatchOptions
  unavailable?: boolean
  logoFor: (path: string) => string
}) {
  const heading = useId()
  // The key goes into an id, which aria-labelledby cannot read if it has a space in it.
  const groups: [string, string, Service[]][] = [
    ['stream', 'Stream', options?.stream ?? []],
    ['rent', 'Rent or buy', options?.rentOrBuy ?? []],
  ]

  const message = () => {
    if (options) {
      return groups.some(([, , services]) => services.length)
        ? undefined
        : 'Not on any service in Australia right now.'
    }
    return unavailable ? 'Where to watch is unavailable right now.' : 'Checking…'
  }

  return (
    <section className={styles.watch} aria-labelledby={heading}>
      <h3 id={heading}>Where to watch in Australia</h3>
      {/* Always there, so that what appears in it is read out. */}
      <p role="status" className={message() ? undefined : 'visually-hidden'}>
        {message()}
      </p>
      {groups.map(
        ([key, name, services]) =>
          services.length > 0 && (
            <div key={key} className={styles.group}>
              <h4 id={`${heading}-${key}`}>{name}</h4>
              <ul aria-labelledby={`${heading}-${key}`}>
                {services.map((service) => (
                  <li key={service.name}>
                    {service.logoPath && <img src={logoFor(service.logoPath)} alt="" />}
                    {service.name}
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}
      {options?.link && (
        <a className={styles.all} href={options.link} target="_blank" rel="noreferrer">
          See all options
        </a>
      )}
      {options && <p className={styles.credit}>Data from JustWatch</p>}
    </section>
  )
}
