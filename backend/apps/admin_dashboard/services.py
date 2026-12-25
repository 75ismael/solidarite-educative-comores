from __future__ import annotations

import logging
import os
import platform
import re
import shutil
import subprocess
import sys
import time
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import connection
from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from .models import AdminAuditLog

try:
    import psutil  # type: ignore
except ImportError:  # pragma: no cover - repli si psutil non installé localement
    psutil = None

audit_logger = logging.getLogger('admin_dashboard.audit')

DEFAULT_SYSTEMD_SERVICES = ('benevolat', 'gunicorn', 'nginx', 'postgresql')
ALLOWED_ACTIONS = {'restart', 'reload'}
SERVICE_NAME_RE = re.compile(r'^[a-zA-Z0-9_.@-]+$')

LOG_FILES = {
    'app': lambda: os.environ.get('DASHBOARD_LOG_FILE', '/var/log/jementore/django.log'),
    'nginx_error': lambda: os.environ.get('DASHBOARD_NGINX_ERROR_LOG', '/var/log/nginx/error.log'),
    'nginx_access': lambda: os.environ.get('DASHBOARD_NGINX_ACCESS_LOG', '/var/log/nginx/access.log'),
}


def get_client_ip(request) -> str:
    xff = request.META.get('HTTP_X_FORWARDED_FOR', '')
    if xff:
        return xff.split(',')[0].strip()[:64]
    return (request.META.get('REMOTE_ADDR') or '')[:64]


def record_admin_audit(
    request,
    action: str,
    target: str,
    status: str = 'OK',
    details: str = '',
    *,
    actor_override=None,
    actor_email_override: str = '',
    actor_role_override: str = '',
    status_code: int | None = None,
) -> None:
    """Enregistre une action ou manipulation dans la base et dans le logger d'audit."""
    if request is not None:
        try:
            setattr(request, '_audit_recorded', True)
            raw_request = getattr(request, '_request', None)
            if raw_request is not None:
                setattr(raw_request, '_audit_recorded', True)
        except Exception:
            pass

    raw_user = actor_override if actor_override is not None else getattr(request, 'user', None)
    actor = raw_user if (raw_user and getattr(raw_user, 'is_authenticated', False)) else None
    actor_email = (
        actor_email_override
        or getattr(actor, 'email', '')
        or (actor.get_username() if actor else '')
    )
    actor_role = (
        actor_role_override
        or (getattr(actor, 'role', '') if actor else '')
        or ('ANONYMOUS' if not actor_email else '')
    )
    http_method = (getattr(request, 'method', '') or '')[:10]
    path = (getattr(request, 'path_info', '') or getattr(request, 'path', '') or '')[:255]
    ip = get_client_ip(request) if request is not None else ''

    audit_logger.warning(
        'ADMIN_AUDIT actor=%s role=%s action=%s target=%s status=%s ip=%s',
        actor_email or 'anonymous',
        actor_role or 'NONE',
        action,
        target,
        status,
        ip,
    )
    try:
        AdminAuditLog.objects.create(
            actor=actor,
            actor_email=actor_email[:254],
            actor_role=str(actor_role)[:30],
            action=action[:80],
            target=target[:120],
            http_method=http_method,
            path=path,
            status_code=status_code,
            status=status if status in ('OK', 'ERROR') else 'OK',
            details=details[:2000],
            ip_address=ip,
        )
    except Exception:  # noqa: BLE001
        audit_logger.exception('Impossible de persister le journal d\'audit')


def serialize_audit_log(log: AdminAuditLog) -> dict:
    return {
        'id': log.id,
        'actor_email': log.actor_email,
        'actor_role': log.actor_role,
        'action': log.action,
        'target': log.target,
        'http_method': log.http_method,
        'path': log.path,
        'status_code': log.status_code,
        'status': log.status,
        'details': log.details,
        'ip_address': log.ip_address,
        'created_at': log.created_at.isoformat(),
    }


def get_allowed_services() -> tuple[str, ...]:
    raw = os.environ.get('DASHBOARD_SYSTEMD_SERVICES', '').strip()
    if not raw:
        return DEFAULT_SYSTEMD_SERVICES
    items = [s.strip() for s in raw.split(',') if s.strip() and SERVICE_NAME_RE.match(s.strip())]
    return tuple(dict.fromkeys(items)) or DEFAULT_SYSTEMD_SERVICES


def _run_cmd(cmd: list[str], timeout: int = 15) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False)


