const PATHS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M6 12.5l4 4 8-9',
  audit: 'M4 5h5v5H4zM4 16.5l2 2 3.5-4M13 7.5h7M13 16.5h7',
  schedule: 'M4 6.5h16V20H4zM4 11h16M8.5 3.5v5M15.5 3.5v5',
  history: 'M12 7v5l3.5 2M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 1 1 0-17z',
  pin: 'M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21zM12 7.2a2.3 2.3 0 1 1 0 4.6a2.3 2.3 0 1 1 0-4.6z',
}

/** Line icon, decorative: the control around it carries the name. */
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
