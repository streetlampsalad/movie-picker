// TMDB's own "primary short" logo, unchanged, from https://www.themoviedb.org/about/logos-attribution.
// Their terms ask for it wherever their data is used, smaller than our own name.
import logo from './tmdb-logo.svg'
import styles from './TmdbLogo.module.css'

export function TmdbLogo() {
  return <img src={logo} alt="The Movie Database (TMDB)" className={styles.logo} />
}
