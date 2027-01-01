import { Button } from '../design/Button.tsx'
import { Panel } from '../design/Panel.tsx'
import { TmdbLogo } from '../design/TmdbLogo.tsx'

export function AboutPanel({ onClose }: { onClose: () => void }) {
  return (
    <Panel heading="About Movie Picker" onClose={onClose}>
      <p>Helps two people choose a movie.</p>
      <TmdbLogo />
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      <Button onClick={onClose}>Close</Button>
    </Panel>
  )
}
