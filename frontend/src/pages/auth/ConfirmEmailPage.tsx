import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, Mail, ArrowRight } from 'lucide-react';
import { apiClient, formatApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { getDeviceId } from '../../utils/device';
import { BrandLogo } from '../../components/BrandLogo';

type StatusState = 'loading' | 'success' | 'already_used' | 'error';

export const ConfirmEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState<StatusState>('loading');
  const [message, setMessage] = useState('Vérification de votre adresse e-mail en cours...');
  const [nextPath, setNextPath] = useState('/dashboard');
  const [nextLabel, setNextLabel] = useState('Accéder à mon espace');
  const [resendEmail, setResendEmail] = useState('');
  const [resendStatus, setResendStatus] = useState('');
  const [resending, setResending] = useState(false);

  const submittedRef = useRef(false);

  useEffect(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;

    if (!token) {
      setStatus('error');
      setMessage('Lien de confirmation incomplet ou invalide.');
      return;
    }

    let redirectTimer: number | undefined;

    apiClient
      .post('/auth/confirm-email/', {
        token,
        device_id: getDeviceId(),
      })
      .then((res) => {
        setStatus('success');
        setMessage(res.data?.detail || 'Adresse e-mail confirmée avec succès !');
        if (res.data?.access && res.data?.user) {
          login(res.data);
        }
        const confirmedUser = res.data?.user;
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
        redirectTimer = window.setTimeout(() => {
          navigate(target, { replace: true });
        }, 1500);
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
      if (redirectTimer) window.clearTimeout(redirectTimer);
    };
  }, [token, login, navigate]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) return;
    setResending(true);
    setResendStatus('');
    try {
      const res = await apiClient.post('/auth/resend-confirmation/', {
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
    <div className="max-w-lg mx-auto px-4 py-14 text-slate-800">
      <div className="jm-hero-scale bg-white rounded-3xl border border-slate-200 p-7 sm:p-9 shadow-lg shadow-[#12355B]/5 text-center space-y-5">
        <Link to="/" className="inline-block">
          <BrandLogo variant="light" alt="JeMentore" className="h-14 w-auto mx-auto object-contain" />
        </Link>

        {status === 'loading' && (
          <div className="space-y-3 py-4">
            <Loader2 className="w-10 h-10 text-[#12355B] animate-spin mx-auto" />
            <h1 className="text-xl font-extrabold text-[#12355B]">Validation de votre compte</h1>
            <p className="text-sm text-slate-500">{message}</p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4 py-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-extrabold text-[#12355B]">Adresse e-mail confirmée !</h1>
            <p className="text-sm text-slate-600">{message}</p>
            <p className="text-xs text-slate-400">
              {nextPath.startsWith('/configurer-profil')
                ? 'Redirection automatique vers la configuration de votre profil mentor...'
                : 'Redirection automatique vers le site dans un instant...'}
            </p>
            <div className="pt-2">
              <Link
                to={nextPath}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white font-bold text-sm transition-colors"
              >
                {nextLabel}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {status === 'already_used' && (
          <div className="space-y-4 py-2">
            <div className="w-14 h-14 rounded-2xl bg-blue-100 text-[#12355B] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-extrabold text-[#12355B]">Compte déjà confirmé</h1>
            <p className="text-sm text-slate-600">{message}</p>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white font-bold text-sm transition-colors"
              >
                Me connecter
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4 py-2">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-extrabold text-[#12355B]">Lien invalide ou expiré</h1>
            <p className="text-sm text-rose-700">{message}</p>

            <form onSubmit={handleResend} className="pt-4 border-t border-slate-100 text-left space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                Recevoir un nouveau lien de confirmation
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="Votre adresse e-mail d'inscription"
                  className="w-full text-sm pl-9 pr-4 py-2.5 border border-slate-200 bg-slate-50 rounded-xl focus:border-[#12355B] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={resending}
                className="w-full py-2.5 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] disabled:opacity-50 text-white font-bold text-sm transition-colors cursor-pointer"
              >
                {resending ? 'Envoi en cours...' : 'Renvoyer un lien de confirmation'}
              </button>
              {resendStatus && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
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
