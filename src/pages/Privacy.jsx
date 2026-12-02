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
          Logging in is optional and only needed for My Pit Wall. When you sign in, Google confirms who you are
          and Pit Box keeps just two things: your <b>first name</b> (shown in the top bar) and your
          <b> Google account ID</b> (a number that keeps your follows separate from anyone else's on the same browser).
        </p>
        <p>
          Pit Box never sees your password and does not keep your email address, profile picture or any other
          Google data. It does not post anything or read anything else from your Google account.
        </p>

        <h2>Where it's stored</h2>
        <p>
          Your name, account ID and the drivers and teams you follow are saved only in your own browser
          (local storage). They are not sent to or kept on a Pit Box server, and nothing is sold or shared.
          The sign-in check passes your Google token to Google once to confirm it, and nothing from it is stored.
        </p>

        <h2>Removing it</h2>
        <p>
          Log out to remove your name and account ID from this browser. Clearing this site's data in your browser
          removes your follows too. You can also remove Pit Box's access at any time from your Google account's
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
