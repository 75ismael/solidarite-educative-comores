import { EmailCampaignAudience, EmailCampaignCategory } from '../adminTypes';

export const EMAIL_CATEGORY_OPTIONS: { value: EmailCampaignCategory; label: string }[] = [
  { value: 'BIRTHDAY', label: 'Anniversaire' },
  { value: 'EVENT', label: 'Événement & Rencontre' },
  { value: 'NEWSLETTER', label: 'Infolettre & Actualités' },
  { value: 'THANKS', label: 'Remerciements & Mécénat' },
  { value: 'ONBOARDING', label: 'Bienvenue & Relance' },
  { value: 'VOLUNTEER_CALL', label: 'Appel à bénévoles' },
  { value: 'PARTNER', label: 'Partenaires & Institutions' },
  { value: 'CUSTOM', label: 'Communication libre' },
];

export const EMAIL_AUDIENCE_OPTIONS: { value: EmailCampaignAudience; label: string }[] = [
  { value: 'ALL_ACTIVE', label: 'Tous les utilisateurs actifs' },
  { value: 'VOLUNTEERS', label: 'Mentors bénévoles' },
  { value: 'PARENTS', label: 'Familles, Parents & Enseignants' },
  { value: 'MEMBERS', label: 'Membres adhérents & Bureau' },
  { value: 'STAFF', label: 'Équipe Coordination & Admin' },
  { value: 'CUSTOM', label: 'Adresses manuelles uniquement' },
];

export interface EmailPresetTemplate {
  key: string;
  chipLabel: string;
  category: EmailCampaignCategory;
  audience: EmailCampaignAudience;
  subject: string;
  preheader: string;
  greeting: string;
  intro_body: string;
  highlight_items: string;
  cta_label: string;
  cta_url: string;
  outro_body: string;
  signature: string;
}

export const EMAIL_PRESET_TEMPLATES: EmailPresetTemplate[] = [
  {
    key: 'birthday',
    chipLabel: 'Anniversaire',
    category: 'BIRTHDAY',
    audience: 'CUSTOM',
    subject: 'Joyeux anniversaire {prenom} — Toute l’équipe JeMentore fête votre engagement !',
    preheader: 'Une belle journée et tous nos vœux de réussite de la part de JeMentore.',
    greeting: 'Cher/Chère {prenom},',
    intro_body:
      "Toute la communauté JeMentore (élèves, familles et mentors) se joint à nous pour vous souhaiter un très joyeux anniversaire !\n\nVotre présence et votre bienveillance contribuent chaque semaine à faire grandir la réussite scolaire entre les Comores et la diaspora.",
    highlight_items: 'Occasion : Anniversaire membre JeMentore\nProgramme : Solidarité Éducative Comores',
    cta_label: 'Accéder à mon espace JeMentore',
    cta_url: '/dashboard',
    outro_body: 'Nous vous souhaitons une année remplie de beaux projets et de joie.',
    signature: 'Chaleureusement, l’équipe JeMentore',
  },
  {
    key: 'event',
    chipLabel: 'Événement / Rencontre',
    category: 'EVENT',
    audience: 'ALL_ACTIVE',
    subject: 'Invitation — Rencontre & bilan trimestriel JeMentore',
    preheader: 'Rejoignez notre temps d’échange en ligne avec les mentors et familles.',
    greeting: 'Bonjour {prenom},',
    intro_body:
      "Nous avons le plaisir de vous convier à notre prochaine rencontre communautaire JeMentore.\n\nCe rendez-vous sera l’occasion de partager les avancées du programme pilote aux Comores, d’échanger sur les pratiques de tutorat et de répondre à toutes vos questions.",
    highlight_items:
      'Date : Samedi prochain à 14h00 (Comores) / 12h00 (France)\nLieu : Visioconférence sécurisée\nPublic : Mentors, familles et partenaires',
    cta_label: 'Voir le programme & participer',
    cta_url: '/actualites',
    outro_body: 'Votre participation renforce la cohésion de notre réseau éducatif.',
    signature: 'La Coordination Pédagogique — JeMentore',
  },
  {
    key: 'newsletter',
    chipLabel: 'Infolettre',
    category: 'NEWSLETTER',
    audience: 'ALL_ACTIVE',
    subject: 'Les nouvelles de JeMentore : avancées, binômes & témoignages',
    preheader: 'Découvrez les dernières actions sur le terrain à Ngazidja, Ndzuwani et Mwali.',
    greeting: 'Bonjour {prenom},',
    intro_body:
      "Voici les temps forts de ces dernières semaines au sein de la plateforme JeMentore.\n\nGrâce à la mobilisation des bénévoles en France, aux Comores et dans la diaspora, de nouveaux binômes poursuivent chaque semaine leur accompagnement en mathématiques, français et sciences.",
    highlight_items:
      'Zones actives : Grande Comore, Anjouan et Mohéli\nNouveau : Rapport d’impact disponible en PDF',
    cta_label: 'Lire le rapport d’impact en ligne',
    cta_url: '/rapport-impact',
    outro_body: 'Merci pour votre confiance et votre engagement continu.',
    signature: "L'équipe JeMentore (jementore.fr)",
  },
  {
    key: 'thanks',
    chipLabel: 'Remerciements',
    category: 'THANKS',
    audience: 'CUSTOM',
    subject: 'Merci pour votre précieux soutien en faveur des élèves des Comores',
    preheader: 'Votre geste soutient un tutorat 100 % gratuit pour les familles.',
    greeting: 'Bonjour {prenom},',
    intro_body:
      "Un immense merci pour votre générosité et votre soutien auprès de JeMentore.\n\nChaque contribution permet d’assurer la continuité pédagogique, l’équipement numérique et la coordination gratuite des séances pour les élèves accompagnés.",
    highlight_items:
      'Affectation : Soutien scolaire 100 % gratuit\nImpact : Kits pédagogiques et accès aux séances pour les élèves',
    cta_label: 'Découvrir nos actions éducatives',
    cta_url: '/rapport-impact',
    outro_body: 'Nous restons à votre entière disposition pour échanger sur nos actions.',
    signature: 'Avec toute notre gratitude, l’équipe JeMentore',
  },
  {
    key: 'volunteer_call',
    chipLabel: 'Appel à bénévoles',
    category: 'VOLUNTEER_CALL',
    audience: 'VOLUNTEERS',
    subject: 'De nouvelles missions de tutorat sont ouvertes cette semaine',
    preheader: 'Collégiens et lycéens attendent un mentor 1h à 2h par semaine.',
    greeting: 'Bonjour {prenom},',
    intro_body:
      "De nouvelles demandes d’accompagnement scolaire viennent d’être publiées sur JeMentore.\n\nSi vous disposez d’un créneau de 1h à 2h par semaine à distance ou sur place, vous pouvez consulter les missions disponibles et confirmer votre candidature en un clic.",
    highlight_items:
      'Matières recherchées : Mathématiques, Français, Physique-Chimie, Anglais\nEngagement : Souple et encadré',
    cta_label: 'Découvrir les missions ouvertes',
    cta_url: '/missions',
    outro_body: 'Merci infiniment pour le temps et l’énergie que vous partagez.',
    signature: 'La Coordination des Bénévoles — JeMentore',
  },
];