def _fallback_memory_stats() -> dict:
    """Collecte la RAM sans psutil sur Linux (/proc/meminfo) si disponible."""
    meminfo_path = '/proc/meminfo'
    if os.path.exists(meminfo_path):
        try:
            values: dict[str, int] = {}
            with open(meminfo_path, 'r', encoding='utf-8') as fh:
                for line in fh:
                    parts = line.split(':')
                    if len(parts) == 2:
                        num = parts[1].strip().split()[0]
                        if num.isdigit():
                            values[parts[0]] = int(num) * 1024
            total = values.get('MemTotal', 0)
            available = values.get('MemAvailable', values.get('MemFree', 0))
            used = max(total - available, 0)
            pct = round((used / total) * 100, 1) if total else 0.0
            return {'total': total, 'used': used, 'percent': pct}
        except OSError:
            pass
    return {'total': None, 'used': None, 'percent': None}


def _fallback_uptime_seconds() -> int | None:
    uptime_path = '/proc/uptime'
    if os.path.exists(uptime_path):
        try:
            with open(uptime_path, 'r', encoding='utf-8') as fh:
                return int(float(fh.read().split()[0]))
        except (OSError, ValueError, IndexError):
            pass
    return None


def collect_server_stats() -> dict:
    disk = shutil.disk_usage('/')
    try:
        load_avg = [round(x, 2) for x in os.getloadavg()]
    except OSError:
        load_avg = [0.0, 0.0, 0.0]

    if psutil is not None:
        mem = psutil.virtual_memory()
        ram = {'total': mem.total, 'used': mem.used, 'percent': round(mem.percent, 1)}
        cpu_percent = psutil.cpu_percent(interval=0.2)
        cpu_count = psutil.cpu_count()
        uptime_seconds = int(time.time() - psutil.boot_time())
    else:
        ram = _fallback_memory_stats()
        cpu_count = os.cpu_count()
        cpu_percent = (
            round(min(100.0, (load_avg[0] / max(cpu_count or 1, 1)) * 100), 1)
            if load_avg
            else None
        )
        uptime_seconds = _fallback_uptime_seconds()

    try:
        t0 = time.perf_counter()
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
        db = {
            'ok': True,
            'latency_ms': round((time.perf_counter() - t0) * 1000, 1),
            'engine': connection.vendor,
        }
    except Exception as exc:  # noqa: BLE001
        db = {'ok': False, 'error': str(exc), 'engine': connection.vendor}

    return {
        'cpu_percent': cpu_percent,
        'cpu_count': cpu_count,
        'load_avg': load_avg,
        'ram': ram,
        'disk': {
            'total': disk.total,
            'used': disk.used,
            'percent': round(disk.used / disk.total * 100, 1) if disk.total else 0.0,
        },
        'uptime_seconds': uptime_seconds,
        'database': db,
        'psutil_available': psutil is not None,
        'platform': {
            'system': platform.system(),
            'release': platform.release(),
            'hostname': platform.node(),
            'python_version': sys.version.split()[0],
            'runtime_mode': 'systemd',
        },
    }


def list_systemd_services() -> dict:
    allowed = get_allowed_services()
    systemctl_bin = shutil.which('systemctl')
    if not systemctl_bin:
        return {
            'available': False,
            'runtime': 'systemd',
            'services': [
                {
                    'name': svc,
                    'load_state': 'unavailable',
                    'active_state': 'unavailable',
                    'sub_state': 'unavailable',
                    'description': f'Service {svc}',
                    'main_pid': None,
                    'started_at': None,
                }
                for svc in allowed
            ],
            'note': 'systemctl indisponible sur cet environnement (normal en développement local hors VPS Linux).',
        }

    services = []
    props = 'Id,LoadState,ActiveState,SubState,Description,MainPID,MemoryCurrent,ExecMainStartTimestamp'
    for svc in allowed:
        res = _run_cmd([systemctl_bin, 'show', svc, f'--property={props}', '--no-pager'], timeout=5)
        info: dict[str, str] = {}
        for line in res.stdout.splitlines():
            if '=' in line:
                k, v = line.split('=', 1)
                info[k.strip()] = v.strip()
        pid_raw = info.get('MainPID', '0')
        mem_raw = info.get('MemoryCurrent', '')
        memory_bytes = int(mem_raw) if mem_raw.isdigit() else None
        services.append(
            {
                'name': svc,
                'unit': info.get('Id', f'{svc}.service'),
                'load_state': info.get('LoadState', 'unknown'),
                'active_state': info.get('ActiveState', 'unknown'),
                'sub_state': info.get('SubState', 'unknown'),
                'description': info.get('Description', svc),
                'main_pid': int(pid_raw) if pid_raw.isdigit() and int(pid_raw) > 0 else None,
                'memory_bytes': memory_bytes,
                'started_at': info.get('ExecMainStartTimestamp') or None,
            }
        )
    return {'available': True, 'runtime': 'systemd', 'services': services}


