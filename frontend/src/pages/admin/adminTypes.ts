import { Island, UserGender, UserRole } from '../../types';

export interface ServerStats {
  cpu_percent: number | null;
  cpu_count: number | null;
  load_avg: number[];
  ram: {
    total: number | null;
    used: number | null;
    percent: number | null;
  };
  disk: {
    total: number;
    used: number;
    percent: number;
  };
  uptime_seconds: number | null;
  database: {
    ok: boolean;
    latency_ms?: number;
    engine?: string;
    error?: string;
  };
  psutil_available: boolean;
  platform: {
    system: string;
    release: string;
    hostname: string;
    python_version: string;
    runtime_mode: string;
  };
}

export interface SystemdService {
  name: string;
  unit?: string;
  load_state: string;
  active_state: string;
  sub_state: string;
  description: string;
  main_pid: number | null;
  memory_bytes?: number | null;
  started_at?: string | null;
}

export interface ServicesResponse {
  available: boolean;
  runtime: string;
  services: SystemdService[];
  note?: string;
}

export interface LogsResponse {
  source: string;
  service?: string | null;
  path?: string;
  total_matched?: number;
  lines: string[];
  error?: string;
}

export interface AuditLogItem {
  id: number;
  actor_email: string;
  actor_role?: string;
  action: string;
  target: string;
  http_method?: string;
  path?: string;
  status_code?: number | null;
  status: 'OK' | 'ERROR';
  details: string;
  ip_address: string;
  created_at: string;
}

export interface SiteStatusData {
  maintenance_mode: boolean;
  maintenance_message: string;
  estimated_duration: string;
  email_confirmation_expiry_hours: number;
  otp_expiry_minutes: number;
  updated_at?: string | null;
}

export interface PlatformActivity {
  users: {
    total: number;
    active: number;
    verified: number;
    email_verified: number;
    signups_7d: number;
    active_7d: number;
    by_role: { role: string; label: string; count: number }[];
    signups_by_day: { date: string; signups: number }[];
  };
  pedagogy: {
    students_total: number;
    requests_total: number;
    requests_pending: number;
    requests_matched: number;
    objectives_total: number;
    objectives_achieved: number;
  };
  volunteering: {
    volunteers_total: number;
    volunteers_verified: number;
    volunteers_pending: number;
    missions_total: number;
    missions_open: number;
    applications_pending: number;
  };
  matching: {
    pairings_total: number;
    pairings_active: number;
    sessions_total: number;
    sessions_completed: number;
  };
  safeguarding: {
    alerts_unresolved: number;
    reports_open: number;
  };
  finance: {
    donations_received_eur: number;
    expenses_total_eur: number;
    campaigns_active: number;
  };
  cms: {
    pages_total: number;
    articles_total: number;
    articles_published: number;
    metrics_total: number;
    testimonials_total: number;
    faq_total: number;
    milestones_total: number;
    partners_pending: number;
    contacts_unaddressed: number;
  };
  site_status: SiteStatusData;
  recent_audit_logs: AuditLogItem[];
}

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  role_display: string;
  gender?: UserGender;
  gender_display?: string;
  phone: string;
  island: Island;
  island_display: string;
  city: string;
  email_verified: boolean;
  is_verified: boolean;
  is_active: boolean;
  is_association_member?: boolean;
  can_register_families?: boolean;
  safeguarding_signed: boolean;
  avatar_display?: string;
  is_staff: boolean;
  is_superuser: boolean;
  date_joined: string;
  last_login: string | null;
  trusted_devices_count: number;
}

export interface CmsPage {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  content: string;
  meta_description: string;
  is_published: boolean;
  updated_at?: string;
}

export interface CmsArticle {
  id: number;
  title: string;
  slug: string;
  category: 'NEWS' | 'PEDAGOGY' | 'COMMUNITY';
  category_display?: string;
  excerpt: string;
  content: string;
  image_url: string;
  author_name: string;
  is_published: boolean;
  published_at?: string;
}

export interface CmsMetric {
  id: number;
  label: string;
  value: string;
  icon: string;
  image_url: string;
  description: string;
  order: number;
  is_active: boolean;
}

export type EmailCampaignCategory =
  | 'BIRTHDAY'
  | 'EVENT'
  | 'NEWSLETTER'
  | 'THANKS'
  | 'ONBOARDING'
  | 'VOLUNTEER_CALL'
  | 'PARTNER'
  | 'CUSTOM';

export type EmailCampaignAudience =
  | 'ALL_ACTIVE'
  | 'VOLUNTEERS'
  | 'PARENTS'
  | 'MEMBERS'
  | 'STAFF'
  | 'CUSTOM';

export interface CmsEmailCampaign {
  id: number;
  category: EmailCampaignCategory;
  category_display?: string;
  audience: EmailCampaignAudience;
  audience_display?: string;
  custom_emails: string;
  subject: string;
  preheader: string;
  greeting: string;
  intro_body: string;
  highlight_items: string;
  cta_label: string;
  cta_url: string;
  outro_body: string;
  signature: string;
  status: 'DRAFT' | 'SENT';
  status_display?: string;
  sent_at: string | null;
  sent_count: number;
  last_sent_by_email?: string | null;
  estimated_recipients_count?: number;
}

export type AutomatedEmailTriggerType = 'BIRTHDAY' | 'FIXED_DATE' | 'CUSTOM_DATE';

export interface AutomatedEmailRule {
  id: number;
  code: string;
  name: string;
  trigger_type: AutomatedEmailTriggerType;
  trigger_type_display?: string;
  is_enabled: boolean;
  fixed_month: number | null;
  fixed_day: number | null;
  scheduled_date: string | null;
  category: EmailCampaignCategory;
  category_display?: string;
  audience: EmailCampaignAudience;
  audience_display?: string;
  subject: string;
  preheader: string;
  greeting: string;
  intro_body: string;
  highlight_items: string;
  cta_label: string;
  cta_url: string;
  outro_body: string;
  signature: string;
  last_sent_at: string | null;
  last_sent_count: number;
}

export interface CmsTestimonial {
  id: number;
  name: string;
  role: string;
  role_type: 'VOLUNTEER' | 'STUDENT' | 'PARENT' | 'COORDINATOR';
  quote: string;
  avatar_url: string;
  location: string;
  rating: number;
  is_featured: boolean;
  is_published: boolean;
  order: number;
}

export interface CmsFaq {
  id: number;
  question: string;
  answer: string;
  category: string;
  order: number;
  is_published: boolean;
}

export interface CmsMilestone {
  id: number;
  year: string;
  title: string;
  description: string;
  order: number;
  is_active: boolean;
}

export interface CmsPartner {
  id: number;
  name: string;
  category: string;
  category_display?: string;
  description: string;
  website_url: string;
  logo?: string | null;
  logo_url: string;
  logo_display?: string;
  is_active: boolean;
  order: number;
}

export interface CmsContact {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  is_addressed: boolean;
  created_at: string;
}

export interface CmsBoardMember {
  id: number;
  user: number | null;
  user_email?: string;
  display_name: string;
  effective_name?: string;
  position: string;
  position_display?: string;
  custom_title: string;
  effective_title?: string;
  pole: string;
  mandate_period: string;
  photo_url: string;
  effective_photo_url?: string;
  bio: string;
  order: number;
  is_active: boolean;
}

export interface CmsHeroSlide {
  id: number;
  badge: string;
  title: string;
  subtitle: string;
  image_url: string;
  tag_left: string;
  tag_right: string;
  order: number;
  is_active: boolean;
}
