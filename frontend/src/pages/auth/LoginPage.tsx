import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import {
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectUrl = searchParams.get('redirect') || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await apiClient.post('/auth/login/', { email, password });
      login(res.data);
      navigate(redirectUrl);
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.detail ||
          "Identifiants incorrects. Veuillez vérifier votre adresse e-mail et votre mot de passe."
      );
    } finally {
      setLoading(false);
    }
  };

  const forgotPasswordPath = email.trim()
    ? `/mot-de-passe-oublie?email=${encodeURIComponent(email.trim())}`
    : '/mot-de-passe-oublie';

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 space-y-6">
      {/* En-tête centré avec logo */}
      <div className="jm-hero-enter text-center space-y-2.5">
        <Link to="/" className="inline-block hover:opacity-90 transition-opacity">
          <img
            src="/logo.png"
            alt="JeMentore"
            className="h-14 w-auto mx-auto object-contain"
          />
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B] tracking-tight pt-1">
          Connexion à votre espace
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
          {errorMsg && (
            <div
              role="alert"
              className="jm-tab-panel p-3.5 rounded-xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-xs sm:text-sm flex items-center gap-2.5 font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-[#F26B4F]" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
            <span>Connexion chiffrée &bull; Données protégées</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
