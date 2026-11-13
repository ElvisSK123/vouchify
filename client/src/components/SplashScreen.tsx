/**
 * Full-screen loading screen: the Vouchify wordmark centred on white.
 * Uses the classes defined in index.html, so it looks identical to the screen shown before the app loads.
 */
export default function SplashScreen() {
  return (
    <div className="vf-splash" role="status" aria-label="Loading Vouchify">
      <p className="vf-wordmark">
        <b>vouch</b>
        <span>ify</span>
      </p>
    </div>
  )
}
