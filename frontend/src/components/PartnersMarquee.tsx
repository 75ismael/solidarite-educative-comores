import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2 } from 'lucide-react';
import { Partner } from '../types';
import { Reveal } from './Reveal';

interface PartnersMarqueeProps {
  partners: Partner[];
  title?: string;
  subtitle?: string;
  bgClassName?: string;
  fadeFromClassName?: string;
}

export const PartnersMarquee: React.FC<PartnersMarqueeProps> = ({
  partners,
  title = 'Nos partenaires',
  subtitle = "Institutions publiques, universités, associations et entreprises mécènes qui soutiennent l'accompagnement scolaire.",
  bgClassName = 'bg-white',
  fadeFromClassName = 'from-white',
}) => {
  const baseMarqueePartners =
    partners.length > 0
      ? Array.from(
          { length: Math.max(partners.length, 6) },
          (_, idx) => partners[idx % partners.length]
        )
      : [];
  const marqueePartners = [...baseMarqueePartners, ...baseMarqueePartners];

  return (
    <section className={`${bgClassName} py-16 sm:py-20 space-y-10 overflow-hidden`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-bold uppercase tracking-wider">
              <Building2 className="w-3.5 h-3.5" /> Écosystème &amp; Partenariats
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#12355B]">
              {title}
            </h2>
            <div className="inline-flex items-center justify-center gap-1.5" aria-hidden="true">
              <span className="w-5 h-1.5 rounded-full bg-[#12355B]" />
              <span className="w-5 h-1.5 rounded-full bg-[#0E7C86]" />
              <span className="w-5 h-1.5 rounded-full bg-[#FFB627]" />
              <span className="w-5 h-1.5 rounded-full bg-[#F26B4F]" />
            </div>
            <p className="text-sm sm:text-base text-slate-600">
              {subtitle}
            </p>
          </div>
        </Reveal>
      </div>

      {marqueePartners.length > 0 ? (
        <div className="relative w-full jm-marquee-wrap">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-28 bg-gradient-to-r ${fadeFromClassName} to-transparent z-10`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-28 bg-gradient-to-l ${fadeFromClassName} to-transparent z-10`}
          />

          <div className="jm-marquee-track items-center gap-6 py-2">
            {marqueePartners.map((p, idx) => {
              const content = (
                <div className="flex items-center gap-3.5 px-6 py-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 hover:border-[#0E7C86] hover:bg-white shadow-2xs hover:shadow-md transition-all min-w-[240px] sm:min-w-[270px] shrink-0">
                  {p.logo_url ? (
                    <img
                      src={p.logo_url}
                      alt={p.name}
                      className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
                      <Building2 className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-[#12355B] truncate">
                      {p.name}
                    </div>
                    <div className="text-[11px] font-medium text-[#0A6B74] truncate">
                      {p.category_display || p.category}
                    </div>
                  </div>
                </div>
              );

              return p.website_url ? (
                <a
                  key={`${p.id}-${idx}`}
                  href={p.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={p.name}
                  className="block shrink-0"
                >
                  {content}
                </a>
              ) : (
                <div key={`${p.id}-${idx}`} className="shrink-0">
                  {content}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center text-sm text-slate-600">
          Rejoignez le réseau des partenaires solidaires JeMentore pour soutenir les élèves aux Comores.
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <Link
          to="/contact"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full border-2 border-[#0E7C86] text-[#0A6B74] hover:bg-[#0E7C86] hover:text-white font-bold text-xs sm:text-sm transition-colors"
        >
          <span>Proposer un partenariat</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
};
