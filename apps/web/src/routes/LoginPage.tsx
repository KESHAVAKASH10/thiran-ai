import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Shield,
  UserCheck,
  UserPlus,
  UserRound,
} from 'lucide-react';
import type { UserRole } from '@thiran/contracts';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import {
  isSupabaseConfigured,
  registerWithSupabase,
  signInWithSupabase,
} from '@/adapters/supabaseClient';
import { TAMIL_NADU_DISTRICTS } from '@/data/sportPracticePlans';
import { Button } from '@/components/ui/Button';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '@/components/ui/Tabs';
import { useAppContext } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { ROUTE_THEMES } from '@/themes/routeThemes';

const LOGIN_THEME_VARS = {
  '--bg': ROUTE_THEMES.login.bg,
  '--surface': ROUTE_THEMES.login.surface,
  '--surface-elevated': ROUTE_THEMES.login.surfaceElevated,
  '--text': ROUTE_THEMES.login.text,
  '--text-muted': ROUTE_THEMES.login.textMuted,
  '--border': ROUTE_THEMES.login.border,
  '--accent': ROUTE_THEMES.login.accent,
  '--on-accent': ROUTE_THEMES.login.onAccent,
  '--focus-ring': ROUTE_THEMES.login.focusRing,
} as React.CSSProperties;

