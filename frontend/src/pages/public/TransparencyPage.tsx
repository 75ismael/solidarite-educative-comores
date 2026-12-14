import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, formatApiError } from '../../api/client';
import { TransparencyData } from '../../types';
import { Reveal } from '../../components/Reveal';
import {
  TrendingUp,
  ShieldCheck,
  Heart,
  CheckCircle2,
  AlertCircle,
  Wallet,
  Receipt,
  PiggyBank,
  ArrowDown,
  FileBarChart2,
  Mail,
} from 'lucide-react';

const PRESET_AMOUNTS = [10, 20, 50, 100];

const labelCls = 'block text-xs sm:text-sm font-semibold text-[#12355B] mb-1.5';
const inputCls = (hasError?: boolean) =>
  `w-full text-sm px-4 py-3 rounded-xl bg-white text-[#12355B] placeholder-slate-400 border transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-[#F26B4F] focus:border-[#F26B4F] focus:ring-[#F26B4F]/20'
      : 'border-slate-200 focus:border-[#0E7C86] focus:ring-[#0E7C86]/20'
  }`;

export const TransparencyPage: React.FC = () => {
  const [data, setData] = useState<TransparencyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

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

  useEffect(() => {
    apiClient
      .get<TransparencyData>('/finance/transparency/')
      .then((res) => {
        setData(res.data);
      })
      .catch(() => {
        setLoadError('Les chiffres financiers ne sont pas encore disponibles en ligne.');
      })
      .finally(() => {
        setLoading(false);
        if (window.location.hash === '#faire-un-don') {
          setTimeout(() => {
            const el = document.getElementById('faire-un-don');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 150);
        }
      });
  }, []);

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
        status: 'PLEDGED',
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

  const totalReceived = data?.total_donations_received_eur ?? 0;
  const totalExpenses = data?.total_expenses_eur ?? 0;
  const balance = data?.balance_eur ?? 0;

  return (
    <div className="bg-[#F7FAFC] pb-16">
      {/* 1. En-tête JeMentore avec filigrane sur le côté droit uniquement */}
      <section className="relative bg-[#12355B] text-white overflow-hidden">
        <div className="absolute inset-0 pointer-events-none jm-dot-grid opacity-30" aria-hidden="true" />
        <img
          src="/logo-icon.png"
          alt=""
          aria-hidden="true"
          className="hidden md:block absolute -right-14 top-1/2 -translate-y-1/2 w-72 h-72 opacity-[0.07] brightness-0 invert pointer-events-none select-none jm-watermark-drift"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-12 space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#FFB627]">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Transparence financière &amp; traçabilité</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight max-w-3xl">
            Comptes publics et dons solidaires
          </h1>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
            Chaque don et chaque dépense engagée pour le tutorat des élèves sont documentés, justifiés et consultables librement. Vous pouvez également enregistrer une promesse de don ci-dessous.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#faire-un-don"
              className="jm-btn-shine inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-sm shadow-md transition-all"
            >
              <Heart className="w-4 h-4" />
              <span>Faire une promesse de don</span>
              <ArrowDown className="w-4 h-4" />
            </a>
            <Link
              to="/rapport-impact"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm transition-colors"
            >
              <FileBarChart2 className="w-4 h-4 text-[#FFB627]" />
              <span>Rapport d’impact</span>
            </Link>
          </div>
        </div>

        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-10 relative z-10">
        {loadError && (
          <div className="p-4 rounded-2xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-xs sm:text-sm flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#F26B4F] shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {/* 2. Chiffres financiers */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl p-6 border border-slate-200 h-32 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <Reveal delay={0}>
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Dons collectés
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center">
                    <Wallet className="w-4 h-4" />
                  </div>
                </div>
                <div className="font-display text-3xl font-bold text-[#12355B]">
                  {totalReceived.toLocaleString('fr-FR')} €
                </div>
                <p className="text-xs text-slate-600">
                  Contributions reçues et affectées aux actions éducatives.
                </p>
              </div>
            </Reveal>

            <Reveal delay={80}>
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Dépenses justifiées
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#F26B4F]/15 text-[#F26B4F] flex items-center justify-center">
                    <Receipt className="w-4 h-4" />
                  </div>
                </div>
                <div className="font-display text-3xl font-bold text-[#12355B]">
                  {totalExpenses.toLocaleString('fr-FR')} €
                </div>
                <p className="text-xs text-slate-600">
                  Opérations vérifiées avec pièces justificatives.
                </p>
              </div>
            </Reveal>

            <Reveal delay={160}>
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Solde disponible
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center">
                    <PiggyBank className="w-4 h-4" />
                  </div>
                </div>
                <div className="font-display text-3xl font-bold text-[#0E7C86]">
                  {balance.toLocaleString('fr-FR')} €
                </div>
                <p className="text-xs text-slate-600">
                  Fonds mobilisables pour le programme d’accompagnement.
                </p>
              </div>
            </Reveal>
          </div>
        )}

        {/* 3. Campagne Active */}
        {data?.active_campaign && (
          <Reveal>
            <section className="relative overflow-hidden bg-[#12355B] rounded-3xl text-white p-6 sm:p-8 shadow-md space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold text-[#FFB627] uppercase tracking-wider">
                    Campagne en cours
                  </span>
                  <h2 className="font-display text-xl sm:text-2xl font-bold mt-1">
                    {data.active_campaign.title}
                  </h2>
                </div>
                <div className="sm:text-right">
                  <span className="font-display text-2xl sm:text-3xl font-bold text-[#FFB627]">
                    {data.active_campaign.current_amount_eur.toLocaleString('fr-FR')} €
                  </span>
                  <span className="text-xs text-slate-300 block">
                    sur {data.active_campaign.target_amount_eur.toLocaleString('fr-FR')} € visés
                  </span>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-3xl">
                {data.active_campaign.description}
              </p>

              <div className="space-y-1.5 pt-1">
                <div className="w-full bg-white/10 rounded-full h-3 overflow-hidden p-0.5 border border-white/15">
                  <div
                    className="bg-[#FFB627] h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.max(0, data.active_campaign.progress_percentage))}%`,
                    }}
                  />
                </div>
                <div className="text-right text-xs text-[#FFB627] font-bold">
                  {data.active_campaign.progress_percentage}% atteint
                </div>
              </div>
            </section>
          </Reveal>
        )}

        {/* 4. Formulaire Don (#faire-un-don) + Ventilation des dépenses */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Formulaire de Promesse de Don (mis en avant sur #faire-un-don) */}
          <section
            id="faire-un-don"
            className="lg:col-span-6 bg-white rounded-3xl border-2 border-[#0E7C86]/30 p-6 sm:p-8 shadow-sm space-y-6 scroll-mt-24"
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-bold">
                  <Heart className="w-3.5 h-3.5" /> Soutenir l’action
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#12355B] pt-1">
                  Faire une promesse de don
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  100 % des contributions sont tracées et dédiées aux outils pédagogiques et à la connectivité des élèves.
                </p>
              </div>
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
                  Votre promesse de don a bien été transmise au responsable financier. Les modalités de versement vous seront communiquées par e-mail.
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
                    className={inputCls(false)}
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
                    className={inputCls(false)}
                  >
                    <option value="EUR">Euro (€)</option>
                    <option value="KMF">Franc comorien (KMF)</option>
                  </select>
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
                    className={inputCls(false)}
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
                    className={inputCls(false)}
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
                    className={inputCls(false)}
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
                    Je souhaite rester anonyme (facultatif — mon nom n’apparaîtra pas publiquement).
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

          {/* Ventilation des Dépenses */}
          <section className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#12355B]/10 text-[#12355B] text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C86]" /> Répartition des ressources
              </span>
              <h2 className="font-display text-xl font-bold text-[#12355B] mt-2">
                Ventilation des dépenses par catégorie
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Détail des frais réels engagés pour accompagner les élèves.
              </p>
            </div>

            {data?.categories_breakdown && data.categories_breakdown.length > 0 ? (
              <div className="space-y-4">
                {data.categories_breakdown.map((c) => (
                  <div key={c.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                      <span className="text-[#12355B]">{c.label}</span>
                      <span className="text-[#0A6B74] font-bold">
                        {c.amount_eur.toLocaleString('fr-FR')} € ({c.percentage}%)
                      </span>
                    </div>
                    <div className="w-full bg-[#F7FAFC] rounded-full h-2.5 overflow-hidden border border-slate-100">
                      <div
                        className="bg-[#0E7C86] h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, c.percentage))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#F7FAFC] border border-slate-200 p-6 text-center space-y-2">
                <p className="text-sm font-semibold text-[#12355B]">
                  Aucune dépense enregistrée pour cette période
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Les catégories apparaîtront automatiquement dès validation des premières opérations comptables.
                </p>
              </div>
            )}

            <div className="rounded-2xl bg-[#F7FAFC] border border-slate-200 p-4 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-700 leading-relaxed">
                <strong className="text-[#12355B] block">Une question sur un don ou un reçu ?</strong>
                Écrivez à notre équipe via le formulaire dédié.
              </div>
              <Link
                to="/contact"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-bold shrink-0 transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Contact</span>
              </Link>
            </div>
          </section>
        </div>

        {/* 5. Journal Public des Dépenses */}
        <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-slate-200">
            <h2 className="font-display font-bold text-[#12355B] text-lg">
              Journal public des dépenses vérifiées
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Chaque opération fait l’objet d’un justificatif comptable conservé par l’association.
            </p>
          </div>

          {data?.recent_expenses && data.recent_expenses.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F7FAFC] text-[#12355B] uppercase text-[11px] font-bold tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-5">Date</th>
                    <th className="py-3.5 px-5">Objet de la dépense</th>
                    <th className="py-3.5 px-5">Catégorie</th>
                    <th className="py-3.5 px-5">Réf. Justificatif</th>
                    <th className="py-3.5 px-5 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {data.recent_expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-[#F7FAFC] transition-colors">
                      <td className="py-3.5 px-5 whitespace-nowrap text-slate-500">{exp.spent_at}</td>
                      <td className="py-3.5 px-5 font-semibold text-[#12355B]">{exp.title}</td>
                      <td className="py-3.5 px-5">
                        <span className="px-2.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-semibold">
                          {exp.category_display}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-slate-500 font-mono text-xs">
                        {exp.receipt_reference || 'Vérifié'}
                      </td>
                      <td className="py-3.5 px-5 text-right font-bold text-[#12355B]">
                        {parseFloat(exp.amount_eur).toLocaleString('fr-FR')} €
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs sm:text-sm text-slate-600">
              Aucune dépense récente publiée pour le moment.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
