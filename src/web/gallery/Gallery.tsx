import { useSyncExternalStore } from 'react'
import { Screen } from '../design/Screen.tsx'
import styles from './gallery.module.css'
import { STORIES } from './stories.tsx'

function onHashChange(changed: () => void) {
  window.addEventListener('hashchange', changed)
  return () => {
    window.removeEventListener('hashchange', changed)
  }
}

/** One story to a screen, chosen by the address, so that the phone's back button returns here. */
export function Gallery() {
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash.slice(1))
  const story = STORIES.find((s) => s.id === hash)
  if (story) {
    return (
      <div key={story.id} data-story={story.id}>
        {story.render()}
      </div>
    )
  }
  return (
    <Screen>
      <div className={styles.page} tabIndex={0}>
        <h1>Components</h1>
        <p>Tap one to see it. Use back to return.</p>
        <nav aria-label="Components">
          <ul className={styles.links}>
            {STORIES.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.name}</a>
              </li>
            ))}
          </ul>
        </nav>
        {window.galleryNote && <p className={styles.muted}>{window.galleryNote}</p>}
      </div>
    </Screen>
  )
}
