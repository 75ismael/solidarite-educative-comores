from pathlib import Path
import os
from datetime import timedelta
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')
load_dotenv(BASE_DIR.parent / '.env')

_DEFAULT_DEV_SECRET_KEY = 'django-insecure-benevolat-comores-dev-key-$!2026-solidarite-educative'
DEBUG = os.environ.get('DEBUG', 'True').lower() in ('true', '1', 't')

SECRET_KEY = os.environ.get('SECRET_KEY') or _DEFAULT_DEV_SECRET_KEY
if not DEBUG and (not os.environ.get('SECRET_KEY') or SECRET_KEY.startswith('django-insecure-')):
    raise ImproperlyConfigured(
        'Une SECRET_KEY sécurisée distincte de la clé de développement est obligatoire lorsque DEBUG=False.'
    )

_raw_allowed_hosts = os.environ.get('ALLOWED_HOSTS', '').strip()
if _raw_allowed_hosts:
    ALLOWED_HOSTS = [h.strip() for h in _raw_allowed_hosts.split(',') if h.strip()]
elif DEBUG:
    ALLOWED_HOSTS = ['localhost', '127.0.0.1', '[::1]', 'testserver']
else:
    ALLOWED_HOSTS = ['jementore.fr', 'www.jementore.fr', 'solidarite-educative.duckdns.org']

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django_extensions',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'whitenoise.runserver_nostatic',
    'django.contrib.staticfiles',

    # Third party
    'corsheaders',
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',

    # Local apps
    'apps.core',
    'apps.territories',
    'apps.accounts',
    'apps.cms',
    'apps.pedagogy',
    'apps.volunteering',
    'apps.matching',
    'apps.sessions_track',
    'apps.safeguarding',
    'apps.finance',
    'apps.admin_dashboard',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'apps.core.middleware.MaintenanceMiddleware',
    'apps.admin_dashboard.middleware.PlatformAuditMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Configuration dynamique de la base de données (PostgreSQL en prod / SQLite en local)
if os.environ.get('DB_PASSWORD'):
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.environ.get('DB_NAME', 'solidarite_db'),
            'USER': os.environ.get('DB_USER', 'solidarite_user'),
            'PASSWORD': os.environ.get('DB_PASSWORD'),
            'HOST': os.environ.get('DB_HOST', 'localhost'),
            'PORT': os.environ.get('DB_PORT', '5432'),
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

AUTH_USER_MODEL = 'accounts.User'

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {'min_length': 6},
    },
]

# Internationalization & Timezone (Comoros / France)
LANGUAGE_CODE = 'fr-fr'
TIME_ZONE = 'Indian/Comoro'
USE_I18N = True
USE_TZ = True

# Static & Media
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_DIRS = [BASE_DIR / 'static'] if (BASE_DIR / 'static').exists() else []
STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Django REST Framework (100% JWT pour le frontend SPA ; évite le conflit CSRF avec la session /admin/)
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ),
    'DEFAULT_THROTTLE_CLASSES': (
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.ScopedRateThrottle',
    ),
    'DEFAULT_THROTTLE_RATES': {
        'anon': os.environ.get('THROTTLE_ANON_RATE', '120/min'),
        'user': os.environ.get('THROTTLE_USER_RATE', '300/min'),
        'auth': os.environ.get('THROTTLE_AUTH_RATE', '15/min'),
        'otp': os.environ.get('THROTTLE_OTP_RATE', '6/min'),
        'public_submit': os.environ.get('THROTTLE_PUBLIC_SUBMIT_RATE', '10/min'),
    },
    'EXCEPTION_HANDLER': 'apps.core.exceptions.custom_exception_handler',
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
}

# Simple JWT (accès court + rotation & blacklist + durée max selon "Se souvenir de moi")
JWT_ACCESS_MINUTES = int(os.environ.get('JWT_ACCESS_MINUTES', 15))
JWT_REFRESH_HOURS = int(os.environ.get('JWT_REFRESH_HOURS', 24))
JWT_REMEMBER_ME_DAYS = int(os.environ.get('JWT_REMEMBER_ME_DAYS', 7))
REMEMBER_ME_REFRESH_LIFETIME = timedelta(days=JWT_REMEMBER_ME_DAYS)

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=JWT_ACCESS_MINUTES),
    'REFRESH_TOKEN_LIFETIME': timedelta(hours=JWT_REFRESH_HOURS),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# Sécurité CSRF & CORS pour le domaine de production (et dev Vite local)
CSRF_TRUSTED_ORIGINS = [
    'https://jementore.fr',
    'https://www.jementore.fr',
    'https://solidarite-educative.duckdns.org',
]
if DEBUG:
    CSRF_TRUSTED_ORIGINS += [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ]

_raw_cors_origins = os.environ.get('CORS_ALLOWED_ORIGINS', '').strip()
if _raw_cors_origins:
    CORS_ALLOWED_ORIGINS = [o.strip() for o in _raw_cors_origins.split(',') if o.strip()]
