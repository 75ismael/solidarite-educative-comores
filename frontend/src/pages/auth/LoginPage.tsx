import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiClient, formatApiError } from '../../api/client';
import { getDeviceId } from '../../utils/device';
import { BrandLogo } from '../../components/BrandLogo';
import {
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  BookOpen,
  Users,
  MapPin,
} from 'lucide-react';

interface OtpChallenge {
  otpToken: string;
  email: string;
  expiresMinutes: number;
  deviceId: string;
}

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawRedirect = (searchParams.get('redirect') || '').trim();
  const redirectUrl =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/dashboard';

  const initialEmailParam = (searchParams.get('email') || '').trim();
  const [email, setEmail] = useState(initialEmailParam);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [otpChallenge, setOtpChallenge] = useState<OtpChallenge | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendingOtp, setResendingOtp] = useState(false);

  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resendingConfirmation, setResendingConfirmation] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const paramEmail = (searchParams.get('email') || '').trim();
    if (paramEmail) {
      setEmail((prev) => prev || paramEmail);
    }
  }, [searchParams]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setUnverifiedEmail('');
    setLoading(true);

    const deviceId = getDeviceId();
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const res = await apiClient.post('/auth/login/', {
        email: normalizedEmail,
        password,
        device_id: deviceId,
        remember_me: rememberMe,
      });

      if (res.data?.otp_required && res.data?.otp_token) {
        const challengeEmail = res.data.email || normalizedEmail;
        const expiresMinutes = Number(res.data.expires_minutes) || 10;
        setOtpChallenge({
          otpToken: res.data.otp_token,
          email: challengeEmail,
          expiresMinutes,
          deviceId: res.data.device_id || deviceId,
        });
        setOtpCode('');
        setTrustDevice(true);
        setResendCooldown(30);
        setStep('otp');
        setInfoMsg(
          `Nouvel appareil détecté : un code à 6 chiffres vient d'être envoyé à ${challengeEmail} (valable ${expiresMinutes} min).`
        );
        return;
      }

      if (res.data?.access && res.data?.user) {
        login(res.data);
        navigate(resolvePostLoginRoute(res.data.user));
        return;
      }

      setErrorMsg('Réponse de connexion inattendue. Veuillez réessayer.');
    } catch (err: any) {
      const data = err.response?.data;
      if (data?.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(data.email || normalizedEmail);
      }
      setErrorMsg(
        formatApiError(
          err,
          "Identifiants incorrects. Veuillez vérifier votre adresse e-mail et votre mot de passe."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;

    const cleanCode = otpCode.replace(/\D/g, '').trim();
    if (cleanCode.length !== 6) {
      setErrorMsg('Veuillez saisir les 6 chiffres du code reçu par e-mail.');
      return;
    }

    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);

    try {
      const res = await apiClient.post('/auth/verify-otp/', {
        otp_token: otpChallenge.otpToken,
        code: cleanCode,
        device_id: otpChallenge.deviceId,
        trust_device: trustDevice,
        remember_me: rememberMe,
      });

      if (res.data?.access && res.data?.user) {
        login(res.data);
        navigate(resolvePostLoginRoute(res.data.user));
        return;
      }

      setErrorMsg('Impossible de finaliser la connexion. Veuillez réessayer.');
    } catch (err: any) {
      setErrorMsg(
        formatApiError(
          err,
          'Code de vérification invalide ou expiré. Veuillez réessayer ou demander un nouveau code.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallenge || resendingOtp || resendCooldown > 0) return;
    setErrorMsg('');
    setInfoMsg('');
    setResendingOtp(true);

    try {
      const res = await apiClient.post('/auth/resend-otp/', {
        otp_token: otpChallenge.otpToken,
        device_id: otpChallenge.deviceId,
      });

      setOtpChallenge((prev) =>
        prev
          ? {
              ...prev,
              otpToken: res.data?.otp_token || prev.otpToken,
              expiresMinutes: Number(res.data?.expires_minutes) || prev.expiresMinutes,
            }
          : prev
      );
      setOtpCode('');
      setResendCooldown(30);
      setInfoMsg(
        res.data?.detail ||
          `Un nouveau code vient d'être envoyé à ${otpChallenge.email}.`
      );
    } catch (err: any) {
      setErrorMsg(
        formatApiError(
          err,
          "Impossible d'envoyer un nouveau code. Revenez à l'écran précédent et reconnectez-vous."
        )
      );
    } finally {
      setResendingOtp(false);
    }
  };

  const handleResendConfirmation = async () => {
    const targetEmail = unverifiedEmail || email.trim().toLowerCase();
    if (!targetEmail || resendingConfirmation) return;

    setResendingConfirmation(true);
    setInfoMsg('');
    try {
      const res = await apiClient.post('/auth/resend-confirmation/', {
        email: targetEmail,
        device_id: getDeviceId(),
      });
      setErrorMsg('');
      setUnverifiedEmail('');
      setInfoMsg(
        res.data?.detail ||
          `Un nouvel e-mail de confirmation vient d'être envoyé à ${targetEmail}.`
      );
    } catch (err: any) {
      setErrorMsg(
        formatApiError(err, "Impossible de renvoyer l'e-mail de confirmation.")
      );
    } finally {
      setResendingConfirmation(false);
    }
  };

  const handleBackToCredentials = () => {
    setStep('credentials');
    setOtpChallenge(null);
    setOtpCode('');
    setErrorMsg('');
    setInfoMsg('');
    setResendCooldown(0);
  };

  const resolvePostLoginRoute = (loggedUser: any) => {
    if (
      loggedUser?.role === 'VOLUNTEER' &&
      loggedUser?.mentor_profile_completed === false &&
      redirectUrl === '/dashboard'
    ) {
      const pendingMissionId = localStorage.getItem('pending_mentor_mission_id');
      return `/configurer-profil${pendingMissionId ? `?mission=${pendingMissionId}` : ''}`;
    }
    return redirectUrl;
  };

  const forgotPasswordPath = email.trim()
    ? `/mot-de-passe-oublie?email=${encodeURIComponent(email.trim())}`
    : '/mot-de-passe-oublie';

  return (
    <div className="jm-apple-canvas min-h-[calc(100vh-5rem)] flex items-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="jm-hero-enter jm-apple-card max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 overflow-hidden shadow-[var(--jm-shadow-md)]">
        {/* Colonne éditoriale & humaine (desktop) */}
        <aside className="hidden lg:flex lg:col-span-6 relative flex-col justify-between bg-[#12355B] text-white p-10 overflow-hidden">
          <img
            src="/images/hero-mentoring.jpg"
            alt="Séance de mentorat scolaire JeMentore"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-40"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0B223B] via-[#12355B]/85 to-[#12355B]/60"
            aria-hidden="true"
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <Link to="/" className="inline-block hover:opacity-90 transition-opacity">
              <BrandLogo variant="dark" alt="JeMentore" className="h-11 w-auto object-contain" />
            </Link>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-semibold tracking-wide text-[#5EEAD4]">
              <MapPin className="w-3.5 h-3.5 text-[#FFB627]" />
              Comores &amp; Diaspora
            </span>
          </div>

          <div className="relative z-10 space-y-6 my-8">
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFB627]">
                Espace Personnel Sécurisé
              </p>
              <h2 className="font-serif text-2xl xl:text-[1.85rem] font-semibold leading-snug text-white">
                « Chaque heure de mentorat éclaire durablement le parcours d&apos;un élève. »
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed">
                Accédez à votre tableau de bord pour planifier vos séances, suivre les progrès et
                coordonner l&apos;accompagnement scolaire.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-2">
              <div className="flex items-start gap-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5">
                <div className="w-9 h-9 rounded-xl bg-[#FFB627] text-[#12355B] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Mentors &amp; Bénévoles</div>
                  <p className="text-[11px] text-slate-200/90 leading-relaxed">
                    Gérez vos binômes, comptes rendus de séance et attestations PDF officielles.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5">
                <div className="w-9 h-9 rounded-xl bg-[#0E7C86] text-white flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Familles, Élèves &amp; Équipe</div>
                  <p className="text-[11px] text-slate-200/90 leading-relaxed">
                    Consultez le carnet de liaison, le calendrier d&apos;entraide et les objectifs.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between text-[11px] text-slate-300">
            <span>Ngazidja &bull; Ndzuwani &bull; Mwali</span>
            <span className="font-semibold text-white">100 % gratuit &amp; solidaire</span>
          </div>
        </aside>

        {/* Colonne formulaire de connexion */}
        <div className="lg:col-span-6 flex flex-col justify-center" style={{ backgroundColor: 'var(--jm-surface)', color: 'var(--jm-text)' }}>
          <div className="h-1 w-full jm-logo-bar lg:hidden" aria-hidden="true" />

          <div className="p-6 sm:p-10 lg:p-11 space-y-6">
            <div className="space-y-2 text-center lg:text-left">
              <Link to="/" className="inline-block lg:hidden hover:opacity-90 transition-opacity mb-1">
                <BrandLogo variant="light" alt="JeMentore" className="h-12 w-auto mx-auto object-contain" />
              </Link>
              <p className="hidden lg:inline-block text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--jm-accent)' }}>
                {step === 'otp' ? 'Double authentification' : 'Bon retour sur JeMentore'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight" style={{ color: 'var(--jm-text)' }}>
                {step === 'otp' ? 'Vérification de sécurité' : 'Connexion à votre espace'}
              </h1>
              <p className="text-xs sm:text-sm jm-apple-muted">
                {step === 'otp'
                  ? 'Confirmez votre identité pour accéder en toute sécurité à votre tableau de bord.'
                  : 'Connectez-vous avec votre adresse e-mail pour retrouver vos activités.'}
              </p>
            </div>

            {infoMsg && (
              <div
                role="status"
                className="jm-tab-panel p-3.5 rounded-xl bg-[#EAF7F8] border border-[#0E7C86]/40 text-[#12355B] text-xs sm:text-sm flex items-start gap-2.5 font-medium"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0E7C86] mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="jm-tab-panel p-3.5 rounded-xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-xs sm:text-sm space-y-2 font-medium"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#F26B4F] mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {unverifiedEmail && (
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resendingConfirmation}
                    className="ml-6 inline-flex items-center gap-1.5 text-xs font-bold text-[#0A6B74] hover:text-[#12355B] underline cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resendingConfirmation ? 'animate-spin' : ''}`} />
                    {resendingConfirmation ? 'Envoi en cours...' : "Renvoyer l'e-mail de confirmation"}
                  </button>
                )}
              </div>
            )}

            {step === 'credentials' ? (
              <form onSubmit={handleSubmitCredentials} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-semibold text-[#12355B] mb-1.5">
                    Adresse e-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nom@exemple.com"
                      className="w-full jm-apple-input text-sm pl-10 pr-4 py-3"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="login-password" className="block text-xs font-semibold text-[#12355B]">
                      Mot de passe
                    </label>
                    <Link
                      to={forgotPasswordPath}
                      className="text-xs font-semibold text-[#0A6B74] hover:text-[#12355B] hover:underline transition-colors"
                    >
                      Mot de passe oublié ?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full jm-apple-input text-sm pl-10 pr-11 py-3"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#12355B] transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-600 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#0E7C86] focus:ring-[#0E7C86]"
                  />
                  <span>Se souvenir de moi sur cet appareil</span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="jm-btn-shine group w-full py-3.5 px-6 rounded-full bg-[#FFB627] hover:bg-[#F0A412] disabled:opacity-50 text-[#12355B] font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{loading ? 'Connexion en cours...' : 'Se connecter'}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>

                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <p className="text-center text-xs font-medium text-slate-500">
                    Pas encore de compte ?
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Link
                      to="/demande-soutien"
                      className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-[#EAF7F8] hover:border-[#0E7C86]/40 text-xs font-bold text-[#0A6B74] transition-colors"
                    >
                      Inscrire un élève
                    </Link>
                    <Link
                      to="/devenir-benevole"
                      className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-[#FFB627]/50 bg-[#FFF9EB] hover:bg-[#FFB627]/20 text-xs font-bold text-[#12355B] transition-colors"
                    >
                      Devenir bénévole
                    </Link>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="jm-tab-panel space-y-5">
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="w-10 h-10 rounded-xl bg-[#12355B] text-[#FFB627] flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 text-xs text-slate-600">
                    <p className="font-bold text-[#12355B]">Confirmer ce nouvel appareil</p>
                    <p>
                      Saisissez le code à 6 chiffres envoyé à{' '}
                      <strong className="text-[#12355B] break-all">{otpChallenge?.email}</strong>.
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Pensez à vérifier vos courriers indésirables (spams) si besoin.
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-otp-code"
                    className="block text-xs font-semibold text-[#12355B] mb-1.5 text-center"
                  >
                    Code de vérification (6 chiffres)
                  </label>
                  <input
                    id="login-otp-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    autoFocus
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full py-3.5 px-4 border-2 border-slate-300 bg-white text-[#12355B] placeholder:text-slate-300 rounded-2xl focus:border-[#0E7C86] focus:outline-none transition-colors text-center text-2xl sm:text-3xl font-mono font-bold tracking-[0.45em]"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={trustDevice}
                    onChange={(e) => setTrustDevice(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0E7C86] focus:ring-[#0E7C86]"
                  />
                  <span>
                    Enregistrer cet appareil comme appareil de confiance (éviter ce code lors des
                    prochaines connexions)
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading || otpCode.length !== 6}
                  className="jm-btn-shine group w-full py-3.5 px-6 rounded-full bg-[#FFB627] hover:bg-[#F0A412] disabled:opacity-50 text-[#12355B] font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{loading ? 'Vérification en cours...' : 'Valider et me connecter'}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={handleBackToCredentials}
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-[#12355B] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Changer d&apos;e-mail</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendingOtp || resendCooldown > 0}
                    className="inline-flex items-center gap-1.5 font-bold text-[#0A6B74] hover:text-[#12355B] disabled:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resendingOtp ? 'animate-spin' : ''}`} />
                    <span>
                      {resendingOtp
                        ? 'Envoi...'
                        : resendCooldown > 0
                          ? `Renvoyer le code (${resendCooldown}s)`
                          : 'Renvoyer le code'}
                    </span>
                  </button>
                </div>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-center lg:justify-start gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
              <span>Connexion chiffrée &bull; Appareils vérifiés par code</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
