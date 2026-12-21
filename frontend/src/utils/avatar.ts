import { UserGender } from '../types';

export const DEFAULT_AVATARS_BY_GENDER: Record<UserGender, string> = {
  FEMALE: '/images/avatar-female.svg',
  MALE: '/images/avatar-male.svg',
  UNSPECIFIED: '/images/avatar-neutral.svg',
};

const DEFAULT_AVATAR_SET = new Set<string>(Object.values(DEFAULT_AVATARS_BY_GENDER));

const FEMALE_NAMES = new Set([
  'amina', 'aminata', 'fatima', 'fatouma', 'fatoumata', 'nadia', 'salma',
  'mariam', 'mariama', 'mariame', 'halima', 'zainab', 'zainaba', 'zaenab',
  'khadija', 'hadija', 'asma', 'nasma', 'anissa', 'nafissa', 'safia',
  'rahma', 'rahmata', 'roukia', 'rokiya', 'noura', 'noor', 'yasmin',
  'yasmine', 'yasmina', 'samira', 'soumaya', 'farida', 'faiza', 'fayza',
  'naima', 'latifa', 'hanifa', 'fouzia', 'jamila', 'djamila', 'karima',
  'hakima', 'sakina', 'sakinat', 'aicha', 'aisha', 'hawa', 'haoua',
  'maimouna', 'meymouna', 'moina', 'echata', 'echati', 'sitina', 'chamsia',
  'chamssia', 'zakia', 'zakiya', 'zouhoura', 'malika', 'fathima', 'marwa',
  'safina', 'nadjat', 'nadjma', 'nabila', 'sabrina', 'nawal', 'naoual',
  'zahra', 'zohra', 'rabia', 'hanane', 'rachida', 'saadia', 'imane',
  'yousra', 'houda', 'widad', 'assia', 'malak', 'ikram', 'ilham', 'meriem',
  'meryem', 'souad', 'sihem', 'amira', 'loubna', 'mouna', 'najoua',
  'soraya', 'leila', 'leyla', 'aissata', 'djeneba', 'kadiatou', 'binta',
  'astou', 'ndeye', 'rokhaya', 'coumba', 'sophie', 'claire', 'camille',
  'marie', 'julie', 'sarah', 'sara', 'lea', 'emma', 'chloe', 'manon',
  'pauline', 'laura', 'alice', 'lucie', 'celine', 'ines', 'salome',
  'margaux', 'oceane', 'elodie', 'aurelie', 'melanie', 'mathilde',
  'charlotte', 'clementine', 'zoe', 'eva', 'anna', 'ana', 'lina', 'maya',
  'nina', 'helena', 'elena', 'clara', 'anne', 'nathalie', 'isabelle',
]);

const MALE_NAMES = new Set([
  'mohamed', 'mohammed', 'muhammad', 'mahmoud', 'ali', 'ismael', 'ismail',
  'youssouf', 'yusuf', 'salim', 'ibrahim', 'ibrahima', 'ahmed', 'ahmad',
  'nassur', 'nassor', 'said', 'saidi', 'hamadi', 'hamada', 'abdallah',
  'abdou', 'abdul', 'abderemane', 'abdourahmane', 'abderrahmane', 'hassan',
  'hassane', 'hussein', 'housseini', 'ousmane', 'usman', 'omar', 'umar',
  'bakri', 'bacar', 'bakar', 'soidiki', 'soulaimana', 'souleymane',
  'soleiman', 'moussa', 'issa', 'harouna', 'haroun', 'daoud', 'daouda',
  'yahya', 'zakaria', 'idriss', 'idrissa', 'younes', 'bilal', 'bilel',
  'hamza', 'amir', 'amin', 'amine', 'karim', 'tarek', 'tariq', 'walid',
  'khalid', 'rachid', 'jamal', 'djibril', 'nabil', 'samir', 'faycal',
  'faysal', 'fouad', 'riad', 'sofiane', 'yanis', 'mehdi', 'ayoub', 'anas',
  'adam', 'nizar', 'haithem', 'chamsoudine', 'nourdine', 'boina',
  'mchangama', 'soilihi', 'msaidie', 'fakri', 'halidi', 'kassim', 'cassim',
  'mamadou', 'amadou', 'cheikh', 'ousman', 'jean', 'pierre', 'paul',
  'marc', 'luc', 'thomas', 'nicolas', 'antoine', 'alexandre', 'maxime',
  'julien', 'romain', 'clement', 'theo', 'lucas', 'hugo', 'louis',
  'arthur', 'gabriel', 'raphael', 'nathan', 'leo', 'david', 'daniel',
  'kevin', 'olivier', 'laurent', 'sebastien', 'christophe', 'benjamin',
  'valentin', 'quentin', 'adrien', 'florian', 'matthieu', 'guillaume',
  'baptiste', 'samuel', 'simon', 'franck', 'eric', 'patrick', 'philippe',
]);

function normalizeFirstToken(firstName?: string): string {
  const token = (firstName || '').trim().replace(/-/g, ' ').split(/\s+/)[0] || '';
  return token
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function inferGenderFromName(firstName?: string): UserGender {
  const token = normalizeFirstToken(firstName);
  if (!token) return 'UNSPECIFIED';
  if (FEMALE_NAMES.has(token)) return 'FEMALE';
  if (MALE_NAMES.has(token)) return 'MALE';
  return 'UNSPECIFIED';
}

export function isDefaultGenderAvatar(url?: string | null): boolean {
  return Boolean(url && DEFAULT_AVATAR_SET.has(url.trim()));
}

export function getDefaultAvatarByGender(gender?: UserGender, firstName?: string): string {
  const effective: UserGender =
    gender === 'FEMALE' || gender === 'MALE' ? gender : inferGenderFromName(firstName);
  return DEFAULT_AVATARS_BY_GENDER[effective] || DEFAULT_AVATARS_BY_GENDER.UNSPECIFIED;
}

export function resolveUserAvatar(
  user?: {
    avatar_display?: string;
    avatar_url?: string;
    gender?: UserGender;
    first_name?: string;
  } | null
): string {
  if (!user) return DEFAULT_AVATARS_BY_GENDER.UNSPECIFIED;
  const custom = (user.avatar_display || user.avatar_url || '').trim();
  if (custom) return custom;
  return getDefaultAvatarByGender(user.gender, user.first_name);
}
