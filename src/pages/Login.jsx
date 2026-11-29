import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, safeNext } from '../lib/useAuth.js';
import AuthForm from '../components/AuthForm.jsx';
import './Login.css';

/** /login: log in or sign up (?mode=signup), then go back to ?next= (the pit wall by default). */
export default function Login() {
  const { user, logOut } = useAuth();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const mode = params.get('mode') === 'signup' ? 'signup' : 'login';
  const next = safeNext(params.get('next'));

  const setMode = (m) => {
    const p = new URLSearchParams(params);
    if (m === 'signup') p.set('mode', 'signup'); else p.delete('mode');
    setParams(p, { replace: true });
  };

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
            <h1 className="login__title">{mode === 'signup' ? 'Sign up' : 'Log in'}</h1>
            <p className="muted login__lede">
              {mode === 'signup'
                ? 'Create an account to keep the drivers and teams you follow on your own pit wall.'
                : 'Log in to see your pit wall and the drivers and teams you follow.'}
            </p>
            <AuthForm key={mode} autoFocus mode={mode} onMode={setMode} onDone={() => navigate(next, { replace: true })} />
          </>
        )}
      </div>
    </section>
  );
}
