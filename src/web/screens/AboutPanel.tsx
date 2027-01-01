import { Button } from '../design/Button.tsx'
import { Panel } from '../design/Panel.tsx'

export function AboutPanel({ onClose }: { onClose: () => void }) {
  return (
    <Panel heading="About" onClose={onClose}>
      <p>Movie Picker helps two people choose a movie.</p>
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      <Button onClick={onClose}>Close</Button>
    </Panel>
  )
}
