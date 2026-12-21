"""
Résolution automatique des avatars standard (Femme / Homme / Neutre) à partir
du genre explicite ou, à défaut, du prénom de l'utilisateur.
"""
import unicodedata

AVATAR_FEMALE = '/images/avatar-female.svg'
AVATAR_MALE = '/images/avatar-male.svg'
AVATAR_NEUTRAL = '/images/avatar-neutral.svg'

FEMALE_FIRST_NAMES = {
    # Prénoms comoriens, musulmans et francophones courants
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
    'valerie', 'sandrine', 'stephanie', 'caroline', 'amelie', 'marine',
}

MALE_FIRST_NAMES = {
    # Prénoms comoriens, musulmans et francophones courants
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
}


def _normalize_token(first_name: str) -> str:
    raw = (first_name or '').strip()
    if not raw:
        return ''
    token = raw.replace('-', ' ').split()[0]
    normalized = unicodedata.normalize('NFD', token.lower())
    return ''.join(ch for ch in normalized if unicodedata.category(ch) != 'Mn')


def infer_gender_from_first_name(first_name: str) -> str:
    """Déduit FEMALE, MALE ou UNSPECIFIED depuis le prénom quand le genre n'est pas saisi."""
    token = _normalize_token(first_name)
    if not token:
        return 'UNSPECIFIED'
    if token in FEMALE_FIRST_NAMES:
        return 'FEMALE'
    if token in MALE_FIRST_NAMES:
        return 'MALE'
    return 'UNSPECIFIED'


def resolve_default_avatar(gender: str = 'UNSPECIFIED', first_name: str = '') -> str:
    """Retourne l'URL de l'avatar standard selon le genre saisi ou déduit automatiquement."""
    effective_gender = gender if gender in ('FEMALE', 'MALE') else infer_gender_from_first_name(first_name)
    if effective_gender == 'FEMALE':
        return AVATAR_FEMALE
    if effective_gender == 'MALE':
        return AVATAR_MALE
    return AVATAR_NEUTRAL
