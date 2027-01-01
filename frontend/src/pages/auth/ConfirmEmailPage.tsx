import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, Mail, ArrowRight, Lock, Eye, EyeOff } from 'lucide-react';
import { apiClient, formatApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { getDeviceId } from '../../utils/device';
import { BrandLogo } from '../../components/BrandLogo';

type StatusState = 'loading' | 'set_password' | 'success' | 'already_used' | 'error';

export const ConfirmEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState<StatusState>('loading');
  const [message, setMessage] = useState('Vérification de votre adresse e-mail en cours...');
  const [accountEmail, setAccountEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [submittingPassword, setSubmittingPassword] = useState(false);

  const [nextPath, setNextPath] = useState('/dashboard');
  const [nextLabel, setNextLabel] = useState('Accéder à mon espace');
  const [resendEmail, setResendEmail] = useState('');
  const [resendStatus, setResendStatus] = useState('');
  const [resending, setResending] = useState(false);

  const submittedRef = useRef(false);
  const redirectTimerRef = useRef<number | undefined>(undefined);

  const finalizeSuccess = (data: any) => {
    setStatus('success');
    setMessage(data?.detail || 'Adresse e-mail confirmée avec succès !');
    if (data?.access && data?.user) {
      login(data);
    }
    const confirmedUser = data?.user;
    const pendingMissionId = localStorage.getItem('pending_mentor_mission_id');
    const needsProfileSetup =
      confirmedUser?.role === 'VOLUNTEER' && !confirmedUser?.mentor_profile_completed;
    const target = needsProfileSetup
      ? `/configurer-profil${pendingMissionId ? `?mission=${pendingMissionId}` : ''}`
      : '/dashboard';
    setNextPath(target);
    setNextLabel(
      needsProfileSetup ? 'Configurer mon profil mentor' : 'Accéder à mon espace'
    );
    redirectTimerRef.current = window.setTimeout(() => {
      navigate(target, { replace: true });
    }, 1500);
  };

  useEffect(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;

    if (!token) {
      setStatus('error');
      setMessage('Lien de confirmation incomplet ou invalide.');
      return;
    }

    apiClient
      .post('/auth/confirm-email/', {
        token,
        device_id: getDeviceId(),
      })
      .then((res) => {
        if (res.data?.requires_password_setup) {
          setAccountEmail(res.data?.email || '');
          setMessage(
            res.data?.detail ||
              'Définissez votre mot de passe pour activer votre espace famille.'
          );
          setStatus('set_password');
          return;
        }
        finalizeSuccess(res.data);
      })
      .catch((err) => {
        const data = err.response?.data || {};
        if (data.email) {
          setResendEmail(data.email);
        }
        if (data.code === 'TOKEN_ALREADY_USED') {
          setStatus('already_used');
          setMessage(formatApiError(err, 'Ce lien a déjà été utilisé.'));
        } else {
          setStatus('error');
          setMessage(formatApiError(err, 'Ce lien de confirmation est invalide ou a expiré.'));
        }
      });

    return () => {
      if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current);
    };
  }, [token, login, navigate]);

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');

    if (password.length < 6) {
      setPasswordError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSubmittingPassword(true);
    try {
      const res = await apiClient.post('/auth/confirm-email/', {
        token,
        password,
        confirm_password: confirmPassword,
        device_id: getDeviceId(),
      });
      finalizeSuccess(res.data);
    } catch (err: any) {
      const data = err.response?.data || {};
      if (data.code === 'TOKEN_EXPIRED' || data.code === 'TOKEN_INVALID') {
        if (data.email) setResendEmail(data.email);
        setStatus('error');
        setMessage(formatApiError(err, 'Ce lien a expiré. Veuillez demander un nouveau lien.'));
      } else {
        setPasswordError(
          formatApiError(err, 'Impossible de définir votre mot de passe. Veuillez réessayer.')
        );
      }
    } finally {
      setSubmittingPassword(false);
    }
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) return;
    setResending(true);
    setResendStatus('');
    try {
      const res = await apiClient.post('/auth/resend-activation/', {
        email: resendEmail.trim(),
        device_id: getDeviceId(),
      });
      setResendStatus(res.data?.detail || 'Un nouveau lien vient de vous être envoyé.');
    } catch (err: any) {
      setResendStatus(formatApiError(err, "Impossible d'envoyer un nouveau lien."));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="jm-coord-light min-h-[70vh] bg-[#F5F5F7] px-4 py-14 flex items-center justify-center" style={{ colorScheme: 'light' }}>
      <div className="max-w-lg w-full bg-white rounded-[20px] border border-[rgba(0,0,0,0.08)] p-7 sm:p-9 text-center space-y-5 shadow-sm">
        <Link to="/" className="inline-block">
          <BrandLogo variant="light" alt="JeMentore" className="h-14 w-auto mx-auto object-contain" />
        </Link>

        {status === 'loading' && (
          <div className="space-y-3 py-4">
            <Loader2 className="w-10 h-10 text-[#0A6B74] animate-spin mx-auto" />
            <h1 className="text-xl font-bold text-[#111827]">Validation de votre compte</h1>
            <p className="text-sm text-[#4B5563]">{message}</p>
          </div>
        )}

        {status === 'set_password' && (
          <div className="space-y-5 py-2 text-left">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#0A6B74]/10 text-[#0A6B74] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-[#111827]">
                Activez votre espace famille
              </h1>
              <p className="text-xs sm:text-sm text-[#4B5563]">
                {accountEmail ? (
                  <>
                    Compte : <strong className="text-[#111827]">{accountEmail}</strong>.{' '}
                  </>
                ) : null}
                Choisissez un mot de passe pour finaliser l&apos;activation et suivre votre demande.
              </p>
            </div>

            {passwordError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}

            <form onSubmit={handleSetPassword} className="space-y-4">
              <div>
                <label htmlFor="activation-password" className="block text-xs font-semibold text-[#111827] mb-1.5">
                  Mot de passe (6 caractères minimum) *
                </label>
                <div className="relative">
                  <input
                    id="activation-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 caractères"
                    className="w-full rounded-xl border border-[#D1D5DB] bg-white text-sm text-[#111827] px-3.5 py-2.5 pr-10 focus:border-[#0A6B74] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="activation-password-confirm" className="block text-xs font-semibold text-[#111827] mb-1.5">
                  Confirmer le mot de passe *
                </label>
                <input
                  id="activation-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Répétez votre mot de passe"
                  className="w-full rounded-xl border border-[#D1D5DB] bg-white text-sm text-[#111827] px-3.5 py-2.5 focus:border-[#0A6B74] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingPassword}
                className="w-full py-3 rounded-full bg-[#0A6B74] hover:bg-[#08565E] disabled:opacity-50 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {submittingPassword
                  ? 'Activation en cours...'
                  : 'Activer mon compte et définir mon mot de passe'}
              </button>
            </form>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4 py-2">
            <div className="w-14 h-14 rounded-2xl bg-[#ECFDF5] text-[#065F46] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-[#111827]">Compte activé !</h1>
            <p className="text-sm text-[#4B5563]">{message}</p>
            <p className="text-xs text-[#6B7280]">
              {nextPath.startsWith('/configurer-profil')
                ? 'Redirection automatique vers la configuration de votre profil mentor...'
                : 'Redirection automatique vers votre espace dans un instant...'}
            </p>
            <div className="pt-2">
              <Link
                to={nextPath}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-sm transition-colors"
              >
                {nextLabel}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {status === 'already_used' && (
          <div className="space-y-4 py-2">
            <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] text-[#1E40AF] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-[#111827]">Compte déjà confirmé</h1>
            <p className="text-sm text-[#4B5563]">{message}</p>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-sm transition-colors"
              >
                Me connecter
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4 py-2">
            <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-[#111827]">Lien invalide ou expiré</h1>
            <p className="text-sm text-[#991B1B]">{message}</p>

            <form onSubmit={handleResend} className="pt-4 border-t border-[#E5E7EB] text-left space-y-3">
              <label className="block text-xs font-semibold text-[#111827]">
                Recevoir un nouveau lien d&apos;activation
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="Votre adresse e-mail d'inscription"
                  className="w-full text-sm pl-9 pr-4 py-2.5 border border-[#D1D5DB] bg-white text-[#111827] rounded-xl focus:border-[#0A6B74] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={resending}
                className="w-full py-2.5 rounded-full bg-[#0A6B74] hover:bg-[#08565E] disabled:opacity-50 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {resending ? 'Envoi en cours...' : "Renvoyer un lien d'activation"}
              </button>
              {resendStatus && (
                <p className="text-xs text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3">
                  {resendStatus}
                </p>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default ConfirmEmailPage;
