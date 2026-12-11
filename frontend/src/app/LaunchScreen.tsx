/** Same screen as in index.html, kept up while the first page's code loads. */
export function LaunchScreen() {
  return (
    <div className="boot" role="status" aria-label="Loading InfraMind">
      <svg className="boot-mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect className="boot-tile" width="32" height="32" rx="7" />
        <path className="boot-line" d="M16 6.5 24.2 11.25v9.5L16 25.5 7.8 20.75v-9.5Z" />
        <circle className="boot-dot" cx="16" cy="16" r="3" />
      </svg>
      <div>InfraMind</div>
      <div className="boot-bar" />
    </div>
  );
}