else:
    CORS_ALLOWED_ORIGINS = list(CSRF_TRUSTED_ORIGINS)

CORS_ALLOW_ALL_ORIGINS = DEBUG and os.environ.get('CORS_ALLOW_ALL_ORIGINS', 'True').lower() in ('true', '1', 't')
CORS_ALLOW_CREDENTIALS = True

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'
    X_FRAME_OPTIONS = 'DENY'

# Email Configuration
EMAIL_BACKEND = os.getenv('EMAIL_BACKEND', 'django.core.mail.backends.console.EmailBackend')
EMAIL_HOST = os.getenv('EMAIL_HOST', 'smtp.gmail.com')
EMAIL_PORT = int(os.getenv('EMAIL_PORT', 587))
EMAIL_USE_TLS = os.getenv('EMAIL_USE_TLS', 'True').lower() in ('true', '1')
EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', 'JeMentore <contact@jementore.fr>')
SERVER_EMAIL = DEFAULT_FROM_EMAIL

# Différenciation des adresses d'expédition et de réception par rôle
EMAIL_FROM_NOREPLY = os.getenv('EMAIL_FROM_NOREPLY', f'JeMentore (Ne pas répondre) <{DEFAULT_FROM_EMAIL.split("<")[-1].rstrip(">").strip()}>')
EMAIL_FROM_CONTACT = os.getenv('EMAIL_FROM_CONTACT', f'JeMentore Contact <{DEFAULT_FROM_EMAIL.split("<")[-1].rstrip(">").strip()}>')

EMAIL_TO_CONTACT = os.getenv('EMAIL_TO_CONTACT', 'contact@jementore.fr')
EMAIL_TO_COORDINATION = os.getenv('EMAIL_TO_COORDINATION', EMAIL_TO_CONTACT)
EMAIL_TO_ADMIN = os.getenv('EMAIL_TO_ADMIN', EMAIL_TO_CONTACT)
EMAIL_TO_TECH = os.getenv('EMAIL_TO_TECH', EMAIL_TO_ADMIN)
SAFEGUARDING_OFFICER_EMAIL = os.getenv('SAFEGUARDING_OFFICER_EMAIL', EMAIL_TO_ADMIN)

# Oracle Cloud Infrastructure — Notifications Service (ONS) pour alertes internes / topics
OCI_NOTIFICATIONS_ENABLED = os.getenv('OCI_NOTIFICATIONS_ENABLED', 'False').lower() in ('true', '1', 't')
OCI_REGION = os.getenv('OCI_REGION', 'eu-paris-1')
OCI_TENANCY_OCID = os.getenv('OCI_TENANCY_OCID', '')
OCI_USER_OCID = os.getenv('OCI_USER_OCID', '')
OCI_FINGERPRINT = os.getenv('OCI_FINGERPRINT', '')
OCI_PRIVATE_KEY_PATH = os.getenv('OCI_PRIVATE_KEY_PATH', '')
OCI_PRIVATE_KEY_CONTENT = os.getenv('OCI_PRIVATE_KEY_CONTENT', '')
OCI_KEY_PASS_PHRASE = os.getenv('OCI_KEY_PASS_PHRASE', '')
OCI_TOPIC_DEFAULT_OCID = os.getenv('OCI_TOPIC_DEFAULT_OCID', '')
OCI_TOPIC_TECH_OCID = os.getenv('OCI_TOPIC_TECH_OCID', '')
OCI_TOPIC_SAFEGUARDING_OCID = os.getenv('OCI_TOPIC_SAFEGUARDING_OCID', '')
OCI_TOPIC_COORDINATION_OCID = os.getenv('OCI_TOPIC_COORDINATION_OCID', '')
OCI_TOPIC_ADMIN_OCID = os.getenv('OCI_TOPIC_ADMIN_OCID', '')

# Durcissement prod déjà appliqué avec CSRF_TRUSTED_ORIGINS ci-dessus

SITE_URL = os.getenv('SITE_URL', 'https://jementore.fr').rstrip('/')
EMAIL_LOGO_URL = os.getenv('EMAIL_LOGO_URL', f'{SITE_URL}/logo.png')
EMAIL_BRAND_COLOR = os.getenv('EMAIL_BRAND_COLOR', '#12355B')
EMAIL_ACCENT_COLOR = os.getenv('EMAIL_ACCENT_COLOR', '#FFB627')
EMAIL_INLINE_LOGO = os.getenv('EMAIL_INLINE_LOGO', 'True').lower() in ('true', '1')
# Journalisation des notifications e-mail vers stdout (visible dans journalctl)
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
        },
    },
    'loggers': {
        'notifications': {
            'handlers': ['console'],
            'level': 'INFO',
            'propagate': False,
        },
        'admin_dashboard.audit': {
            'handlers': ['console'],
            'level': 'INFO',
            'propagate': False,
        },
    },
}
