export function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      className="route-loading-fallback"
      style={{
        minHeight: '42vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.85rem',
        padding: '2rem',
        color: '#b4b8c5',
      }}
    >
      <div className="ui-skeleton-spinner" aria-hidden="true" />
      <span style={{ fontSize: '0.92rem', fontWeight: 500 }}>
        Loading view...
      </span>
    </div>
  )
}
