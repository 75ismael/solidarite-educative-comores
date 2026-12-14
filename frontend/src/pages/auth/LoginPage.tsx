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
  const redirectUrl = searchParams.get('redirect') || '/dashboard';

  const [email, setEmail] = useState('');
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
        navigate(redirectUrl);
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
        navigate(redirectUrl);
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

  const forgotPasswordPath = email.trim()
    ? `/mot-de-passe-oublie?email=${encodeURIComponent(email.trim())}`
    : '/mot-de-passe-oublie';

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 space-y-6">
      {/* En-tête centré avec logo */}
      <div className="jm-hero-enter text-center space-y-2.5">
        <Link to="/" className="inline-block hover:opacity-90 transition-opacity">
          <BrandLogo variant="light" alt="JeMentore" className="h-14 w-auto mx-auto object-contain" />
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B] tracking-tight pt-1">
          {step === 'otp' ? 'Vérification de sécurité' : 'Connexion à votre espace'}
        </h1>
        <div className="inline-flex items-center justify-center gap-1.5" aria-hidden="true">
          <span className="w-4 h-1 rounded-full bg-[#12355B]" />
          <span className="w-4 h-1 rounded-full bg-[#0E7C86]" />
          <span className="w-4 h-1 rounded-full bg-[#FFB627]" />
          <span className="w-4 h-1 rounded-full bg-[#F26B4F]" />
        </div>
      </div>

      {/* Carte du formulaire */}
      <div className="jm-hero-enter jm-delay-100 bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-[0_24px_60px_-22px_rgba(18,53,91,0.16)]">
        <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />

        <div className="p-6 sm:p-8 space-y-5">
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
                    className="w-full text-sm pl-10 pr-4 py-3 border border-slate-300 bg-white text-[#12355B] placeholder:text-slate-400 rounded-xl focus:border-[#0E7C86] focus:outline-none transition-colors"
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
                    className="w-full text-sm pl-10 pr-11 py-3 border border-slate-300 bg-white text-[#12355B] placeholder:text-slate-400 rounded-xl focus:border-[#0E7C86] focus:outline-none transition-colors"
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

              <label className="flex items-center gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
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

              <div className="text-center text-xs text-slate-600 pt-2">
                Pas encore de compte ?{' '}
                <Link to="/demande-soutien" className="text-[#0A6B74] font-bold hover:underline">
                  Inscrire un élève
                </Link>{' '}
                ou{' '}
                <Link
                  to="/devenir-benevole"
                  className="text-[#12355B] font-bold underline decoration-[#FFB627] decoration-2 underline-offset-4 hover:text-[#0E7C86]"
                >
                  Devenir bénévole
                </Link>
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

          <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
            <span>Connexion chiffrée &bull; Appareils vérifiés par code</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
