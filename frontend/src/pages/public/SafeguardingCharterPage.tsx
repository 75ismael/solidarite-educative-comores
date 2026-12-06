import React from 'react';
import { Link } from 'react-router-dom';
import { Reveal } from '../../components/Reveal';
import {
  ShieldCheck,
  ShieldAlert,
  BookOpen,
  ArrowRight,
  Lock,
  Users,
  HeartHandshake,
  Mail,
} from 'lucide-react';

const CHARTER_ARTICLES = [
  {
    num: 1,
    title: 'Consentement parental et transparence envers les familles',
    body: "Aucun accompagnement d'un élève mineur ne peut débuter sans l'accord préalable, éclairé et documenté de son parent ou représentant légal. Les familles sont systématiquement informées des jours, horaires et modalités des séances, et disposent d'un accès permanent aux comptes rendus rédigés par les bénévoles.",
  },
  {
    num: 2,
    title: "Canaux d'échange encadrés et respect de la vie privée",
    body: "Les séances à distance doivent se dérouler exclusivement via les canaux convenus avec les parents (téléphone, WhatsApp sous supervision familiale). Il est formellement interdit d'utiliser des canaux de messagerie éphémères ou d'encourager des communications privées non éducatives.",
  },
  {
    num: 3,
    title: 'Interdiction absolue de rencontres isolées non déclarées',
    body: "Pour les séances en présentiel aux Comores, les rencontres doivent avoir lieu au domicile familial en présence d'un adulte, ou dans un lieu public autorisé (établissement scolaire partenaire, bibliothèque). Les rencontres individuelles dans un cadre isolé non validé par la coordination sont strictement interdites.",
  },
  {
    num: 4,
    title: 'Attitude bienveillante et posture pédagogique digne',
    body: "Le bénévole adopte en toute circonstance une posture patiente, encourageante et respectueuse. Tout propos dégradant, humiliant, sexiste, discriminatoire ou violent entraîne la suspension immédiate du binôme et l'exclusion définitive de la plateforme.",
  },
  {
    num: 5,
    title: 'Anonymisation stricte et protection des données',
    body: "Les données d'identité des mineurs sont masquées au public par un code anonymisé (ex : ELV-XXXX). Aucune photo, nom de famille complet ou coordonnée de mineur ne peut être publiée sur les réseaux sociaux ou transmise à des tiers sans autorisation écrite préalable.",
  },
  {
    num: 6,
    title: "Devoir d'alerte et canal confidentiel de signalement",
    body: "Toute personne (bénévole, parent, élève, coordinateur) témoin ou informée d'une situation inquiétante concernant la sécurité, la santé ou le bien-être d'un élève a l'obligation morale et déontologique d'en informer immédiatement le Référent Protection via le canal confidentiel dédié.",
  },
];

export const SafeguardingCharterPage: React.FC = () => {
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

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-12 space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#FFB627]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Document de référence officiel &bull; JeMentore</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
            Charte éthique et de protection des mineurs
          </h1>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
            Adoptée par l’association et obligatoire pour l’ensemble des bénévoles, coordinateurs et intervenants auprès d’élèves mineurs aux Comores et en France.
          </p>

          {/* Repères clés */}
          <div className="flex flex-wrap gap-2.5 pt-1 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-slate-100 font-semibold">
              <Users className="w-3.5 h-3.5 text-[#FFB627]" />
              Accord parental obligatoire
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-slate-100 font-semibold">
              <Lock className="w-3.5 h-3.5 text-[#FFB627]" />
              Codes anonymisés (ELV-XXXX)
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-slate-100 font-semibold">
              <ShieldAlert className="w-3.5 h-3.5 text-[#F26B4F]" />
              Tolérance zéro &amp; alerte prioritaire
            </span>
          </div>
        </div>

        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      {/* 2. Corps de la charte */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8 relative z-10">
        {/* Préambule */}
        <Reveal>
          <section className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                Préambule &amp; engagement de l’association
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              L’accompagnement scolaire solidaire a pour vocation exclusive la réussite éducative, l’épanouissement intellectuel et la prise de confiance des élèves. La protection des mineurs contre toute forme d’abus, de négligence, de discrimination ou de harcèlement constitue la priorité absolue et non négociable de notre dispositif.
            </p>
          </section>
        </Reveal>

        {/* Les 6 articles */}
        <section aria-label="Articles de la charte" className="space-y-4">
          {CHARTER_ARTICLES.map((article, idx) => (
            <Reveal key={article.num} delay={idx * 45}>
              <article className="bg-white rounded-3xl border border-slate-200 hover:border-[#0E7C86]/50 p-6 sm:p-7 shadow-sm transition-colors space-y-3">
                <div className="flex items-start sm:items-center gap-3.5">
                  <span className="w-8 h-8 rounded-xl bg-[#12355B] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                    {article.num}
                  </span>
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#12355B]">
                    Article {article.num} — {article.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed sm:pl-11">
                  {article.body}
                </p>
              </article>
            </Reveal>
          ))}
        </section>

        {/* Encadré d'action signalement */}
        <Reveal>
          <section className="rounded-3xl bg-[#FFF4F1] border border-[#F26B4F]/45 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-xs">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-[#F26B4F]/15 text-[#D95338] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display font-bold text-base sm:text-lg text-[#12355B]">
                  Besoin de signaler une situation préoccupante ?
                </h2>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  Les membres connectés peuvent déposer un signalement confidentiel traité directement par le Responsable de la protection des mineurs.
                </p>
              </div>
            </div>

            <Link
              to="/signalement-protection"
              className="jm-btn-shine shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#F26B4F] hover:bg-[#D95338] text-white font-bold text-xs sm:text-sm shadow-md transition-all"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Signaler une situation</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </section>
        </Reveal>

        {/* Liens complémentaires */}
        <aside className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-sm sm:text-base text-[#12355B]">
                Pour aller plus loin
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Consultez nos comptes transparents ou écrivez à la coordination pour toute question.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              to="/transparence"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 text-xs font-bold transition-colors"
            >
              <span>Transparence &amp; dons</span>
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-bold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Nous contacter</span>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
};
