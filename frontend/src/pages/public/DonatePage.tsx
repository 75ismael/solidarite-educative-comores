import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, formatApiError } from '../../api/client';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Heart,
  HeartHandshake,
  Mail,
  ShieldCheck,
  Wifi,
} from 'lucide-react';

const PRESET_AMOUNTS = [10, 20, 50, 100];

const labelCls = 'block text-xs sm:text-sm font-semibold text-[#12355B] mb-1.5';
const inputCls =
  'w-full text-sm px-4 py-3 rounded-xl bg-white text-[#12355B] placeholder-slate-400 border border-slate-200 transition-colors focus:outline-none focus:ring-2 focus:border-[#0E7C86] focus:ring-[#0E7C86]/20';

export const DonatePage: React.FC = () => {
  const [pledgeSubmitting, setPledgeSubmitting] = useState(false);
  const [pledgeSuccess, setPledgeSuccess] = useState(false);
  const [pledgeError, setPledgeError] = useState('');
  const [pledgeForm, setPledgeForm] = useState({
    donor_name: '',
    donor_email: '',
    amount: '50',
    currency: 'EUR',
    is_anonymous: false,
    allocation: 'Soutien scolaire général',
  });

  const handlePledgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPledgeError('');

    if (!pledgeForm.donor_name.trim()) {
      setPledgeError('Veuillez indiquer votre nom ou le nom de votre organisme.');
      return;
    }
    if (!pledgeForm.donor_email.trim() || !pledgeForm.donor_email.includes('@')) {
      setPledgeError('Veuillez saisir une adresse e-mail valide pour recevoir les modalités.');
      return;
    }
    const parsedAmount = parseFloat(pledgeForm.amount);
    if (Number.isNaN(parsedAmount) || parsedAmount < 5) {
      setPledgeError('Veuillez indiquer un montant d’au moins 5.');
      return;
    }

    setPledgeSubmitting(true);
    try {
      await apiClient.post('/finance/donations/', {
        donor_name: pledgeForm.donor_name.trim(),
        donor_email: pledgeForm.donor_email.trim(),
        amount: parsedAmount,
        currency: pledgeForm.currency,
        is_anonymous: pledgeForm.is_anonymous,
        allocation: pledgeForm.allocation,
        received_at: new Date().toISOString().split('T')[0],
      });
      setPledgeSuccess(true);
      setPledgeForm({
        donor_name: '',
        donor_email: '',
        amount: '50',
        currency: 'EUR',
        is_anonymous: false,
        allocation: 'Soutien scolaire général',
      });
    } catch (err: unknown) {
      setPledgeError(
        formatApiError(err, "Erreur lors de l'enregistrement de votre promesse de don.")
      );
    } finally {
      setPledgeSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F7FAFC] pb-16">
      {/* En-tête JeMentore */}
      <section className="bg-[#12355B] text-white border-b-2 border-[#0E7C86]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-12 space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FFB627]">
            Solidarité éducative &bull; Soutien aux élèves
          </p>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight max-w-3xl">
            Soutenir la réussite scolaire des élèves
          </h1>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
            L’accompagnement JeMentore repose avant tout sur l’engagement bénévole des mentors. Vos dons restent entièrement facultatifs et servent à fournir des supports de cours et l’accès numérique aux élèves qui en ont besoin.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Formulaire de promesse de don */}
        <section
          id="faire-un-don"
          className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 scroll-mt-24"
        >
          <div className="space-y-1 pb-4 border-b border-slate-100">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-bold">
              <Heart className="w-3.5 h-3.5" /> Contribuer librement
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#12355B] pt-1">
              Faire une promesse de don
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Après validation de ce formulaire, notre équipe vous transmet par e-mail les modalités pratiques de versement.
            </p>
          </div>

          {pledgeSuccess ? (
            <div className="p-6 rounded-2xl bg-[#0E7C86]/10 border border-[#0E7C86]/25 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#0E7C86] text-white flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-base text-[#12355B]">
                Merci pour votre générosité !
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                Votre promesse de don a bien été enregistrée et transmise à l&apos;équipe. Les modalités pratiques vous seront envoyées par e-mail.
              </p>
              <button
                type="button"
                onClick={() => setPledgeSuccess(false)}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#12355B] text-white font-bold text-xs hover:bg-[#0F2C4D] transition-colors cursor-pointer"
              >
                Faire une autre contribution
              </button>
            </div>
          ) : (
            <form onSubmit={handlePledgeSubmit} noValidate className="space-y-4">
              {pledgeError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-xs font-medium flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-[#F26B4F] shrink-0 mt-0.5" />
                  <span>{pledgeError}</span>
                </div>
              )}

              <div>
                <span className={labelCls}>Montant rapide</span>
                <div className="grid grid-cols-4 gap-2">
                  {PRESET_AMOUNTS.map((amt) => {
                    const active = Number(pledgeForm.amount) === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setPledgeForm({ ...pledgeForm, amount: String(amt) })}
                        className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                            : 'bg-[#F7FAFC] text-[#12355B] border-slate-200 hover:border-[#0E7C86]/50'
                        }`}
                      >
                        {amt} {pledgeForm.currency === 'KMF' ? 'KMF' : '€'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pledge-amount" className={labelCls}>
                    Montant personnalisé *
                  </label>
                  <input
                    id="pledge-amount"
                    type="number"
                    min="5"
                    step="1"
                    required
                    placeholder="50"
                    value={pledgeForm.amount}
                    onChange={(e) => setPledgeForm({ ...pledgeForm, amount: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label htmlFor="pledge-currency" className={labelCls}>
                    Devise *
                  </label>
                  <select
                    id="pledge-currency"
                    value={pledgeForm.currency}
                    onChange={(e) => setPledgeForm({ ...pledgeForm, currency: e.target.value })}
                    className={inputCls}
                  >
                    <option value="EUR">Euro (€)</option>
                    <option value="KMF">Franc comorien (KMF)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="pledge-name" className={labelCls}>
                  Votre nom ou organisme *
                </label>
                <input
                  id="pledge-name"
                  type="text"
                  required
                  placeholder="Ex : Amina Mohamed"
                  value={pledgeForm.donor_name}
                  onChange={(e) => setPledgeForm({ ...pledgeForm, donor_name: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="pledge-email" className={labelCls}>
                  Adresse e-mail de contact *
                </label>
                <input
                  id="pledge-email"
                  type="email"
                  required
                  placeholder="votre@email.com"
                  value={pledgeForm.donor_email}
                  onChange={(e) => setPledgeForm({ ...pledgeForm, donor_email: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="pledge-allocation" className={labelCls}>
                  Affectation souhaitée
                </label>
                <select
                  id="pledge-allocation"
                  value={pledgeForm.allocation}
                  onChange={(e) => setPledgeForm({ ...pledgeForm, allocation: e.target.value })}
                  className={inputCls}
                >
                  <option value="Soutien scolaire général">
                    Soutien scolaire général (selon besoins prioritaires)
                  </option>
                  <option value="Connectivité 4G élèves">
                    Connectivité 4G &amp; accès numérique pour les élèves
                  </option>
                  <option value="Manuels & Livrets scolaires">
                    Manuels scolaires &amp; impressions de supports
                  </option>
                  <option value="Formation des bénévoles">
                    Formation des bénévoles &amp; encadrement
                  </option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  id="anonymousCheck"
                  checked={pledgeForm.is_anonymous}
                  onChange={(e) => setPledgeForm({ ...pledgeForm, is_anonymous: e.target.checked })}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0E7C86] focus:ring-[#0E7C86]"
                />
                <span className="text-xs text-slate-600 leading-snug">
                  Je souhaite rester anonyme.
                </span>
              </label>

              <button
                type="submit"
                disabled={pledgeSubmitting}
                className="jm-btn-shine w-full py-3.5 px-6 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] disabled:opacity-50 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {pledgeSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Enregistrement…</span>
                  </>
                ) : (
                  <>
                    <Heart className="w-4 h-4" />
                    <span>Confirmer ma promesse de don</span>
                  </>
                )}
              </button>
            </form>
          )}
        </section>

        {/* Colonne informative centrée sur l'action pédagogique */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="font-display text-lg font-bold text-[#12355B]">
              À quoi sert votre soutien ?
            </h3>
            <ul className="space-y-3.5 text-xs sm:text-sm text-slate-600">
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <strong className="text-[#12355B] block">Supports &amp; manuels scolaires</strong>
                  Impression de fiches d’exercices, cahiers et annales d’examens pour les élèves.
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center shrink-0">
                  <Wifi className="w-4 h-4" />
                </div>
                <div>
                  <strong className="text-[#12355B] block">Accès aux séances à distance</strong>
                  Aide ponctuelle à la connectivité pour les séances de tutorat entre diaspora et îles.
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <strong className="text-[#12355B] block">100 % gratuit pour les familles</strong>
                  Aucun frais demandé aux parents ni aux élèves accompagnés.
                </div>
              </li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h3 className="font-display text-base font-bold text-[#12355B]">
              Vous préférez donner de votre temps ?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Une heure par semaine auprès d’un collégien ou lycéen a un impact direct sur sa réussite scolaire.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/devenir-benevole"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs font-bold transition-colors"
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>Devenir bénévole</span>
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 hover:bg-slate-50 text-[#12355B] text-xs font-bold transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Nous contacter</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
