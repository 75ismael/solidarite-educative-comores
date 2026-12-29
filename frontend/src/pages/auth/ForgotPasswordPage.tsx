import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient, formatApiError } from '../../api/client';
import { BrandLogo } from '../../components/BrandLogo';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSentMessage('');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/password-reset/', {
        email: email.trim().toLowerCase(),
      });
      setSentMessage(
        res.data?.detail ||
          "Si un compte actif correspond à cette adresse, un lien pour choisir un nouveau mot de passe vient de vous être envoyé."
      );
    } catch (err: any) {
      setErrorMsg(
        formatApiError(err, "Impossible d'envoyer l'e-mail pour le moment.")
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
          Mot de passe oublié
        </h1>
        <p className="text-xs jm-apple-muted">
          Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation sécurisé.
        </p>
      </div>

      {sentMessage ? (
        <div className="jm-hero-scale jm-apple-card p-6 sm:p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl jm-apple-badge-verified flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--jm-text)' }}>Vérifiez votre boîte e-mail</h2>
          <p className="text-xs sm:text-sm jm-apple-muted leading-relaxed">{sentMessage}</p>
          <div className="pt-2">
            <Link
              to="/login"
              className="jm-apple-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour à la connexion
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="jm-hero-scale jm-apple-card p-6 sm:p-7 space-y-4"
        >
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--jm-text)' }}>
              Adresse e-mail de votre compte
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 jm-apple-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nom@exemple.com"
                className="w-full jm-apple-input text-xs sm:text-sm pl-9 pr-4 py-2.5"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="jm-apple-btn-primary w-full py-3 disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
          >
            {loading ? 'Envoi en cours...' : 'Envoyer le lien de réinitialisation'}
          </button>

          <div className="text-center pt-1">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs jm-apple-muted hover:text-[var(--jm-text)] font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Retour à la connexion
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};

export default ForgotPasswordPage;
