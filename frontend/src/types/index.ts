export type UserRole =
  | 'VISITOR'
  | 'PARENT'
  | 'TEACHER'
  | 'STUDENT'
  | 'VOLUNTEER'
  | 'COORDINATOR'
  | 'CITY_MANAGER'
  | 'ISLAND_MANAGER'
  | 'SAFEGUARDING_OFFICER'
  | 'FINANCIAL_OFFICER'
  | 'TECH'
  | 'ADMIN';

export type Island = 'NGAZIDJA' | 'NDZUWANI' | 'MWALI' | 'FRANCE' | 'AUTRE';

export type UserGender = 'UNSPECIFIED' | 'FEMALE' | 'MALE';

export interface IslandEntity {
  id: number;
  code: 'NGAZIDJA' | 'NDZUWANI' | 'MWALI';
  name: string;
  is_active: boolean;
  cities_count?: number;
}

export interface CityEntity {
  id: number;
  island: number;
  island_code: string;
  island_name: string;
  name: string;
  normalized_name?: string;
  is_active: boolean;
  has_municipal_office?: boolean;
}

export interface OfficeEntity {
  id: number;
  code: string;
  name: string;
  office_type: 'ISLAND' | 'MUNICIPAL';
  office_type_display: string;
  island: number | null;
  city: number | null;
  city_name?: string;
  effective_island_id?: number | null;
  effective_island_code?: string;
  effective_island_name?: string;
  is_active: boolean;
  email?: string;
  phone?: string;
  address?: string;
  description?: string;
  managers_count?: number;
  students_count?: number;
  mentors_count?: number;
  active_pairings_count?: number;
}

export interface OfficeUserEntity {
  id: number;
  user: number;
  user_email: string;
  user_name: string;
  user_role: UserRole;
  user_role_display: string;
  user_is_active: boolean;
  office: number;
  office_name: string;
  office_code: string;
  office_type: 'ISLAND' | 'MUNICIPAL';
  island_name?: string;
  city_name?: string;
  title?: string;
  can_validate_registrations: boolean;
  can_manage_municipal_offices: boolean;
  can_assign_mentors: boolean;
  can_authorize_cross_territory: boolean;
  can_view_reports: boolean;
  can_submit_reports: boolean;
  can_manage_staff: boolean;
  is_active: boolean;
  assigned_at?: string;
}

export interface TerritorialScopeInfo {
  level: 'NATIONAL' | 'ISLAND' | 'MUNICIPAL' | 'USER' | 'NONE';
  is_national: boolean;
  is_manager: boolean;
  island_ids: number[];
  city_ids: number[];
  office_ids: number[];
  primary_office?: {
    id: number;
    code: string;
    name: string;
    office_type: 'ISLAND' | 'MUNICIPAL';
    island_id?: number | null;
    island_code?: string;
    island_name?: string;
    city_id?: number | null;
    city_name?: string;
  } | null;
  island_name?: string;
  island_code?: string;
  city_name?: string;
  permissions: {
    can_validate_registrations: boolean;
    can_manage_municipal_offices: boolean;
    can_assign_mentors: boolean;
    can_authorize_cross_territory: boolean;
    can_view_reports: boolean;
    can_submit_reports: boolean;
    can_manage_staff: boolean;
  };
  assignments?: OfficeUserEntity[];
}

