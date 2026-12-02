import { Link } from 'react-router-dom';
import './Privacy.css';

/** /privacy: what Pit Box keeps when you sign in with Google (linked from Google's sign-in screen). */
export default function Privacy() {
  return (
    <section className="page privacy">
      <div className="panel privacy__panel">
        <h1>Privacy</h1>
        <p className="muted">Pit Box is an unofficial F1 fan site. This page explains what happens to your information.</p>

        <h2>Signing in with Google</h2>
        <p>
          Logging in is optional. Without it, the drivers and teams you follow are saved in your browser only; signing in keeps them the same on every device. When you sign in, Google confirms who you are
          and Pit Box keeps just two things about you: your <b>first name</b> (shown in the top bar) and your
          <b> Google account ID</b> (a number that ties your follows to your account).
        </p>
        <p>
          Pit Box never sees your password and does not keep your email address, profile picture or any other
          Google data. It does not post anything or read anything else from your Google account.
        </p>

        <h2>Where it's stored</h2>
        <p>
          Your name, account ID and follows are saved in your browser (local storage). So that your pit wall
          is the same on every device, Pit Box also keeps your <b>account ID and the drivers and teams you
          follow</b> in its database (Upstash, through Vercel), along with a random sign-in code for each device
          you're signed in on. Your name and email are not stored there. Nothing is sold or shared.
        </p>
        <p>
          The sign-in check passes your Google token to Google once to confirm it; the token itself isn't kept.
        </p>

        <h2>Removing it</h2>
        <p>
          Log out to remove your name and account ID from this browser and end that device's sign-in. Unfollow
          everyone (Clear all on My Pit Wall) to empty the list saved to your account. You can also remove Pit Box's access at any time from your Google account's
          security settings, under third-party apps.
        </p>

        <h2>Other data</h2>
        <p>
          Race data comes from Jolpica and OpenF1, and news links go to the outlets that published them. Pit Box
          has no ads and no tracking.
        </p>

        <p className="muted privacy__back"><Link to="/">Back to Pit Box</Link></p>
      </div>
    </section>
  );
}
