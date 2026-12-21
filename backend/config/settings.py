from pathlib import Path
import os
from datetime import timedelta
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')

SECRET_KEY = os.environ.get('SECRET_KEY', 'django-insecure-benevolat-comores-dev-key-$!2026-solidarite-educative')

DEBUG = os.environ.get('DEBUG', 'True').lower() in ('true', '1', 't')

ALLOWED_HOSTS = ['*']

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
STATICFILES_DIRS = [BASE_DIR / 'static']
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

# CORS configuration
CORS_ALLOW_ALL_ORIGINS = True
CORS_ALLOW_CREDENTIALS = True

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

# Sécurité CSRF pour le domaine de production (et dev Vite local)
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