export interface TerritorialReportEntity {
  id: number;
  office: number;
  office_name: string;
  office_type: 'ISLAND' | 'MUNICIPAL';
  city_name?: string;
  island_name?: string;
  recipient_office?: number | null;
  recipient_office_name?: string;
  submitted_by_name?: string;
  period_label: string;
  title: string;
  summary: string;
  challenges?: string;
  recommendations?: string;
  metrics_snapshot?: {
    students_count?: number;
    mentors_count?: number;
    active_pairings_count?: number;
  };
  status: 'DRAFT' | 'SUBMITTED' | 'ACKNOWLEDGED';
  status_display: string;
  reviewed_by_name?: string;
  review_notes?: string;
  submitted_at: string;
  reviewed_at?: string | null;
}

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  role_display: string;
  gender?: UserGender;
  gender_display?: string;
  birth_date?: string | null;
  phone?: string;
  island: Island;
  island_display: string;
  city?: string;
  origin_city?: number | null;
  origin_city_name?: string;
  origin_island_code?: string;
  origin_island_name?: string;
  origin_verified?: boolean;
  current_city?: number | null;
  current_city_name?: string;
  territorial_scope?: TerritorialScopeInfo;
  email_verified?: boolean;
  is_verified: boolean;
  is_association_member?: boolean;
  can_register_families?: boolean;
  created_by?: number | null;
  safeguarding_signed: boolean;
  mentor_profile_completed?: boolean;
  has_active_pairing?: boolean;
  identity_locked?: boolean;
  avatar?: string | null;
  avatar_url?: string;
  avatar_display?: string;
  bio?: string;
  date_joined: string;
  is_staff?: boolean;
  is_superuser?: boolean;
}

export interface Subject {
  id: number;
  name: string;
  category: string;
  is_active: boolean;
}

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true },
  { id: 2, name: 'Français', category: 'Lettres', is_active: true },
  { id: 3, name: 'Sciences & SVT', category: 'Sciences', is_active: true },
  { id: 4, name: 'Physique-Chimie', category: 'Sciences', is_active: true },
  { id: 5, name: 'Histoire-Géographie', category: 'Humanités', is_active: true },
  { id: 6, name: 'Anglais', category: 'Langues', is_active: true },
  { id: 7, name: 'Arabe', category: 'Langues', is_active: true },
];

export interface Student {
  id: number;
  anonymous_code: string;
  first_name: string;
  last_name: string;
  full_name?: string;
  birth_year?: number;
  school_level: 'PRIMAIRE' | 'COLLEGE' | 'LYCEE';
  school_level_display: string;
  grade: string;
  island: Island;
  island_display: string;
  city: string;
  origin_city?: number | null;
  origin_city_name?: string;
  origin_island_code?: string;
  origin_island_name?: string;
  origin_verified?: boolean;
  current_city?: number | null;
  current_city_name?: string;
  registration_status?: 'PENDING' | 'VALIDATED' | 'REJECTED';
  registration_status_display?: string;
  school_name?: string;
  school_year?: string;
  parent: number;
  created_by?: number | null;
  created_by_name?: string;
  parental_consent_granted: boolean;
  consent_date: string;
  created_at: string;
}

export interface SupportRequest {
  id: number;
  student: number;
  student_details: Student;
  requested_by: number;
  created_by?: number | null;
  created_by_name?: string;
  intake_channel?: 'ONLINE' | 'OFFICE' | 'PHONE' | 'IMPORT';
  intake_channel_display?: string;
  subjects: number[];
  subjects_details: Subject[];
  difficulties_description: string;
  pedagogical_goals: string;
  format_preference: 'REMOTE' | 'IN_PERSON' | 'EITHER';
  format_preference_display: string;
  availabilities: string;
  urgency: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXAM';
  urgency_display: string;
  status: 'PENDING' | 'VALIDATED' | 'IN_MATCHING' | 'MATCHED' | 'CLOSED' | 'REJECTED' | 'REASSIGNMENT_REQUESTED';
  status_display: string;
  change_reason?: string;
  coordinator_notes?: string;
  created_at: string;
  updated_at: string;
}

export type MentorType = 'pair_eleve' | 'etudiant' | 'diplome_pro';
export type InstitutionType = '' | 'LYCEE' | 'UNIVERSITE' | 'ENTREPRISE' | 'ASSOCIATION' | 'AUTRE';

