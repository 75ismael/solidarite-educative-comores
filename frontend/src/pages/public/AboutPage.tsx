import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  HeartHandshake,
  ShieldCheck,
  BookOpen,
  Users,
  Sparkles,
  CheckCircle2,
  MapPin,
  FileText,
  ArrowRight,
  Lock,
  MessageSquare,
} from 'lucide-react';
export const AboutPage: React.FC = () => {
  useEffect(() => {
    document.title = 'À propos – JeMentore, soutien scolaire solidaire France–Comores';
  }, []);

  const values = [
    {
      icon: <HeartHandshake className="w-6 h-6 text-[#0E7C86]" />,
      title: 'Gratuité',
      description: 'Un accompagnement scolaire 100 % gratuit pour toutes les familles, sans condition de ressources.',
    },
    {
      icon: <Users className="w-6 h-6 text-[#0E7C86]" />,
      title: 'Solidarité',
      description: 'Des mentors bénévoles engagés entre la France et les Comores pour partager leurs savoirs.',
    },
    {
      icon: <ShieldCheck className="w-6 h-6 text-[#0E7C86]" />,
      title: 'Sécurité',
      description: 'Protection des mineurs au cœur du dispositif : vérification des bénévoles et suivi encadré.',
    },
    {
      icon: <Sparkles className="w-6 h-6 text-[#0E7C86]" />,
      title: 'Réussite',
      description: 'Redonner confiance à chaque élève grâce à un suivi régulier, bienveillant et structuré.',
    },
  ];

  const steps = [
    {
      step: '1',
      title: 'Demande de soutien',
      description: 'La famille formule son besoin (matière, niveau, disponibilités) avec consentement parental.',
    },
    {
      step: '2',
      title: 'Mise en relation',
      description: "L'équipe de coordination vérifie le dossier et associe l'élève à un mentor bénévole validé.",
    },
    {
      step: '3',
      title: 'Séances de mentorat',
      description: 'Les séances ont lieu en ligne ou en présentiel selon les disponibilités du binôme.',
    },
    {
      step: '4',
      title: 'Suivi continu',
      description: 'Un carnet de liaison trace la progression, avec des dossiers anonymisés et un suivi attentif.',
    },
  ];

  const team = [
    { name: 'Coordination pédagogique', role: 'Suivi des élèves & binômes', bio: 'Accompagne les familles et veille au bon déroulement des séances.' },
    { name: 'Référent protection des mineurs', role: 'Sécurité & charte éthique', bio: 'Supervise la vérification des bénévoles et le canal de signalement.' },
    { name: 'Équipe technique', role: 'Plateforme & confidentialité', bio: 'Garantit la fiabilité de la plateforme et la protection des données.' },
  ];

  return (
    <div className="bg-[#F6F8FB] min-h-screen text-[#14365D]">
      {/* 4.2 Bandeau d'introduction */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E6F4F5] text-[#0E7C86] text-xs font-extrabold uppercase tracking-wider">
              Soutien scolaire solidaire France–Comores
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#14365D] leading-tight">
              À propos de <span className="text-[#D9482B]">JeMentore</span>
            </h1>
            <p className="text-base sm:text-lg text-[#14365D]/85 leading-relaxed">
              JeMentore est une plateforme associative de mentorat et de soutien scolaire gratuit,
              reliant des bénévoles engagés à des élèves en France et aux Comores.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                to="/demander-soutien"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#D9482B] hover:bg-[#B83B22] text-white font-bold text-base transition-colors"
              >
                Demander un soutien
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/devenir-benevole"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border-2 border-[#14365D] text-[#14365D] hover:bg-[#14365D] hover:text-white font-bold text-base transition-colors"
              >
                Devenir mentor
              </Link>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden shadow-md border border-slate-200 bg-slate-100">
            <img
              src="/images/mentors-community.jpg"
              alt="Séance d'accompagnement scolaire solidaire JeMentore"
              className="w-full h-72 sm:h-80 object-cover"
            />
          </div>
        </div>
      </section>

      {/* 4.3 Notre histoire */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-4">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14365D]">
            Notre <span className="text-[#D9482B]">histoire</span>
          </h2>
          <p className="text-base text-[#14365D]/85 leading-relaxed max-w-3xl">
            JeMentore est née d'un constat simple : de nombreux élèves manquent d'un accompagnement
            régulier pour réussir leur parcours scolaire, alors que des étudiants, enseignants et
            professionnels souhaitent donner de leur temps à distance ou sur place.
          </p>
          <p className="text-base text-[#14365D]/85 leading-relaxed max-w-3xl">
            En créant un pont solidaire entre la France et les Comores, l'association structure
            chaque mise en relation avec un cadre clair, gratuit et sécurisé pour les familles.
          </p>
        </div>
      </section>

      {/* 4.4 Notre mission et nos valeurs */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 lg:pb-16 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14365D]">
            Notre mission et nos <span className="text-[#D9482B]">valeurs</span>
          </h2>
          <p className="text-base text-[#14365D]/80 leading-relaxed">
            Offrir à chaque élève un accompagnement scolaire gratuit, humain et encadré.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {values.map((v) => (
            <div key={v.title} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#E6F4F5] flex items-center justify-center">
                {v.icon}
              </div>
              <h3 className="text-lg font-extrabold text-[#14365D]">{v.title}</h3>
              <p className="text-sm text-[#14365D]/80 leading-relaxed">{v.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4.5 Comment nous travaillons */}
      <section className="bg-white border-y border-slate-200 py-12 lg:py-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14365D]">
              Comment nous <span className="text-[#D9482B]">travaillons</span>
            </h2>
            <p className="text-base text-[#14365D]/80 leading-relaxed">
              Un parcours en 4 étapes encadré par notre équipe de coordination.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {steps.map((s) => (
              <div key={s.step} className="bg-[#F6F8FB] rounded-2xl border border-slate-200 p-6 space-y-3">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#14365D] text-white font-extrabold text-sm">
                  {s.step}
                </span>
                <h3 className="text-lg font-extrabold text-[#14365D]">{s.title}</h3>
                <p className="text-sm text-[#14365D]/80 leading-relaxed">{s.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4.6 Protection des mineurs */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="bg-white rounded-2xl border-2 border-[#0E7C86]/30 p-6 sm:p-10 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E6F4F5] flex items-center justify-center shrink-0">
              <Lock className="w-6 h-6 text-[#0E7C86]" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14365D]">
                Protection des <span className="text-[#D9482B]">mineurs</span>
              </h2>
              <p className="text-base text-[#14365D]/85 leading-relaxed">
                La sécurité des élèves est notre priorité absolue. Chaque bénévole est vérifié par
                l'équipe avant toute mise en relation et signe notre charte éthique.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#14365D]/85">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#0E7C86] shrink-0" />
              <span>Vérification manuelle des dossiers bénévoles</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#0E7C86] shrink-0" />
              <span>Consentement parental obligatoire et daté</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#0E7C86] shrink-0" />
              <span>Dossiers élèves anonymisés par défaut</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#0E7C86] shrink-0" />
              <span>Canal de signalement confidentiel dédié</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/charte-ethique"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#14365D] text-[#14365D] hover:bg-slate-50 font-bold text-sm"
            >
              <FileText className="w-4 h-4" />
              Consulter la charte éthique
            </Link>
            <Link
              to="/signalement"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#14365D] hover:bg-[#0B223B] text-white font-bold text-sm"
            >
              <MessageSquare className="w-4 h-4" />
              Effectuer un signalement confidentiel
            </Link>
          </div>
        </div>
      </section>

      {/* 4.7 L'équipe & 4.8 Zone d'action & 4.9 Transparence */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 lg:pb-16 space-y-10">
        <div className="space-y-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14365D]">
            L'<span className="text-[#D9482B]">équipe</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {team.map((member) => (
              <div key={member.name} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#FEF0EC] text-[#D9482B] flex items-center justify-center font-extrabold text-lg">
                  {member.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#14365D]">{member.name}</h3>
                  <p className="text-xs font-bold text-[#0E7C86] uppercase tracking-wide">{member.role}</p>
                </div>
                <p className="text-sm text-[#14365D]/80 leading-relaxed">{member.bio}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#0E7C86] font-extrabold text-sm uppercase tracking-wide">
              <MapPin className="w-4 h-4" />
              Zone d'action
            </div>
            <h3 className="text-xl font-extrabold text-[#14365D]">France et Comores</h3>
            <p className="text-sm text-[#14365D]/80 leading-relaxed">
              Accompagnement à distance et actions locales en France et aux Comores (dont Ngazidja).
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#0E7C86] font-extrabold text-sm uppercase tracking-wide">
              <BookOpen className="w-4 h-4" />
              Transparence
            </div>
            <h3 className="text-xl font-extrabold text-[#14365D]">Gouvernance &amp; informations</h3>
            <p className="text-sm text-[#14365D]/80 leading-relaxed">
              Consultez nos engagements, notre politique de confidentialité et nos bilans d'activité.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/transparence" className="text-sm font-bold text-[#0E7C86] hover:underline">
                Page transparence
              </Link>
              <Link to="/rapport-impact" className="text-sm font-bold text-[#0E7C86] hover:underline">
                Rapport d'impact
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4.11 Appel à l'action final */}
      <section className="bg-[#14365D] text-white py-12 lg:py-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold">
            Envie de nous rejoindre ?
          </h2>
          <p className="text-base text-slate-200 max-w-xl mx-auto">
            Que vous souhaitiez accompagner un élève, demander du soutien ou soutenir notre action,
            chaque geste compte.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/devenir-benevole"
              className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#D9482B] hover:bg-[#B83B22] text-white font-bold text-base transition-colors"
            >
              Devenir mentor
            </Link>
            <Link
              to="/demander-soutien"
              className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-full bg-white text-[#14365D] hover:bg-slate-100 font-bold text-base transition-colors"
            >
              Demander un soutien
            </Link>
            <Link
              to="/transparence"
              className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-full border border-white/40 text-white hover:bg-white/10 font-bold text-base transition-colors"
            >
              Faire un don
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
