import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, safeNext } from '../lib/useAuth.js';
import AuthForm from '../components/AuthForm.jsx';
import './Login.css';

/** /login: sign in with Google, then go back to ?next= (the pit wall by default). */
export default function Login() {
  const { user, logOut } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));

  return (
    <section className="page login">
      <div className="panel login__panel">
        {user ? (
          <>
            <h1 className="login__title">You're logged in</h1>
            <p className="muted">Logged in as <b className="login__user">{user}</b>.</p>
            <div className="login__actions">
              <Link className="btn btn--primary" to={next}>{next === '/pit-wall' ? 'Go to My Pit Wall' : 'Continue'}</Link>
              <button type="button" className="btn" onClick={logOut}>Log out</button>
            </div>
          </>
        ) : (
          <>
            <h1 className="login__title">Log in</h1>
            <p className="muted login__lede">
              Logging in is optional: you can follow drivers and teams without an account. Sign in with
              Google to keep your pit wall the same on every device.
            </p>
            <AuthForm
              next={next}
              onDone={() => navigate(next, { replace: true })}
              error={params.get('error') === 'google' ? { message: "Google couldn't confirm that sign-in. Please try again." } : null}
            />
          </>
        )}
      </div>
    </section>
  );
}
