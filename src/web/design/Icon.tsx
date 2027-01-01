const PATHS = {
  no: <path d="M6 6l12 12M18 6L6 18" />,
  yes: (
    <path
      fill="currentColor"
      d="M12 20s-8-4.6-8-10.6A4.4 4.4 0 0 1 12 6.6a4.4 4.4 0 0 1 8 2.8C20 15.4 12 20 12 20z"
    />
  ),
  star: (
    <path
      fill="currentColor"
      d="M12 3l2.7 5.7 6.1.8-4.5 4.3 1.2 6.2L12 17l-5.5 3 1.2-6.2-4.5-4.3 6.1-.8z"
    />
  ),
  undo: <path d="M9 7l-5 5 5 5M4 12h10a6 6 0 0 1 6 6" />,
  check: <path d="M5 13l4 4L19 7" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
}

/** Decoration only: the control it sits in carries the name. */
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: 'none' }}
    >
      {PATHS[name]}
    </svg>
  )
}