export interface VolunteerProfile {
  id: number;
  user: number;
  user_details: User;
  subjects: number[];
  subjects_details: Subject[];
  levels_can_teach: 'PRIMAIRE' | 'COLLEGE' | 'LYCEE' | 'TOUS';
  levels_can_teach_display: string;
  languages: string;
  profession_or_studies: string;
  experience: string;
  availabilities: string;
  hours_per_week: number;
  verification_status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  verification_status_display: string;
  is_available_for_new_student: boolean;
  mentor_type?: MentorType;
  mentor_type_display?: string;
  institution_name?: string;
  institution_type?: InstitutionType;
  institution_type_display?: string;
  institution_verified?: boolean;
  share_hours_with_institution?: boolean;
  allow_bonus_attestation?: boolean;
  consent_updated_at?: string | null;
  origin_city?: number | null;
  origin_city_name?: string;
  origin_island_code?: string;
  origin_island_name?: string;
  origin_verified?: boolean;
  current_city?: number | null;
  current_city_name?: string;
  created_at: string;
}

export interface PublicMission {
  id: number;
  title: string;
  publisher_type?: 'ORGANIZATION' | 'INDIVIDUAL';
  publisher_type_display?: string;
  organization_type?: 'PUBLIC_SCHOOL' | 'PRIVATE_SCHOOL' | 'ASSOCIATION' | 'ENTERPRISE' | 'COMMUNITY' | 'OTHER';
  organization_type_display?: string;
  individual_role?: 'PARENT' | 'STUDENT' | 'TEACHER' | 'CITIZEN';
  individual_role_display?: string;
  published_by?: string;
  organization_name?: string;
  organization_description?: string;
  contact_email?: string;
  contact_phone?: string;
  creator?: number;
  activity_type?: string;
  target_public?: string;
  subject: number;
  subject_name: string;
  school_level: string;
  island: string;
  city: string;
  intervention_zone_details?: string;
  format: 'REMOTE' | 'IN_PERSON' | 'EITHER';
  format_display: string;
  prerequisites?: string;
  description: string;
  presentation_full?: string;
  steps_to_join?: string;
  practical_details?: string;
  benefits?: string;
  expected_commitment: string;
  mentors_needed?: number;
  status: 'OPEN' | 'FILLED' | 'CLOSED';
  status_display: string;
  deadline?: string;
  start_date?: string;
  end_date?: string;
  created_at: string;
  applications_count: number;
}

export interface LiaisonNote {
  id: number;
  pairing: number;
  author: number;
  author_name: string;
  author_role: string;
  message: string;
  created_at: string;
}

export interface LearningObjective {
  id: number;
  student: number;
  subject: number;
  subject_name?: string;
  description: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'ACHIEVED' | 'NEEDS_REVISION';
  status_display?: string;
  target_date?: string;
  evaluation_notes?: string;
  created_at?: string;
}

export interface Pairing {
  id: number;
  student: number;
  student_details: Student;
  volunteer: number;
  volunteer_details: User;
  coordinator?: number;
  coordinator_details?: User;
  subject: number;
  subject_details: Subject;
  support_request?: number;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED' | 'REASSIGNMENT_REQUESTED';
  status_display: string;
  change_reason?: string;
  start_date: string;
  end_date?: string;
  weekly_frequency: string;
  general_goals?: string;
  assignment_scope?: 'SAME_CITY' | 'INTERCOMMUNAL' | 'INTERISLAND' | 'UNSPECIFIED';
  assignment_scope_display?: string;
  is_cross_territory?: boolean;
  cross_territory_authorized_by_name?: string;
  cross_territory_reason?: string;
  origin_office_name?: string;
  notes?: LiaisonNote[];
  created_at: string;
  updated_at: string;
}

export interface TutoringSession {
  id: number;
  pairing: number;
  pairing_details?: Pairing;
  title: string;
  scheduled_at: string;
  duration_minutes: number;
  mode: 'REMOTE' | 'IN_PERSON';
  mode_display: string;
  location_or_link: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'MISSED';
  status_display: string;
  cancellation_reason?: string;
  report?: SessionReport;
  created_at: string;
}