def execute_service_action(service: str, action: str) -> tuple[bool, str]:
    allowed = get_allowed_services()
    if service not in allowed or action not in ALLOWED_ACTIONS:
        return False, 'Service ou action non autorisé(e).'

    systemctl_bin = shutil.which('systemctl')
    if not systemctl_bin:
        return False, 'systemctl indisponible sur cet environnement.'

    use_sudo = os.environ.get('DASHBOARD_USE_SUDO', 'true').lower() in ('1', 'true', 'yes')
    is_root = hasattr(os, 'geteuid') and os.geteuid() == 0
    cmd = [systemctl_bin, action, service] if (is_root or not use_sudo) else ['sudo', '-n', systemctl_bin, action, service]
    try:
        res = _run_cmd(cmd, timeout=45)
        output = (res.stdout + '\n' + res.stderr).strip()[-600:]
        return res.returncode == 0, output or ('Commande exécutée.' if res.returncode == 0 else 'Échec de la commande.')
    except subprocess.TimeoutExpired:
        return False, 'Délai dépassé lors de l\'exécution sur systemd.'


def _tail_file(filepath: str, max_bytes: int = 262144) -> list[str]:
    with open(filepath, 'rb') as fh:
        fh.seek(0, os.SEEK_END)
        size = fh.tell()
        fh.seek(max(size - max_bytes, 0), os.SEEK_SET)
        raw = fh.read().decode('utf-8', errors='replace')
    return raw.splitlines()


def read_logs(source: str, lines_count: int, level: str = '', service: str = '') -> dict:
    lines_count = min(max(lines_count, 10), 500)
    level_upper = (level or '').strip().upper()
    allowed = get_allowed_services()

    if source == 'journal':
        target_svc = service if service in allowed else allowed[0]
        journalctl_bin = shutil.which('journalctl')
        if not journalctl_bin:
            return {
                'source': 'journal',
                'service': target_svc,
                'lines': [],
                'error': 'journalctl indisponible sur cet environnement (utilisable sur VPS Linux systemd).',
            }
        res = _run_cmd([journalctl_bin, '-u', target_svc, '-n', '1000', '--no-pager', '-o', 'short-iso'], timeout=10)
        if res.returncode != 0:
            return {
                'source': 'journal',
                'service': target_svc,
                'lines': [],
                'error': (res.stderr or 'Impossible de lire journalctl.').strip()[:300],
            }
        raw_lines = res.stdout.splitlines()
    elif source in LOG_FILES:
        path = LOG_FILES[source]()
        if not os.path.exists(path):
            return {
                'source': source,
                'path': path,
                'lines': [],
                'error': f'Fichier introuvable : {path}',
            }
        try:
            raw_lines = _tail_file(path)
        except OSError as exc:
            return {
                'source': source,
                'path': path,
                'lines': [],
                'error': f'Lecture impossible ({path}) : {exc}',
            }
    else:
        return {'source': source, 'lines': [], 'error': 'Source de logs non reconnue.'}

    if level_upper:
        filtered = [ln for ln in raw_lines if level_upper in ln.upper()]
    else:
        filtered = raw_lines

    return {
        'source': source,
        'service': service or (allowed[0] if source == 'journal' else None),
        'total_matched': len(filtered),
        'lines': filtered[-lines_count:],
    }


