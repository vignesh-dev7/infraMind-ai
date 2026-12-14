/** Same screen as in index.html, kept up while the first page's code loads. */
export function LaunchScreen() {
  return (
    <div className="boot" role="status" aria-label="Loading InfraMind">
      <svg className="boot-mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect className="boot-tile" width="32" height="32" rx="7" />
        <path className="boot-spoke" d="M16 17.5V7.9M16 17.5l7.6 4.9M16 17.5l-7.6 4.9" />
        <circle className="boot-node" cx="16" cy="5" r="2.2" />
        <circle className="boot-node" cx="26" cy="24" r="2.2" />
        <circle className="boot-node" cx="6" cy="24" r="2.2" />
        <circle className="boot-core" cx="16" cy="17.5" r="3.8" />
        <circle className="boot-packet" cx="16" cy="5" r="1.7" />
        <circle className="boot-packet" cx="26" cy="24" r="1.7" />
        <circle className="boot-packet" cx="6" cy="24" r="1.7" />
      </svg>
      <div>InfraMind</div>
      <div className="boot-bar" />
    </div>
  );
}
