import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Droplets,
  Eye,
  EyeOff,
  Globe2,
  Info,
  Layers,
  Loader2,
} from 'lucide-react';
import TerraQuantLogo from '../assets/TerraQuantLogo.jsx';
import { Button } from '../components/ui/index.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import {
  exchangeOAuthCode,
  formatApiError,
  loginWithEmail,
  registerWithEmail,
} from '../services/api.js';
import {
  clearPendingOAuthState,
  getActiveRedirectUri,
  peekPendingOAuthState,
} from '../services/auth.js';

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function MicrosoftLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 23 23" aria-hidden="true" className="shrink-0">
      <rect x="1" y="1" width="10" height="10" fill="#F25022" />
      <rect x="12" y="1" width="10" height="10" fill="#7FBA00" />
      <rect x="1" y="12" width="10" height="10" fill="#00A4EF" />
      <rect x="12" y="12" width="10" height="10" fill="#FFB900" />
    </svg>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, authLoading, startOAuthSignIn, setAuthenticatedUser } = useAuth();
  const targetRoute = location.state?.from || '/dashboard';
  const handledCodeRef = useRef(null);

  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ name: false, email: false, password: false });
  const [submitted, setSubmitted] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [emailSubmitting, setEmailSubmitting] = useState(false);
  const [oauthProcessing, setOauthProcessing] = useState(false);

  // Listen for result posted back from the Google Account Selection popup
  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== 'TERRAQUANT_OAUTH_RESULT') return;
      if (event.data.ok && event.data.user) {
        clearPendingOAuthState();
        setAuthenticatedUser(event.data.user);
        navigate(targetRoute, { replace: true });
      } else {
        clearPendingOAuthState();
        setOauthProcessing(false);
        setAuthMessage(event.data.error || 'Google authentication failed.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [navigate, setAuthenticatedUser, targetRoute]);

  // Handle real OAuth 2.0 callback (?code=...&state=...) EXACTLY ONCE
  // (immune to React StrictMode double-mounts & async authConfig updates)
  useEffect(() => {
    const code = searchParams.get('code');
    const returnedState = searchParams.get('state');
    const oauthError = searchParams.get('error');
    const isPopup = Boolean(window.opener && window.opener !== window);

    const notifyFailure = (msg) => {
      clearPendingOAuthState();
      if (isPopup) {
        try {
          window.opener.postMessage(
            { type: 'TERRAQUANT_OAUTH_RESULT', ok: false, error: msg },
            window.location.origin,
          );
          window.close();
          return;
        } catch {
          // Fall through to inline error if opener closed
        }
      }
      setOauthProcessing(false);
      setAuthMessage(msg);
      setSearchParams({}, { replace: true });
    };

    if (oauthError) {
      if (handledCodeRef.current === `err:${oauthError}`) return;
      handledCodeRef.current = `err:${oauthError}`;
      notifyFailure(`OAuth provider returned an error: ${oauthError}.`);
      return;
    }

    if (!code) return;
    if (handledCodeRef.current === code) return;
    handledCodeRef.current = code;

    if (!returnedState) {
      notifyFailure('OAuth callback did not include a security state token. Please click Continue with Google again.');
      return;
    }

    // Verify against same-origin localStorage state when present (without prematurely deleting on StrictMode)
    const pending = peekPendingOAuthState();
    if (pending && pending.state !== returnedState) {
      notifyFailure('OAuth security state mismatch detected. Please click Continue with Google again.');
      return;
    }

    const provider = pending?.provider || 'google';
    const redirectUri = pending?.redirectUri || getActiveRedirectUri();

    setOauthProcessing(true);
    setAuthMessage('Verifying account with authentication provider...');
    // Backend verifies HMAC-signed state token (expiry, provider, redirect_uri) AND exchanges code
    exchangeOAuthCode(provider, code, redirectUri, returnedState)
      .then((res) => {
        clearPendingOAuthState();
        if (res?.authenticated && res?.user?.email) {
          if (isPopup) {
            try {
              window.opener.postMessage(
                { type: 'TERRAQUANT_OAUTH_RESULT', ok: true, user: res.user },
                window.location.origin,
              );
              window.close();
              return;
            } catch {
              // If opener is gone, continue inside current window
            }
          }
          setAuthenticatedUser(res.user);
          navigate(targetRoute, { replace: true });
        } else {
          notifyFailure('Authentication provider did not return a verified profile.');
        }
      })
      .catch((err) => {
        notifyFailure(formatApiError(err, 'OAuth token exchange failed on the backend.'));
      })
      .finally(() => {
        setOauthProcessing(false);
      });
  }, [searchParams, setSearchParams, setAuthenticatedUser, navigate, targetRoute]);

  // If user already holds a verified backend session cookie, send them to Dashboard
  if (!authLoading && isAuthenticated && !searchParams.get('code')) {
    return <Navigate to={targetRoute} replace />;
  }

  const emailTrimmed = email.trim();
  const emailError = !emailTrimmed
    ? 'Please enter your email address.'
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)
      ? 'Enter an email address in the format name@organization.org.'
      : '';

  const passwordError = !password
    ? 'Please enter your password.'
    : password.length < 8
      ? 'Password must be at least 8 characters.'
      : '';

  const nameError =
    authMode === 'register' && fullName.trim().length < 2
      ? 'Please enter your full name (at least 2 characters).'
      : '';
  const showNameError = authMode === 'register' && (touched.name || submitted) && Boolean(nameError);
  const showEmailError = (touched.email || submitted) && Boolean(emailError);
  const showPasswordError = (touched.password || submitted) && Boolean(passwordError);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setAuthMessage('');
    if (nameError || emailError || passwordError) return;

    setEmailSubmitting(true);
    try {
      const res =
        authMode === 'register'
          ? await registerWithEmail(fullName.trim(), emailTrimmed, password)
          : await loginWithEmail(emailTrimmed, password);
      if (res?.authenticated && res?.user?.email) {
        setAuthenticatedUser(res.user);
        navigate(targetRoute, { replace: true });
      } else {
        setAuthMessage('Authentication failed. Please check your credentials.');
      }
    } catch (err) {
      setAuthMessage(
        formatApiError(
          err,
          authMode === 'register'
            ? 'Unable to create account.'
            : 'Invalid email address or password.',
        ),
      );
    } finally {
      setEmailSubmitting(false);
    }
  };

  const handleOAuthClick = async (provider) => {
    setAuthMessage('');
    setOauthProcessing(true);
    const result = await startOAuthSignIn(provider);
    if (!result.ok) {
      setOauthProcessing(false);
      setAuthMessage(result.message);
    } else if (result.mode === 'popup') {
      setOauthProcessing(false);
      setAuthMessage(`Complete sign-in in the ${provider === 'microsoft' ? 'Microsoft' : 'Google'} account selection popup.`);
    }
  };

  return (
    <div className="tq-hero-topo flex min-h-[calc(100vh-8.5rem)] items-center justify-center px-4 py-10 sm:px-6 lg:py-14">
      <div className="tq-card grid w-full max-w-5xl overflow-hidden rounded-3xl lg:grid-cols-12">
        {/* Left Topographic Environmental Panel */}
        <div className="relative hidden flex-col justify-between border-r border-[#A8B8BE]/12 bg-[#15232C] p-10 lg:col-span-5 lg:flex">
          <svg
            aria-hidden="true"
            viewBox="0 0 420 620"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
            preserveAspectRatio="xMidYMid slice"
          >
            <g fill="none" stroke="#62BBD0" strokeWidth="1">
              <path d="M-30 120 C90 80, 180 180, 320 135 C380 115, 420 95, 450 110" />
              <path d="M-30 175 C100 130, 195 230, 335 185 C395 165, 425 148, 450 165" />
              <path d="M-30 240 C110 190, 210 290, 355 245 C405 230, 430 218, 450 232" />
              <path d="M-30 340 C95 295, 200 390, 340 345 C390 328, 425 320, 450 335" />
              <path d="M-30 420 C110 380, 215 470, 355 425 C400 412, 430 400, 450 415" />
              <path d="M-30 500 C115 460, 225 545, 365 505 C405 492, 435 485, 450 495" />
              <circle cx="290" cy="270" r="68" strokeOpacity="0.6" />
              <circle cx="290" cy="270" r="42" strokeOpacity="0.45" />
            </g>
          </svg>

          <div className="relative space-y-6">
            <TerraQuantLogo size={42} showText />
            <div className="space-y-3 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#62BBD0]">
                Predict Pollution. Prevent Destruction.
              </p>
              <h2 className="text-2xl font-bold leading-snug tracking-tight text-[#E5EEF0]">
                Global Environmental Pollution Intelligence
              </h2>
              <p className="text-sm leading-relaxed text-[#A8B8BE]">
                Access structured water and soil contamination workflows, heavy
                metal profiling, geographic visualization, and environmental
                reporting tools.
              </p>
            </div>
          </div>

          <div className="relative space-y-2.5 pt-8">
            <div className="flex items-center gap-3 rounded-xl border border-[#A8B8BE]/15 bg-[#1B2B34]/90 px-3.5 py-2.5 text-xs text-[#E5EEF0]">
              <Droplets className="h-4 w-4 shrink-0 text-[#62BBD0]" aria-hidden="true" />
              <span>Water quality &amp; heavy metal analytics</span>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-[#A8B8BE]/15 bg-[#1B2B34]/90 px-3.5 py-2.5 text-xs text-[#E5EEF0]">
              <Layers className="h-4 w-4 shrink-0 text-[#159F91]" aria-hidden="true" />
              <span>Soil contamination profiling &amp; reporting</span>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-[#A8B8BE]/15 bg-[#1B2B34]/90 px-3.5 py-2.5 text-xs text-[#E5EEF0]">
              <Globe2 className="h-4 w-4 shrink-0 text-[#62BBD0]" aria-hidden="true" />
              <span>Global geospatial marker exploration</span>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form Panel */}
        <div className="flex flex-col justify-center bg-[#1B2B34] p-7 sm:p-10 lg:col-span-7 lg:p-12">
          <div className="mx-auto w-full max-w-md space-y-6">
            <div className="space-y-2">
              <div className="lg:hidden">
                <TerraQuantLogo size={36} showText />
              </div>
              <h1 className="pt-1 text-2xl font-bold tracking-tight text-[#E5EEF0] sm:text-3xl">
                Sign in to your account
              </h1>
              <p className="text-sm text-[#A8B8BE]">
                Continue with your organization provider or enter your email credentials.
              </p>
            </div>

            {/* OAuth Provider Buttons */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => handleOAuthClick('google')}
                className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-[#A8B8BE]/25 bg-[#223740] px-4 py-2.5 text-sm font-medium text-[#E5EEF0] transition hover:border-[#62BBD0]/60 hover:bg-[#27404a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62BBD0]"
              >
                <GoogleLogo />
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={() => handleOAuthClick('microsoft')}
                className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-[#A8B8BE]/25 bg-[#223740] px-4 py-2.5 text-sm font-medium text-[#E5EEF0] transition hover:border-[#62BBD0]/60 hover:bg-[#27404a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62BBD0]"
              >
                <MicrosoftLogo />
                <span>Continue with Microsoft</span>
              </button>
            </div>

            {/* Divider */}
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-[#A8B8BE]/18" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-[#1B2B34] px-3 text-xs font-medium text-[#A8B8BE]">
                  or continue with email
                </span>
              </div>
            </div>

            {authMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-[#62BBD0]/35 bg-[#62BBD0]/10 p-3.5 text-xs leading-relaxed text-[#E5EEF0]"
              >
                {oauthProcessing ? (
                  <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#62BBD0]" aria-hidden="true" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#62BBD0]" aria-hidden="true" />
                )}
                <span>{authMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {authMode === 'register' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-name"
                    className="block text-xs font-semibold text-[#E5EEF0]"
                  >
                    Full name
                  </label>
                  <input
                    id="login-name"
                    name="name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setAuthMessage('');
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                    placeholder="Your name"
                    className={`tq-input w-full rounded-xl border bg-[#15232C] px-3.5 py-2.5 text-sm text-[#E5EEF0] placeholder:text-[#A8B8BE]/55 transition focus:border-[#62BBD0] focus:outline-none ${
                      showNameError ? 'user-invalid-fallback border-[#C45D5D]' : 'border-[#A8B8BE]/25'
                    }`}
                  />
                  {showNameError && (
                    <p className="flex items-center gap-1.5 text-xs text-[#E6A3A3]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {nameError}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#E5EEF0]"
                >
                  Email address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  spellCheck={false}
                  autoComplete="username"
                  enterKeyHint="next"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setAuthMessage('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  aria-invalid={showEmailError ? 'true' : 'false'}
                  aria-describedby={showEmailError ? 'login-email-error' : undefined}
                  placeholder="name@organization.org"
                  className={`tq-input w-full rounded-xl border bg-[#15232C] px-3.5 py-2.5 text-sm text-[#E5EEF0] placeholder:text-[#A8B8BE]/55 transition focus:border-[#62BBD0] focus:outline-none ${
                    showEmailError ? 'user-invalid-fallback border-[#C45D5D]' : 'border-[#A8B8BE]/25'
                  }`}
                />
                {showEmailError && (
                  <p
                    id="login-email-error"
                    className="flex items-center gap-1.5 text-xs text-[#E6A3A3]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {emailError}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#E5EEF0]"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="current-password"
                    enterKeyHint="done"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setAuthMessage('');
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                    aria-invalid={showPasswordError ? 'true' : 'false'}
                    aria-describedby={showPasswordError ? 'login-password-error' : undefined}
                    placeholder="Enter your password"
                    className={`tq-input w-full rounded-xl border bg-[#15232C] py-2.5 pl-3.5 pr-11 text-sm text-[#E5EEF0] placeholder:text-[#A8B8BE]/55 transition focus:border-[#62BBD0] focus:outline-none ${
                      showPasswordError ? 'user-invalid-fallback border-[#C45D5D]' : 'border-[#A8B8BE]/25'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-[#A8B8BE] transition hover:bg-[#223740] hover:text-[#E5EEF0]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {showPasswordError && (
                  <p
                    id="login-password-error"
                    className="flex items-center gap-1.5 text-xs text-[#E6A3A3]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {passwordError}
                  </p>
                )}
              </div>

              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={emailSubmitting}>
                {emailSubmitting
                  ? authMode === 'register'
                    ? 'Creating Account...'
                    : 'Signing In...'
                  : authMode === 'register'
                    ? 'Create Account'
                    : 'Sign In'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </form>

            <div className="text-center text-xs text-[#A8B8BE]">
              {authMode === 'login' ? (
                <>
                  New to TERRAQUANT AI?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthMessage('');
                      setSubmitted(false);
                    }}
                    className="cursor-pointer font-semibold text-[#62BBD0] hover:underline"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthMessage('');
                      setSubmitted(false);
                    }}
                    className="cursor-pointer font-semibold text-[#62BBD0] hover:underline"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>

            <div className="pt-1 text-center">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A8B8BE] transition hover:text-[#62BBD0]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Overview
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