def collect_platform_activity() -> dict:
    from apps.cms.models import (
        Article,
        ContactMessage,
        FAQItem,
        KeyMetric,
        Milestone,
        PageContent,
        Partner,
        SiteStatus,
        Testimonial,
    )
    from apps.finance.models import Donation, Expense, FinancialCampaign
    from apps.matching.models import Pairing
    from apps.pedagogy.models import LearningObjective, Student, SupportRequest
    from apps.safeguarding.models import Alert, ConfidentialReport
    from apps.sessions_track.models import TutoringSession
    from apps.volunteering.models import MissionApplication, PublicMission, VolunteerProfile

    User = get_user_model()
    now = timezone.now()
    week_ago = now - timedelta(days=7)
    fourteen_days_ago = (now - timedelta(days=13)).replace(hour=0, minute=0, second=0, microsecond=0)

    # Répartition des utilisateurs par rôle avec libellé lisible
    role_labels = dict(User.Role.choices)
    raw_by_role = User.objects.values('role').annotate(count=Count('id')).order_by('-count')
    by_role = [
        {'role': row['role'], 'label': role_labels.get(row['role'], row['role']), 'count': row['count']}
        for row in raw_by_role
    ]

    # Inscriptions sur 14 jours en une seule requête agrégée
    daily_rows = (
        User.objects.filter(date_joined__gte=fourteen_days_ago)
        .annotate(day=TruncDate('date_joined'))
        .values('day')
        .annotate(count=Count('id'))
    )
    daily_map = {row['day'].isoformat(): row['count'] for row in daily_rows if row['day']}
    signups_by_day = []
    for i in range(13, -1, -1):
        d = (now - timedelta(days=i)).date().isoformat()
        signups_by_day.append({'date': d, 'signups': daily_map.get(d, 0)})

    site_status = SiteStatus.get_solo()
    donations_eur = (
        Donation.objects.filter(status=Donation.Status.RECEIVED).aggregate(total=Sum('amount_eur'))['total']
        or 0
    )
    expenses_eur = Expense.objects.aggregate(total=Sum('amount_eur'))['total'] or 0

    recent_audits = [serialize_audit_log(log) for log in AdminAuditLog.objects.all()[:50]]

    return {
        'users': {
            'total': User.objects.count(),
            'active': User.objects.filter(is_active=True).count(),
            'verified': User.objects.filter(is_verified=True).count(),
            'email_verified': User.objects.filter(email_verified=True).count(),
            'signups_7d': User.objects.filter(date_joined__gte=week_ago).count(),
            'active_7d': User.objects.filter(last_login__gte=week_ago).count(),
            'by_role': by_role,
            'signups_by_day': signups_by_day,
        },
        'pedagogy': {
            'students_total': Student.objects.count(),
            'requests_total': SupportRequest.objects.count(),
            'requests_pending': SupportRequest.objects.filter(status=SupportRequest.Status.PENDING).count(),
            'requests_matched': SupportRequest.objects.filter(status=SupportRequest.Status.MATCHED).count(),
            'objectives_total': LearningObjective.objects.count(),
            'objectives_achieved': LearningObjective.objects.filter(
                status=LearningObjective.Status.ACHIEVED
            ).count(),
        },
        'volunteering': {
            'volunteers_total': VolunteerProfile.objects.count(),
            'volunteers_verified': VolunteerProfile.objects.filter(
                verification_status=VolunteerProfile.VerificationStatus.VERIFIED
            ).count(),
            'volunteers_pending': VolunteerProfile.objects.filter(
                verification_status=VolunteerProfile.VerificationStatus.PENDING
            ).count(),
            'missions_total': PublicMission.objects.count(),
            'missions_open': PublicMission.objects.filter(status=PublicMission.Status.OPEN).count(),
            'applications_pending': MissionApplication.objects.filter(
                status=MissionApplication.Status.PENDING
            ).count(),
        },
        'matching': {
            'pairings_total': Pairing.objects.count(),
            'pairings_active': Pairing.objects.filter(status=Pairing.Status.ACTIVE).count(),
            'sessions_total': TutoringSession.objects.count(),
            'sessions_completed': TutoringSession.objects.filter(
                status=TutoringSession.Status.COMPLETED
            ).count(),
        },
        'safeguarding': {
            'alerts_unresolved': Alert.objects.filter(is_resolved=False).count(),
            'reports_open': ConfidentialReport.objects.exclude(
                status=ConfidentialReport.Status.CLOSED
            ).count(),
        },
        'finance': {
            'donations_received_eur': float(donations_eur),
            'expenses_total_eur': float(expenses_eur),
            'campaigns_active': FinancialCampaign.objects.filter(is_active=True).count(),
        },
        'cms': {
            'pages_total': PageContent.objects.count(),
            'articles_total': Article.objects.count(),
            'articles_published': Article.objects.filter(is_published=True).count(),
            'metrics_total': KeyMetric.objects.count(),
            'testimonials_total': Testimonial.objects.count(),
            'faq_total': FAQItem.objects.count(),
            'milestones_total': Milestone.objects.count(),
            'partners_pending': Partner.objects.filter(is_active=False).count(),
            'contacts_unaddressed': ContactMessage.objects.filter(is_addressed=False).count(),
        },
        'site_status': {
            'maintenance_mode': site_status.maintenance_mode,
            'maintenance_message': site_status.maintenance_message,
            'estimated_duration': site_status.estimated_duration,
            'email_confirmation_expiry_hours': site_status.email_confirmation_expiry_hours,
            'otp_expiry_minutes': site_status.otp_expiry_minutes,
            'updated_at': site_status.updated_at.isoformat() if site_status.updated_at else None,
        },
        'recent_audit_logs': recent_audits,
    }
