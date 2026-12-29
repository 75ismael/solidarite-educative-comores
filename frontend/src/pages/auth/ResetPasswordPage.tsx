import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient, formatApiError } from '../../api/client';
import { getDeviceId } from '../../utils/device';
import { BrandLogo } from '../../components/BrandLogo';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!token) {
      setErrorMsg('Lien de réinitialisation incomplet ou invalide.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Le nouveau mot de passe doit comporter au moins 6 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post('/auth/password-reset/confirm/', {
        token,
        new_password: password,
        device_id: getDeviceId(),
      });
      setSuccessMsg(
        res.data?.detail ||
          'Votre mot de passe a été modifié avec succès ! Vous pouvez maintenant vous connecter.'
      );
      window.setTimeout(() => {
        navigate('/login', { replace: true });
      }, 2200);
    } catch (err: any) {
      setErrorMsg(
        formatApiError(
          err,
          'Ce lien de réinitialisation est invalide ou a expiré.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-6">
      <div className="jm-hero-enter text-center space-y-2">
        <Link to="/" className="inline-block hover:opacity-90 transition-opacity">
          <BrandLogo variant="light" alt="JeMentore" className="h-14 sm:h-16 w-auto mx-auto object-contain" />
        </Link>
        <h1 className="text-2xl font-extrabold tracking-tight pt-2" style={{ color: 'var(--jm-text)' }}>
          Nouveau mot de passe
        </h1>
        <p className="text-xs jm-apple-muted">
          Choisissez un nouveau mot de passe sécurisé pour votre compte.
        </p>
      </div>

      {successMsg ? (
        <div className="jm-hero-scale jm-apple-card p-6 sm:p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl jm-apple-badge-verified flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--jm-text)' }}>Mot de passe mis à jour !</h2>
          <p className="text-xs sm:text-sm jm-apple-muted leading-relaxed">{successMsg}</p>
          <p className="text-xs jm-apple-muted">Redirection vers la page de connexion...</p>
          <Link
            to="/login"
            className="jm-apple-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm"
          >
            Me connecter maintenant
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="jm-hero-scale jm-apple-card p-6 sm:p-7 space-y-4"
        >
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              <Link
                to="/mot-de-passe-oublie"
                className="ml-6 inline-block font-bold underline"
                style={{ color: 'var(--jm-accent)' }}
              >
                Demander un nouveau lien
              </Link>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--jm-text)' }}>
              Nouveau mot de passe (min. 6 caractères)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 jm-apple-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full jm-apple-input text-xs sm:text-sm pl-9 pr-10 py-2.5"
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="absolute right-3 top-1/2 -translate-y-1/2 jm-apple-muted hover:text-[var(--jm-text)] cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--jm-text)' }}>
              Confirmer le nouveau mot de passe
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 jm-apple-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full jm-apple-input text-xs sm:text-sm pl-9 pr-4 py-2.5"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="jm-apple-btn-primary w-full py-3 disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
          >
            {loading ? 'Enregistrement...' : 'Enregistrer le nouveau mot de passe'}
          </button>
        </form>
      )}
    </div>
  );
};

export default ResetPasswordPage;
