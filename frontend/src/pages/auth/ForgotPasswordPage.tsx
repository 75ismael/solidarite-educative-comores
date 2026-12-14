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
    <div className="max-w-md mx-auto px-4 py-12 space-y-6 text-slate-800">
      <div className="jm-hero-enter text-center space-y-2">
        <Link to="/" className="inline-block hover:opacity-90 transition-opacity">
          <BrandLogo variant="light" alt="JeMentore" className="h-14 sm:h-16 w-auto mx-auto object-contain" />
        </Link>
        <h1 className="text-2xl font-extrabold text-[#12355B] tracking-tight pt-2">
          Mot de passe oublié
        </h1>
        <p className="text-xs text-slate-500">
          Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation sécurisé.
        </p>
      </div>

      {sentMessage ? (
        <div className="jm-hero-scale bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-lg shadow-[#12355B]/5 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#12355B]">Vérifiez votre boîte e-mail</h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{sentMessage}</p>
          <div className="pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white font-bold text-xs sm:text-sm transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour à la connexion
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="jm-hero-scale bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-lg shadow-[#12355B]/5 space-y-4"
        >
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Adresse e-mail de votre compte
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nom@exemple.com"
                className="w-full text-xs sm:text-sm pl-9 pr-4 py-2.5 border border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 rounded-xl focus:border-[#12355B] focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-md shadow-[#12355B]/20 transition-colors cursor-pointer"
          >
            {loading ? 'Envoi en cours...' : 'Envoyer le lien de réinitialisation'}
          </button>

          <div className="text-center pt-1">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#12355B] font-semibold"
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