type AthleteAuthMode = 'signin' | 'register';

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { currentProfile, signInProfile, signOutToGuest } = useAppContext();

  const sports = useMemo(() => contentCatalogAdapter.getSports(), []);

  const [tab, setTab] = useState<UserRole>(
    currentProfile.role === 'admin' ? 'admin' : 'athlete'
  );
  const [athleteMode, setAthleteMode] = useState<AthleteAuthMode>('signin');

  // Athlete fields
  const [athleteEmail, setAthleteEmail] = useState('');
  const [athletePassword, setAthletePassword] = useState('');
  const [athleteConfirmPassword, setAthleteConfirmPassword] = useState('');
  const [showAthletePassword, setShowAthletePassword] = useState(false);
  const [athleteName, setAthleteName] = useState(
    currentProfile.role === 'athlete' ? currentProfile.name : ''
  );
  const [district, setDistrict] = useState(
    currentProfile.role === 'athlete' ? currentProfile.district : ''
  );
  const [preferredSports, setPreferredSports] = useState<string[]>(
    currentProfile.role === 'athlete' ? currentProfile.preferredSports : ['squat']
  );

  // Admin fields
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const toggleSport = (sportId: string) => {
    setPreferredSports((prev) =>
      prev.includes(sportId) ? prev.filter((id) => id !== sportId) : [...prev, sportId]
    );
  };

  const resetMessages = () => {
    setError('');
    setNotice('');
  };

  const handleAthleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!isSupabaseConfigured) {
      setError(
        t(
          'login.errorSupabaseRequired',
          'Authentication backend (Supabase) is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
        )
      );
      return;
    }

    const email = athleteEmail.trim().toLowerCase();
    const password = athletePassword;

    if (athleteMode === 'register') {
      const cleanName = athleteName.trim();
      const cleanDistrict = district.trim();
      if (!cleanName) {
        setError(t('login.errorNameRequired'));
        return;
      }
      if (!cleanDistrict) {
        setError(t('login.errorDistrictRequired'));
        return;
      }
      if (password !== athleteConfirmPassword) {
        setError(t('login.errorPasswordMismatch', 'Passwords do not match.'));
        return;
      }

      setSubmitting(true);
      try {
        const res = await registerWithSupabase({
          email,
          password,
          name: cleanName,
          district: cleanDistrict,
          preferredSports,
        });
        if (!res.ok) {
          setError(res.error || 'Registration failed.');
          return;
        }
        if (res.needsEmailConfirm) {
          setNotice(
            t(
              'login.registerConfirmEmail',
              'Account created in Supabase! Please check your email inbox and click the confirmation link before signing in.'
            )
          );
          setAthleteMode('signin');
          setAthletePassword('');
          setAthleteConfirmPassword('');
          return;
        }
        if (res.profile) {
          signInProfile(res.profile);
          navigate('/progress');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Strict Sign In via Supabase Auth only
    setSubmitting(true);
    try {
      const res = await signInWithSupabase({
        email,
        password,
        role: 'athlete',
      });
      if (!res.ok || !res.profile) {
        setError(res.error || 'Invalid email or password.');
        return;
      }
      signInProfile(res.profile);
      navigate('/progress');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!isSupabaseConfigured) {
      setError(
        t(
          'login.errorSupabaseRequired',
          'Authentication backend (Supabase) is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await signInWithSupabase({
        email: adminEmail.trim().toLowerCase(),
        password: adminPassword,
        role: 'admin',
      });
      if (!res.ok || !res.profile) {
        setError(res.error || 'Invalid administrator credentials.');
        return;
      }
      signInProfile(res.profile);
      navigate('/admin');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestContinue = () => {
    signOutToGuest();
    navigate('/');
  };

  return (
    <div
      data-theme="login"
      style={LOGIN_THEME_VARS}
      className="min-h-full bg-[var(--bg)] text-[var(--text)]"
    >
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="space-y-2 text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('login.eyebrow')}</span>
          </p>
          <h1 className="font-display-heading text-2xl font-bold sm:text-3xl">
            {t('login.title')}
          </h1>
          <p className="mx-auto max-w-xl text-sm text-[var(--text-muted)]">
            {t('login.subtitle')}
          </p>
        </header>

        {currentProfile.role !== 'guest' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--status-positive)]" aria-hidden="true" />
              <span className="font-semibold">
                {t('login.signedInAs', {
                  name: currentProfile.name,
                  role: t(`roles.${currentProfile.role}`),
                })}
                {currentProfile.district ? ` · ${currentProfile.district}` : ''}
              </span>
            </div>
            <Button variant="outline" size="sm" onClick={signOutToGuest}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('login.signOut')}</span>
            </Button>
          </div>
        )}

        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-md sm:p-7">
          <TabsRoot
            value={tab}
            onValueChange={(next) => {
              setTab(next as UserRole);
              resetMessages();
            }}
          >
            <TabsList className="mb-6 grid w-full grid-cols-3">
              <TabsTrigger value="athlete" data-testid="login-tab-athlete">
                <UserRound className="mr-1.5 h-4 w-4" aria-hidden="true" />
                <span>{t('roles.athlete')}</span>
              </TabsTrigger>
              <TabsTrigger value="admin" data-testid="login-tab-admin">
                <Shield className="mr-1.5 h-4 w-4" aria-hidden="true" />
                <span>{t('roles.admin')}</span>
              </TabsTrigger>
              <TabsTrigger value="guest" data-testid="login-tab-guest">
                <span>{t('roles.guest')}</span>
              </TabsTrigger>
            </TabsList>

            {error && (
              <p
                role="alert"
                data-testid="login-error-alert"
                className="mb-4 rounded-xl border border-red-400/50 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
              >
                {error}
              </p>
            )}

            {notice && (
              <p
                role="status"
                data-testid="login-notice-alert"
                className="mb-4 rounded-xl border border-emerald-400/50 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900"
              >
                {notice}
              </p>
            )}

            <TabsContent value="athlete">
              {/* Sign In / Register Switcher */}
              <div
                role="group"
                aria-label="Account mode"
                className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setAthleteMode('signin');
                    resetMessages();
                  }}
                  data-testid="athlete-mode-signin"
                  aria-pressed={athleteMode === 'signin'}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer',
                    athleteMode === 'signin'
                      ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('login.signInTab', 'Sign In')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAthleteMode('register');
                    resetMessages();
                  }}
                  data-testid="athlete-mode-register"
                  aria-pressed={athleteMode === 'register'}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer',
                    athleteMode === 'register'
                      ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('login.registerTab', 'Register')}</span>
                </button>
              </div>

              <form onSubmit={(e) => void handleAthleteSubmit(e)} className="space-y-4">
                {athleteMode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="athlete-name"
                        className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]"
                      >
                        {t('login.athleteNameLabel')}
                      </label>
                      <input
                        id="athlete-name"
                        type="text"
                        required
                        autoComplete="name"
                        value={athleteName}
                        onChange={(e) => setAthleteName(e.target.value)}
                        placeholder={t('login.athleteNamePlaceholder')}
                        data-testid="login-athlete-name"
                        className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="athlete-district"
                        className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                        <span>{t('login.districtLabel')}</span>
                      </label>
                      <input
                        id="athlete-district"
                        list="tn-districts-list"
                        type="text"
                        required
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        placeholder={t('login.districtPlaceholder')}
                        data-testid="login-athlete-district"
                        className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                      />
                      <datalist id="tn-districts-list">
                        {TAMIL_NADU_DISTRICTS.map((d) => (
                          <option key={d} value={d} />
                        ))}
                      </datalist>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">{t('login.districtHint')}</p>
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="athlete-email"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>{t('login.emailLabel', 'Email Address')}</span>
                  </label>
                  <input
                    id="athlete-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={athleteEmail}
                    onChange={(e) => setAthleteEmail(e.target.value)}
                    placeholder={t('login.emailPlaceholder', 'you@example.com')}
                    data-testid="login-athlete-email"
                    className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="athlete-password"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]"
                  >
                    <Lock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>{t('login.passwordLabel', 'Password')}</span>
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="athlete-password"
                      type={showAthletePassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={athleteMode === 'register' ? 'new-password' : 'current-password'}
                      value={athletePassword}
                      onChange={(e) => setAthletePassword(e.target.value)}
                      placeholder={
                        athleteMode === 'register'
                          ? t('login.newPasswordPlaceholder', 'At least 6 characters')
                          : t('login.passwordPlaceholder', 'Enter your registered password')
                      }
                      data-testid="login-athlete-password"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 pr-10 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAthletePassword((s) => !s)}
                      aria-label={showAthletePassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      {showAthletePassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {athleteMode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="athlete-confirm-password"
                        className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]"
                      >
                        {t('login.confirmPasswordLabel', 'Confirm Password')}
                      </label>
                      <input
                        id="athlete-confirm-password"
                        type={showAthletePassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={athleteConfirmPassword}
                        onChange={(e) => setAthleteConfirmPassword(e.target.value)}
                        placeholder={t('login.confirmPasswordPlaceholder', 'Re-enter your password')}
                        data-testid="login-athlete-confirm-password"
                        className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                      />
                    </div>

                    <div>
                      <span className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        {t('login.preferredSportsLabel')}
                      </span>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {sports.map((sport) => {
                          const active = preferredSports.includes(sport.id);
                          return (
                            <button
                              key={sport.id}
                              type="button"
                              onClick={() => toggleSport(sport.id)}
                              aria-pressed={active}
                              className={cn(
                                'rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                                active
                                  ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface)]'
                              )}
                            >
                              {t(sport.titleKey)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  disabled={submitting}
                  data-testid={
                    athleteMode === 'register' ? 'login-athlete-register-submit' : 'login-athlete-submit'
                  }
                >
                  {athleteMode === 'register' ? (
                    <>
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {submitting
                          ? t('login.creatingAccount', 'Creating account...')
                          : t('login.registerButton', 'Create Account')}
                      </span>
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {submitting
                          ? t('login.signingIn', 'Signing in...')
                          : t('login.signInButton', 'Sign In')}
                      </span>
                    </>
                  )}
                </Button>

                <p className="text-center text-xs text-[var(--text-muted)]">
                  {athleteMode === 'signin' ? (
                    <>
                      {t('login.noAccountPrompt', "Don't have an account yet?")}{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAthleteMode('register');
                          resetMessages();
                        }}
                        className="font-bold text-[var(--accent)] underline cursor-pointer"
                      >
                        {t('login.registerTab', 'Register')}
                      </button>
                    </>
                  ) : (
                    <>
                      {t('login.haveAccountPrompt', 'Already registered?')}{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAthleteMode('signin');
                          resetMessages();
                        }}
                        className="font-bold text-[var(--accent)] underline cursor-pointer"
                      >
                        {t('login.signInTab', 'Sign In')}
                      </button>
                    </>
                  )}
                </p>
              </form>
            </TabsContent>

            <TabsContent value="admin">
              <form onSubmit={(e) => void handleAdminSubmit(e)} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>{t('login.adminEmailLabel', 'Administrator Email')}</span>
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@yourdomain.com"
                    data-testid="login-admin-email"
                    className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]"
                  >
                    <Lock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>{t('login.passwordLabel', 'Password')}</span>
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="admin-password"
                      type={showAdminPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder={t('login.passwordPlaceholder', 'Enter your registered password')}
                      data-testid="login-admin-password"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 pr-10 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword((s) => !s)}
                      aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      {showAdminPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {t(
                      'login.adminRoleNote',
                      'Verified strictly via Supabase Auth + server-managed public.user_roles.'
                    )}
                  </p>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  disabled={submitting}
                  data-testid="login-admin-submit"
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? t('login.signingIn', 'Signing in...')
                      : t('login.continueAsAdmin')}
                  </span>
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="guest">
              <div className="space-y-4 text-center">
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                  {t('login.guestDescription')}
                </p>
                <Button variant="primary" onClick={handleGuestContinue} className="w-full">
                  <span>{t('login.continueAsGuest')}</span>
                </Button>
              </div>
            </TabsContent>
          </TabsRoot>
        </div>

        <p className="text-center text-xs text-[var(--text-muted)]">
          <Lock className="mr-1 inline h-3 w-3 align-text-bottom" aria-hidden="true" />
          {t(
            'login.supabaseSecurityNote',
            'Accounts are authenticated exclusively via Supabase Auth. Random credentials and unverified profiles are rejected.'
          )}
        </p>
      </div>
    </div>
  );
}
