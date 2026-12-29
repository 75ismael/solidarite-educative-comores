import React, { useEffect, useState, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient, extractResults } from '../../api/client';
import { PublicMission, Subject } from '../../types';
import { Reveal } from '../../components/Reveal';
import { useAuth } from '../../context/AuthContext';
import { MissionApplyConfirmModal } from '../../components/MissionApplyConfirmModal';
import {
  HeartHandshake,
  MapPin,
  Clock,
  Search,
  BookOpen,
  ChevronDown,
  X,
  Check,
  CheckCircle2,
  Building2,
  Laptop,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';

// Missions initiales de démonstration au format CMS
const INITIAL_DEMO_MISSIONS: PublicMission[] = [
  {
    id: 1,
    title: 'Je suis étudiant et je réalise du tutorat en collège 2h/semaine',
    published_by: 'Ebru B., Ayoub B.',
    organization_name: 'ZUPdeCO & Solidarité Éducative',
    organization_description:
      "Créée pour lutter contre les inégalités scolaires à travers des programmes d'accompagnement en ligne et en présentiel dans les établissements scolaires partenaires. L'association défend l'idée que nous ne pourrons pas résoudre les inégalités sociales sans résoudre les inégalités scolaires.\n\nChaque année, de nombreux jeunes ont besoin d'un coup de pouce décisif : un bénévole accompagne dans la durée, 1h ou 2h par semaine, un élève jusqu'à l'amélioration de ses résultats. Le bénévole aide l'élève à faire ses devoirs, solidifier ses bases, reprendre confiance en lui et lui ouvre le champ des possibles.",
    activity_type: 'Soutien scolaire & Tutorat',
    target_public: 'Collégiens (6e à 3e - Préparation Brevet)',
    subject: 1,
    subject_name: 'Français & Méthodologie',
    school_level: 'Collège (6e à 3e)',
    island: 'Grande Comore (Ngazidja)',
    city: 'Moroni, Iconi, Mitsamiouli',
    intervention_zone_details:
      'Moroni : Collège Moroni Sud • Iconi : Collège Communal • Mitsamiouli : Collège Rural • Antenne numérique Comores-France',
    format: 'EITHER',
    format_display: 'Sur le terrain ou à distance',
    prerequisites:
      'Offre ouverte aux étudiants, enseignants et professionnels diplômés du supérieur. Aisance dans les notions fondamentales du collège et pédagogie bienveillante.',
    description:
      "Accompagnement hebdomadaire d'élèves de collège pour consolider la lecture, l'expression écrite et la méthodologie de révision.",
    presentation_full: `Bonjour,
Tout d'abord nous vous remercions de prendre ce temps pour nous lire :)

L'association recherche des bénévoles engagés pour intégrer le programme d'accompagnement dans les collèges partenaires. Nous proposons d'intervenir, selon vos disponibilités, à travers un rendez-vous hebdomadaire de 1h à 2h/semaine pour accompagner un élève ou un petit groupe de la 6e à la 3e dans leur réussite (et l'obtention du Brevet !).

Qu'est-ce que cette fameuse réussite ?
Pour notre équipe, c'est réduire les inégalités scolaires en agissant sur la motivation, la méthodologie développée par vos élèves et la régularité de vos rendez-vous ! Les bénéfices sont multiples : de meilleurs acquis, des progrès académiques et du soutien au sein même de leur établissement quand il n'y en a pas à la maison.

Pour nos bénévoles, les compétences développées sont valorisables dans le monde professionnel et l'expérience immersive restera gravée comme un formidable marqueur social.`,
    steps_to_join: `Rassurez-vous, notre superbe équipe organise une réunion d'information pour répondre aux questions avant engagement.
Une rapide formation sera dispensée pour perfectionner votre accompagnement avant la mission.
Enfin, nous aidons nos bénévoles dans leur démarche de professionnalisation tout au long de l'année.`,
    practical_details: `Vous n'êtes pas seuls ! Notre équipe vous accueille dans l'établissement que vous avez choisi, suit votre accompagnement de manière bienveillante et partage des bonnes pratiques grâce à vos retours. Nous sommes à l'écoute et preneurs de temps d'échanges réguliers.
Il n'y a pas d'accompagnement le week-end ni les jours fériés.`,
    benefits:
      'PS : On aime prendre soin de nos bénévoles. Vous recevrez une attestation des compétences transverses développées tout du long de cet engagement bénévole.',
    expected_commitment: '2h par semaine',
    status: 'OPEN',
    status_display: 'Mission ouverte',
    deadline: '2026-11-20',
    created_at: '2026-10-21',
    applications_count: 5,
  },
  {
    id: 2,
    title: 'Accompagnement en Sciences Physiques - Lycée (Terminale C & D)',
    published_by: 'Dr. Nassim M., Équipe Pédagogique',
    organization_name: 'Lycée Saïd Mohamed Cheikh',
    organization_description:
      "Grand établissement d'enseignement secondaire de référence aux Comores, engagé avec Solidarité Éducative pour démocratiser l'accès aux filières scientifiques d'excellence.",
    activity_type: 'Mentorat scientifique intensif',
    target_public: 'Lycéens en Terminale Scientifique (C & D)',
    subject: 2,
    subject_name: 'Physique-Chimie',
    school_level: 'Lycée (Terminale)',
    island: 'Anjouan (Ndzuwani)',
    city: 'Mutsamudu, Domoni',
    intervention_zone_details:
      'Mutsamudu : Campus Lycée Saïd Mohamed Cheikh • Domoni : Salle communale de travail • Visiophonie pour la diaspora',
    format: 'EITHER',
    format_display: 'Sur le terrain ou à distance',
    prerequisites:
      'Étudiants en sciences, élèves-ingénieurs ou professeurs de physique-chimie. Maîtrise du programme de Terminale S.',
    description:
      'Préparation intensive au Baccalauréat scientifique comorien : mécanique newtonienne, circuits électriques, chimie des solutions et optique.',
    presentation_full: `Offrez à un futur bachelier l'accompagnement nécessaire pour décrocher sa mention au Bac et réussir son orientation vers l'enseignement supérieur.

Le tutorat s'articule autour de la reprise des notions de cours difficiles, de l'entraînement sur des annales officielles du baccalauréat et de l'acquisition d'une rigueur de rédaction mathématique et physique.`,
    steps_to_join: `Entretien pédagogique préalable avec le coordinateur scientifique et transmission des sujets d'annales corrigés.
Validation de la charte de protection et mise en relation directe avec l'élève.`,
    practical_details: `Séances de 2h le samedi matin ou créneaux flexibles en semaine en distanciel.
Matériel de travail et fiches de révision mis à disposition.`,
    benefits: 'Attestation de mentorat scientifique officiel reconnue par le réseau des établissements partenaires.',
    expected_commitment: '2h par semaine',
    status: 'OPEN',
    status_display: 'Mission ouverte',
    deadline: '2026-11-15',
    created_at: '2026-10-20',
    applications_count: 2,
  },
  {
    id: 3,
    title: 'Aide aux Devoirs & Découverte de la Lecture - Primaire (CE2 à CM2)',
    published_by: 'Fatima Z., Coordinatrice Primaire',
    organization_name: 'École Primaire Moroni Sud',
    organization_description:
      "École primaire publique accueillant plus de 450 élèves. Partenaire pilote pour le programme de lutte contre le décrochage précoce et l'apprentissage fondamental.",
    activity_type: 'Aide aux devoirs & Éveil',
    target_public: 'Écoliers du primaire (8 à 11 ans)',
    subject: 3,
    subject_name: 'Aide aux devoirs & Méthodologie',
    school_level: 'Primaire (CE2 - CM2)',
    island: 'Grande Comore (Ngazidja)',
    city: 'Moroni',
    intervention_zone_details: 'Moroni Sud : Bibliothèque de quartier Mtsangani et salles d’études encadrées',
    format: 'IN_PERSON',
    format_display: 'Mission sur le terrain',
    prerequisites:
      'Patience, bienveillance, sens de l’écoute et plaisir de transmettre le goût de la lecture aux plus jeunes.',
    description:
      'Aide aux leçons du soir, entraînement à la lecture à voix haute et jeux éducatifs de calcul pour donner confiance aux écoliers.',
    presentation_full: `Aider un enfant à comprendre ses leçons et à lire avec plaisir, c'est lui ouvrir tout son avenir scolaire !

Les séances se déroulent dans une ambiance calme et chaleureuse. Vous suivez un binôme de deux écoliers, vérifiez la compréhension des consignes et célébrez chaque petit progrès.`,
    steps_to_join: `Rencontre avec la directrice d'école et les enseignants pour faire le point sur les besoins des enfants.
Fourniture d'une mallette de jeux pédagogiques et d'histoires jeunesse.`,
    practical_details: `Interventions en fin d'après-midi (16h30 à 18h) les lundis, mardis ou jeudis.
Aucune intervention le week-end.`,
    benefits: 'Attestation de bénévolat éducatif et moments de partage inoubliables avec les enfants.',
    expected_commitment: '1h30 par semaine',
    status: 'OPEN',
    status_display: 'Mission ouverte',
    deadline: '2026-11-30',
    created_at: '2026-10-19',
    applications_count: 4,
  },
  {
    id: 4,
    title: 'Atelier d’Oral & Conversation en Anglais - Collège & Lycée',
    published_by: 'Karim H., Pôle Langues Vivantes',
    organization_name: 'Relais Éducatif de Fomboni',
    organization_description:
      "Antenne associative engagée sur l'île de Mohéli pour l'ouverture linguistique, culturelle et numérique de la jeunesse insulaire.",
    activity_type: 'Atelier de pratique linguistique',
    target_public: 'Élèves de 4ème, 3ème et Seconde',
    subject: 4,
    subject_name: 'Anglais',
    school_level: 'Collège & Lycée',
    island: 'Mohéli (Mwali)',
    city: 'Fomboni',
    intervention_zone_details:
      'Fomboni centre : Médiathèque municipale • Sessions en visio pour les bénévoles de la diaspora',
    format: 'REMOTE',
    format_display: 'Mission à distance',
    prerequisites:
      'Bonne maîtrise de l’anglais parlé (niveau B2/C1 minimum), envie d’animer des échanges vivants et interactifs.',
    description:
      "Pratique orale de l'anglais à travers des dialogues, jeux de rôle et thématiques d'actualité pour débloquer la timidité à l'oral.",
    presentation_full: `L'anglais est souvent source d'appréhension pour les élèves comoriens par manque d'occasions de pratique orale.

À travers ce tutorat bienveillant en visio ou présentiel, vous proposez des conversations guidées sur des thèmes qui passionnent les jeunes : musique, sport, sciences, études et projets d'avenir.`,
    steps_to_join: `Test technique rapide pour les séances en ligne et cadrage des thèmes d'ateliers avec notre référent linguistique.`,
    practical_details: `Créneaux flexibles de 1h le mercredi ou samedi en visio (Google Meet ou WhatsApp Vidéo optimisé basse bande passante).`,
    benefits: 'Valorisation de vos compétences pédagogiques et linguistiques en milieu multiculturel.',
    expected_commitment: '1h par semaine',
    status: 'OPEN',
    status_display: 'Mission ouverte',
    deadline: '2026-12-05',
    created_at: '2026-10-18',
    applications_count: 1,
  },
];

const AVAILABLE_ISLANDS = [
  { key: 'Grande Comore (Ngazidja)', label: 'Grande Comore (Ngazidja)', alias: ['grande comore', 'ngazidja'] },
  { key: 'Anjouan (Ndzuwani)', label: 'Anjouan (Ndzuwani)', alias: ['anjouan', 'ndzuwani'] },
  { key: 'Mohéli (Mwali)', label: 'Mohéli (Mwali)', alias: ['mohéli', 'mwali', 'moheli'] },
  { key: 'France & Diaspora', label: 'France & Diaspora (En ligne)', alias: ['france', 'diaspora', 'en ligne'] },
];

export const PublicMissionsPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [missions, setMissions] = useState<PublicMission[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [appliedMissions, setAppliedMissions] = useState<Record<number, string>>({});
  const [confirmMission, setConfirmMission] = useState<PublicMission | null>(null);

  // Filtres
  const [cityFilter, setCityFilter] = useState('');
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'IN_PERSON' | 'REMOTE'>('ALL');
  const [selectedDomains, setSelectedDomains] = useState<string[]>([]);
  const [selectedIslands, setSelectedIslands] = useState<string[]>([]);
  const [selectedOrgs, setSelectedOrgs] = useState<string[]>([]);
  const [keyword, setKeyword] = useState('');

  // Dropdowns d'ouverture
  const [openDropdown, setOpenDropdown] = useState<'DOMAINS' | 'ISLANDS' | 'ORGS' | null>(null);

  const filterContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterContainerRef.current && !filterContainerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setLoadError(false);
    Promise.all([
      apiClient.get('/pedagogy/subjects/').catch(() => ({ data: [] })),
      apiClient.get('/volunteering/missions/'),
    ])
      .then(([subRes, misRes]) => {
        const apiSubjects = extractResults<Subject>(subRes.data);
        if (apiSubjects.length) setSubjects(apiSubjects);

        const apiMissions = extractResults<PublicMission>(misRes.data);
        setMissions(apiMissions);
      })
      .catch(() => {
        setLoadError(true);
        setMissions([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setAppliedMissions({});
      return;
    }
    apiClient
      .get('/volunteering/applications/')
      .then((res) => {
        const list = extractResults<{
          mission: number;
          status_display?: string;
          status: string;
        }>(res.data);
        const map: Record<number, string> = {};
        list.forEach((app) => {
          map[app.mission] = app.status_display || app.status;
        });
        setAppliedMissions(map);
      })
      .catch(() => {});
  }, [isAuthenticated, user?.id]);

  const handleApplyClick = (mission: PublicMission) => {
    if (!isAuthenticated || !user || !user.email_verified) {
      navigate(`/devenir-benevole?mission=${mission.id}`);
      return;
    }
    if (!user.mentor_profile_completed) {
      navigate(`/configurer-profil?mission=${mission.id}`);
      return;
    }
    setConfirmMission(mission);
  };

  const availableDomains = useMemo(() => {
    const list = new Set<string>();
    subjects.forEach((s) => list.add(s.name));
    missions.forEach((m) => {
      if (m.subject_name) list.add(m.subject_name);
    });
    [
      'Français & Méthodologie',
      'Mathématiques',
      'Physique-Chimie',
      'Anglais',
      'Aide aux devoirs & Méthodologie',
      'Sciences de la Vie et de la Terre',
    ].forEach((d) => list.add(d));
    return Array.from(list);
  }, [subjects, missions]);

  const availableOrgs = useMemo(() => {
    const list = new Set<string>();
    missions.forEach((m) => {
      if (m.organization_name) list.add(m.organization_name);
    });
    list.add('ZUPdeCO & Solidarité Éducative');
    list.add('Solidarité Éducative Comores');
    list.add('Lycée Saïd Mohamed Cheikh');
    list.add('École Primaire Moroni Sud');
    list.add('Relais Éducatif de Fomboni');
    return Array.from(list);
  }, [missions]);

  const filteredMissions = useMemo(() => {
    return missions.filter((m) => {
      if (cityFilter.trim()) {
        const queryCity = cityFilter.toLowerCase().trim();
        const missionCity = (m.city || '').toLowerCase();
        const missionIsland = (m.island || '').toLowerCase();
        const missionZone = (m.intervention_zone_details || '').toLowerCase();
        if (!missionCity.includes(queryCity) && !missionIsland.includes(queryCity) && !missionZone.includes(queryCity)) {
          return false;
        }
      }

      if (formatFilter === 'IN_PERSON') {
        if (m.format !== 'IN_PERSON' && m.format !== 'EITHER') return false;
      } else if (formatFilter === 'REMOTE') {
        if (m.format !== 'REMOTE' && m.format !== 'EITHER') return false;
      }

      if (selectedDomains.length > 0) {
        const subjName = m.subject_name || '';
        const match = selectedDomains.some(
          (d) =>
            subjName.toLowerCase().includes(d.toLowerCase()) ||
            d.toLowerCase().includes(subjName.toLowerCase())
        );
        if (!match) return false;
      }

      if (selectedIslands.length > 0) {
        const missionIslandLower = (m.island || '').toLowerCase();
        const match = selectedIslands.some((islKey) => {
          const item = AVAILABLE_ISLANDS.find((i) => i.key === islKey);
          if (!item) return missionIslandLower.includes(islKey.toLowerCase());
          return item.alias.some((a) => missionIslandLower.includes(a));
        });
        if (!match) return false;
      }

      if (selectedOrgs.length > 0) {
        const org = m.organization_name || 'Solidarité Éducative Comores';
        if (!selectedOrgs.includes(org)) return false;
      }

      if (keyword.trim()) {
        const q = keyword.toLowerCase().trim();
        const matchTitle = m.title.toLowerCase().includes(q);
        const matchDesc = m.description.toLowerCase().includes(q);
        const matchPres = (m.presentation_full || '').toLowerCase().includes(q);
        const matchZone = (m.intervention_zone_details || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchPres && !matchZone) return false;
      }

      return true;
    });
  }, [missions, cityFilter, formatFilter, selectedDomains, selectedIslands, selectedOrgs, keyword]);

  const toggleDomain = (domain: string) => {
    setSelectedDomains((prev) =>
      prev.includes(domain) ? prev.filter((d) => d !== domain) : [...prev, domain]
    );
  };

  const toggleIsland = (islandKey: string) => {
    setSelectedIslands((prev) =>
      prev.includes(islandKey) ? prev.filter((i) => i !== islandKey) : [...prev, islandKey]
    );
  };

  const toggleOrg = (org: string) => {
    setSelectedOrgs((prev) =>
      prev.includes(org) ? prev.filter((o) => o !== org) : [...prev, org]
    );
  };

  const resetAllFilters = () => {
    setCityFilter('');
    setFormatFilter('ALL');
    setSelectedDomains([]);
    setSelectedIslands([]);
    setSelectedOrgs([]);
    setKeyword('');
    setOpenDropdown(null);
  };

  const totalActiveFiltersCount =
    (cityFilter ? 1 : 0) +
    (formatFilter !== 'ALL' ? 1 : 0) +
    selectedDomains.length +
    selectedIslands.length +
    selectedOrgs.length +
    (keyword ? 1 : 0);

  return (
    <div className="space-y-8 pb-16">
      {/* 1. HERO BANNER */}
      <section className="pt-24 sm:pt-28 pb-16 sm:pb-20 px-4 sm:px-6 lg:px-8" style={{ backgroundColor: 'var(--jm-surface-subtle)', borderBottom: '1px solid var(--jm-border)' }}>
        <div className="max-w-6xl mx-auto space-y-3 text-center sm:text-left">
          <p className="jm-hero-enter text-xs font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--jm-accent)' }}>
            Missions d&apos;accompagnement scolaire vérifiées
          </p>

          <h1 className="jm-hero-enter jm-delay-100 font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-[-0.02em]" style={{ color: 'var(--jm-text)' }}>
            Trouver une mission de bénévolat
          </h1>

          <p className="jm-hero-enter jm-delay-200 max-w-3xl text-sm sm:text-base jm-apple-muted leading-relaxed mx-auto sm:mx-0">
            Rejoignez un élève comorien en difficulté. Choisissez votre rythme, votre matière de prédilection,
            votre établissement partenaire ou accompagnez à distance depuis la France et la diaspora.
          </p>
        </div>
      </section>

      {/* 2. BARRE DE RECHERCHE ET DE FILTRES MULTICRITÈRES */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 sm:-mt-12 relative z-30">
        <div
          ref={filterContainerRef}
          className="jm-hero-enter jm-delay-300 jm-apple-card shadow-[var(--jm-shadow-md)] p-3.5 sm:p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
            {/* 1. VILLE */}
            <div className="lg:col-span-3">
              <label
                htmlFor="filter-city"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#12355B]/70 mb-1 pl-1"
              >
                Ville
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#0E7C86] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="filter-city"
                  type="text"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  placeholder="Moroni, Mutsamudu..."
                  className="w-full pl-9 pr-7 py-2.5 text-xs sm:text-sm font-medium bg-[#F7FAFC] hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-xl text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86] transition-all"
                />
                {cityFilter && (
                  <button
                    type="button"
                    onClick={() => setCityFilter('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#12355B] p-0.5 cursor-pointer"
                    title="Effacer la ville"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 2. SUR PLACE / À DISTANCE */}
            <div className="lg:col-span-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#12355B]/70 mb-1 pl-1">
                Sur place / À distance
              </span>
              <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-[11px] sm:text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setFormatFilter('ALL')}
                  className={`flex-1 py-1.5 px-2 rounded-lg transition-all cursor-pointer text-center ${
                    formatFilter === 'ALL'
                      ? 'bg-white text-[#12355B] shadow-xs font-bold'
                      : 'text-slate-600 hover:text-[#12355B]'
                  }`}
                >
                  Tous
                </button>
                <button
                  type="button"
                  onClick={() => setFormatFilter('IN_PERSON')}
                  className={`flex-1 py-1.5 px-2 rounded-lg transition-all cursor-pointer text-center ${
                    formatFilter === 'IN_PERSON'
                      ? 'bg-[#0E7C86] text-white shadow-xs font-bold'
                      : 'text-slate-600 hover:text-[#12355B]'
                  }`}
                >
                  Sur place
                </button>
                <button
                  type="button"
                  onClick={() => setFormatFilter('REMOTE')}
                  className={`flex-1 py-1.5 px-2 rounded-lg transition-all cursor-pointer text-center ${
                    formatFilter === 'REMOTE'
                      ? 'bg-[#12355B] text-white shadow-xs font-bold'
                      : 'text-slate-600 hover:text-[#12355B]'
                  }`}
                >
                  À distance
                </button>
              </div>
            </div>

            {/* 3. DOMAINES */}
            <div className="lg:col-span-2 relative">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#12355B]/70 mb-1 pl-1">
                Domaines
              </span>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'DOMAINS' ? null : 'DOMAINS')}
                className={`w-full flex items-center justify-between gap-1.5 px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-all cursor-pointer ${
                  selectedDomains.length > 0
                    ? 'border-[#0E7C86] bg-[#0E7C86]/10 text-[#0A6B74] font-semibold'
                    : 'border-slate-200 bg-[#F7FAFC] hover:bg-slate-100/70 text-[#12355B]'
                }`}
              >
                <div className="truncate">
                  {selectedDomains.length === 0
                    ? '0 filtre sélectionné'
                    : `${selectedDomains.length} sélectionné${selectedDomains.length > 1 ? 's' : ''}`}
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    openDropdown === 'DOMAINS' ? 'rotate-180 text-[#0E7C86]' : 'text-slate-400'
                  }`}
                />
              </button>

              {openDropdown === 'DOMAINS' && (
                <div className="jm-dropdown-in absolute left-0 right-0 sm:right-auto mt-2 w-full sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-[#12355B]">Matières &amp; Domaines</span>
                    {selectedDomains.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedDomains([])}
                        className="text-[11px] font-semibold text-[#D95338] hover:underline cursor-pointer"
                      >
                        Effacer tout
                      </button>
                    )}
                  </div>
                  <div className="py-2 max-h-56 overflow-y-auto space-y-1">
                    {availableDomains.map((dom) => {
                      const isSelected = selectedDomains.includes(dom);
                      return (
                        <button
                          type="button"
                          key={dom}
                          onClick={() => toggleDomain(dom)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors text-left ${
                            isSelected ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold' : 'hover:bg-slate-50 text-[#12355B]'
                          }`}
                        >
                          <span className="truncate">{dom}</span>
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border text-white shrink-0 ml-2 ${
                              isSelected ? 'bg-[#0E7C86] border-[#0E7C86]' : 'border-slate-300'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(null)}
                      className="px-3.5 py-1.5 rounded-full bg-[#12355B] text-white text-xs font-bold hover:bg-[#0F2C4D] cursor-pointer"
                    >
                      Appliquer ({selectedDomains.length})
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 4. ÎLES */}
            <div className="lg:col-span-2 relative">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#12355B]/70 mb-1 pl-1">
                Île (Ngazidja etc)
              </span>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'ISLANDS' ? null : 'ISLANDS')}
                className={`w-full flex items-center justify-between gap-1.5 px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-all cursor-pointer ${
                  selectedIslands.length > 0
                    ? 'border-[#0E7C86] bg-[#0E7C86]/10 text-[#0A6B74] font-semibold'
                    : 'border-slate-200 bg-[#F7FAFC] hover:bg-slate-100/70 text-[#12355B]'
                }`}
              >
                <div className="truncate">
                  {selectedIslands.length === 0
                    ? '0 filtre sélectionné'
                    : `${selectedIslands.length} sélectionnée${selectedIslands.length > 1 ? 's' : ''}`}
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    openDropdown === 'ISLANDS' ? 'rotate-180 text-[#0E7C86]' : 'text-slate-400'
                  }`}
                />
              </button>

              {openDropdown === 'ISLANDS' && (
                <div className="jm-dropdown-in absolute left-0 right-0 sm:right-auto mt-2 w-full sm:w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-[#12355B]">Zone géographique</span>
                    {selectedIslands.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedIslands([])}
                        className="text-[11px] font-semibold text-[#D95338] hover:underline cursor-pointer"
                      >
                        Effacer tout
                      </button>
                    )}
                  </div>
                  <div className="py-2 space-y-1">
                    {AVAILABLE_ISLANDS.map((isl) => {
                      const isSelected = selectedIslands.includes(isl.key);
                      return (
                        <button
                          type="button"
                          key={isl.key}
                          onClick={() => toggleIsland(isl.key)}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-colors text-left ${
                            isSelected ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold' : 'hover:bg-slate-50 text-[#12355B]'
                          }`}
                        >
                          <span>{isl.label}</span>
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border text-white shrink-0 ml-2 ${
                              isSelected ? 'bg-[#0E7C86] border-[#0E7C86]' : 'border-slate-300'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(null)}
                      className="px-3.5 py-1.5 rounded-full bg-[#12355B] text-white text-xs font-bold hover:bg-[#0F2C4D] cursor-pointer"
                    >
                      Appliquer ({selectedIslands.length})
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 5. ORGANISATIONS */}
            <div className="lg:col-span-2 relative">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#12355B]/70 mb-1 pl-1">
                Organisations
              </span>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'ORGS' ? null : 'ORGS')}
                className={`w-full flex items-center justify-between gap-1.5 px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-all cursor-pointer ${
                  selectedOrgs.length > 0
                    ? 'border-[#0E7C86] bg-[#0E7C86]/10 text-[#0A6B74] font-semibold'
                    : 'border-slate-200 bg-[#F7FAFC] hover:bg-slate-100/70 text-[#12355B]'
                }`}
              >
                <div className="truncate">
                  {selectedOrgs.length === 0
                    ? '0 filtre sélectionné'
                    : `${selectedOrgs.length} sélectionnée${selectedOrgs.length > 1 ? 's' : ''}`}
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    openDropdown === 'ORGS' ? 'rotate-180 text-[#0E7C86]' : 'text-slate-400'
                  }`}
                />
              </button>

              {openDropdown === 'ORGS' && (
                <div className="jm-dropdown-in absolute left-0 right-0 sm:left-auto sm:right-0 mt-2 w-full sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-[#12355B]">Établissements &amp; Associations</span>
                    {selectedOrgs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedOrgs([])}
                        className="text-[11px] font-semibold text-[#D95338] hover:underline cursor-pointer"
                      >
                        Effacer tout
                      </button>
                    )}
                  </div>
                  <div className="py-2 max-h-56 overflow-y-auto space-y-1">
                    {availableOrgs.map((org) => {
                      const isSelected = selectedOrgs.includes(org);
                      return (
                        <button
                          type="button"
                          key={org}
                          onClick={() => toggleOrg(org)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors text-left ${
                            isSelected ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold' : 'hover:bg-slate-50 text-[#12355B]'
                          }`}
                        >
                          <span className="truncate">{org}</span>
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border text-white shrink-0 ml-2 ${
                              isSelected ? 'bg-[#0E7C86] border-[#0E7C86]' : 'border-slate-300'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(null)}
                      className="px-3.5 py-1.5 rounded-full bg-[#12355B] text-white text-xs font-bold hover:bg-[#0F2C4D] cursor-pointer"
                    >
                      Appliquer ({selectedOrgs.length})
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Recherche libre par mot-clé */}
          <div className="pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Mot-clé (ex: Brevet, Bac, lecture, fraction...)"
                className="w-full pl-9 pr-8 py-2.5 text-xs sm:text-sm bg-[#F7FAFC] border border-slate-200 rounded-xl text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86] focus:bg-white transition-colors"
              />
              {keyword && (
                <button
                  type="button"
                  onClick={() => setKeyword('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#12355B] p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
              <span className="text-xs font-semibold text-slate-600">
                <strong className="text-[#12355B]">{filteredMissions.length}</strong> mission
                {filteredMissions.length > 1 ? 's' : ''} trouvée{filteredMissions.length > 1 ? 's' : ''}
              </span>

              {totalActiveFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-[#D95338] bg-[#FFF4F1] hover:bg-[#F26B4F]/15 border border-[#F26B4F]/40 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Réinitialiser</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. TAGS DES FILTRES ACTIFS */}
      {totalActiveFiltersCount > 0 && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-bold text-slate-500 mr-1">Filtres actifs :</span>

            {cityFilter && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-[#12355B] border border-slate-200">
                <MapPin className="w-3 h-3 text-[#0E7C86]" />
                <span>Ville : {cityFilter}</span>
                <button type="button" onClick={() => setCityFilter('')} className="hover:text-[#D95338] ml-1 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {formatFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#0E7C86]/10 text-[#0A6B74] border border-[#0E7C86]/25">
                <Laptop className="w-3 h-3" />
                <span>{formatFilter === 'IN_PERSON' ? 'Sur place' : 'À distance'}</span>
                <button type="button" onClick={() => setFormatFilter('ALL')} className="hover:text-[#D95338] ml-1 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedDomains.map((d) => (
              <span
                key={d}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#0E7C86]/10 text-[#0A6B74] border border-[#0E7C86]/25"
              >
                <span>{d}</span>
                <button type="button" onClick={() => toggleDomain(d)} className="hover:text-[#D95338] ml-1 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {selectedIslands.map((isl) => (
              <span
                key={isl}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#12355B]/10 text-[#12355B] border border-[#12355B]/20"
              >
                <span>{isl}</span>
                <button type="button" onClick={() => toggleIsland(isl)} className="hover:text-[#D95338] ml-1 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {selectedOrgs.map((o) => (
              <span
                key={o}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF4F1] text-[#12355B] border border-[#F26B4F]/40"
              >
                <Building2 className="w-3 h-3 text-[#F26B4F]" />
                <span className="truncate max-w-[150px]">{o}</span>
                <button type="button" onClick={() => toggleOrg(o)} className="hover:text-[#D95338] ml-1 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {keyword && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFB627]/25 text-[#12355B] border border-[#FFB627]">
                <span>"{keyword}"</span>
                <button type="button" onClick={() => setKeyword('')} className="hover:text-[#D95338] ml-1 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        </div>
      )}

      {/* 4. LISTE DES CARTES DE MISSIONS */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-9 h-9 border-4 border-[#0E7C86] border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              Recherche des missions disponibles...
            </p>
          </div>
        ) : filteredMissions.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-md max-w-xl mx-auto">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-10 sm:p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center mx-auto">
                <BookOpen className="w-7 h-7" />
              </div>
              <h3 className="font-display font-bold text-[#12355B] text-lg">
                {loadError
                  ? 'Impossible de charger les missions pour le moment'
                  : 'Aucune mission ne correspond exactement à ces critères'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {loadError
                  ? 'Veuillez vérifier votre connexion ou réessayer dans un instant.'
                  : "Modifiez vos filtres de ville, matière ou île, ou déposez une candidature spontanée pour être sollicité dès qu'une demande correspondante est enregistrée."}
              </p>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-full border-2 border-slate-200 text-[#12355B] text-xs font-bold hover:border-[#0E7C86] transition-colors cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
                <Link
                  to="/devenir-benevole"
                  className="jm-btn-shine w-full sm:w-auto inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs font-bold shadow-sm transition-all"
                >
                  Déposer une candidature spontanée
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMissions.map((m, idx) => {
              const isRemote = m.format === 'REMOTE';
              const isEither = m.format === 'EITHER';

              return (
                <Reveal key={m.id} delay={(idx % 3) * 80}>
                  <article className="bg-white rounded-3xl border border-slate-200/90 border-t-4 border-t-[#0E7C86] hover:border-[#0E7C86] shadow-sm hover:shadow-[0_20px_48px_-16px_rgba(18,53,91,0.18)] hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between overflow-hidden group h-full">
                    <div className="p-6 space-y-4">
                      {/* Header carte : Domaine & Format */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-[#0E7C86]/10 text-[#0A6B74]">
                          {m.subject_name}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isRemote
                              ? 'bg-[#12355B]/10 text-[#12355B]'
                              : isEither
                              ? 'bg-[#FFF4F1] text-[#D95338] border border-[#F26B4F]/30'
                              : 'bg-[#0E7C86]/10 text-[#0A6B74]'
                          }`}
                        >
                          <Laptop className="w-3 h-3" />
                          <span>{m.format_display}</span>
                        </span>
                      </div>

                      {/* Titre cliquable */}
                      <Link
                        to={`/missions/${m.id}`}
                        className="block font-display font-bold text-[#12355B] text-base leading-snug group-hover:text-[#0E7C86] transition-colors hover:underline"
                      >
                        {m.title}
                      </Link>

                      {/* Organisation & Auteur */}
                      <div className="text-[11px] text-slate-600 font-medium leading-relaxed">
                        Publié par <strong className="text-[#12355B]">{m.published_by || 'Coordination'}</strong> de l'organisation{' '}
                        <span className="text-[#0A6B74] font-semibold">{m.organization_name || 'Solidarité Éducative'}</span>
                      </div>

                      {/* Description concise */}
                      <p className="text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                        {m.description}
                      </p>

                      {/* Meta infos */}
                      <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                        <div className="flex items-center gap-2 text-[#12355B] font-medium">
                          <MapPin className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
                          <span className="truncate">
                            {m.city ? `${m.city} • ` : ''}
                            {m.island}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-slate-600">
                          <Clock className="w-3.5 h-3.5 text-[#F26B4F] shrink-0" />
                          <span>
                            Rythme : <strong className="text-[#12355B]">{m.expected_commitment}</strong>
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                          <span>
                            Niveau : <strong className="text-[#12355B]">{m.school_level}</strong>
                          </span>
                          <span>
                            {m.applications_count} candidature{m.applications_count > 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions de bas de carte : Détails en contour, Candidater en jaune */}
                    <div className="px-5 sm:px-6 py-4 bg-[#F7FAFC] border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <Link
                        to={`/missions/${m.id}`}
                        className="px-4 py-2.5 rounded-full text-xs font-bold text-[#12355B] hover:text-[#0A6B74] border-2 border-[#12355B]/20 hover:border-[#0E7C86] bg-white transition-all whitespace-nowrap text-center"
                      >
                        Détails de la mission
                      </Link>

                      {appliedMissions[m.id] ? (
                        <Link
                          to="/dashboard"
                          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold transition-all"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Candidature envoyée</span>
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleApplyClick(m)}
                          className="jm-btn-shine group/btn flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs font-bold shadow-xs hover:shadow-md active:scale-[0.98] transition-all cursor-pointer"
                        >
                          <span>Candidater</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-0.5" />
                        </button>
                      )}
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        )}
      </div>

      <MissionApplyConfirmModal
        mission={confirmMission}
        isOpen={!!confirmMission}
        onClose={() => setConfirmMission(null)}
        onApplied={(missionId, app) => {
          setAppliedMissions((prev) => ({
            ...prev,
            [missionId]: app?.status_display || app?.status || 'En cours d’examen',
          }));
          setMissions((prev) =>
            prev.map((item) =>
              item.id === missionId
                ? { ...item, applications_count: (item.applications_count || 0) + 1 }
                : item
            )
          );
        }}
      />
    </div>
  );
};