export interface SessionReport {
  id: number;
  session: number;
  attendance: 'PRESENT' | 'ABSENT_JUSTIFIED' | 'ABSENT_UNJUSTIFIED';
  attendance_display: string;
  duration_actual_minutes: number;
  topics_covered: string;
  exercises_done?: string;
  understanding_level: number;
  understanding_level_display: string;
  remaining_difficulties?: string;
  next_steps?: string;
  encountered_issues?: string[];
  encountered_issues_labels?: string[];
  mentoring_positives?: string[];
  mentoring_positives_labels?: string[];
  improvement_suggestions?: string;
  liaison_note_updated?: boolean;
  admin_follow_up_status?: 'NONE' | 'IN_REVIEW' | 'RESOLVED';
  admin_follow_up_status_display?: string;
  admin_notes?: string;
  admin_reviewed_by_name?: string;
  admin_reviewed_at?: string | null;
  submitted_at: string;
}

export interface KeyMetric {
  id: number;
  label: string;
  value: string;
  icon: string;
  image_url?: string;
  description?: string;
}

export interface SiteSettings {
  id?: number;
  hero_badge: string;
  hero_title: string;
  hero_subtitle: string;
  hero_image: string;
  hero_tag_left: string;
  hero_tag_right: string;
  about_badge: string;
  about_title: string;
  about_content: string;
  about_image: string;
  about_badge_image: string;
  about_caption: string;
  director_name: string;
  director_role: string;
  director_photo: string;
  director_quote: string;
  director_message: string;
  cta_title: string;
  cta_subtitle: string;
  families_image: string;
  community_image: string;
  success_image: string;
  donation_url: string;
  facebook_url: string;
  instagram_url: string;
  tiktok_url: string;
  youtube_url: string;
  updated_at?: string;
}

export interface Article {
  id: number;
  title: string;
  slug: string;
  category: 'NEWS' | 'PEDAGOGY' | 'COMMUNITY';
  category_display: string;
  excerpt: string;
  content: string;
  image_url?: string;
  author_name: string;
  published_at: string;
}

export interface Testimonial {
  id: number;
  name: string;
  role: string;
  role_type?: 'VOLUNTEER' | 'STUDENT' | 'PARENT' | 'COORDINATOR';
  role_type_display?: string;
  quote: string;
  location: string;
  photo?: string;
  avatar_url?: string;
  photo_display?: string;
  mission?: number;
  mission_title?: string;
  rating?: number;
  is_featured?: boolean;
}

export interface FAQItem {
  id: number;
  question: string;
  answer: string;
  category: string;
}

export interface Alert {
  id: number;
  alert_type: string;
  alert_type_display: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  severity_display: string;
  pairing?: number;
  student?: number;
  title: string;
  description: string;
  is_resolved: boolean;
  assigned_to?: number;
  assigned_to_name?: string;
  resolution_notes?: string;
  created_at: string;
  resolved_at?: string;
}

export interface Partner {
  id: number;
  name: string;
  category: 'INSTITUTIONAL' | 'EDUCATION' | 'ASSOCIATION' | 'CORPORATE' | 'TECH';
  category_display?: string;
  logo?: string | null;
  logo_url?: string;
  logo_display?: string;
  website_url?: string;
  description?: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string;
  order: number;
  is_active: boolean;
  created_at: string;
}

export interface Milestone {
  id: number;
  year: string;
  title: string;
  tag: string;
  description: string;
  order: number;
  is_active: boolean;
  created_at: string;
}

export type BoardPosition =
  | 'PRESIDENT'
  | 'VICE_PRESIDENT'
  | 'SECRETARY'
  | 'DEPUTY_SECRETARY'
  | 'TREASURER'
  | 'DEPUTY_TREASURER'
  | 'BOARD_MEMBER';

export interface BoardMember {
  id: number;
  user?: number | null;
  user_email?: string;
  user_role?: string;
  display_name: string;
  effective_name: string;
  position: BoardPosition;
  position_display: string;
  custom_title: string;
  effective_title: string;
  pole: string;
  mandate_period: string;
  photo_url: string;
  effective_photo_url?: string;
  bio: string;
  order: number;
  is_active: boolean;
  created_at?: string;
}

export interface HeroSlide {
  id: number;
  badge: string;
  title: string;
  subtitle: string;
  image_url: string;
  tag_left: string;
  tag_right: string;
  order: number;
  is_active: boolean;
  created_at?: string;
}

