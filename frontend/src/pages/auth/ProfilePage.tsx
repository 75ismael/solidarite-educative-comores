import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { apiClient, formatApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { InstitutionType, Island, MentorType, User, UserGender, VolunteerProfile } from '../../types';
import { getDefaultAvatarByGender } from '../../utils/avatar';
import { OriginCitySelector } from '../../components/OriginResidenceSelector';
import { TerritorialBanner } from '../../components/TerritorialBanner';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Building2,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Save,
  Share2,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';

const GENDER_OPTIONS: { value: 'FEMALE' | 'MALE'; label: string; hint: string }[] = [
  { value: 'FEMALE', label: 'Femme', hint: 'Avatar femme attribué automatiquement' },
  { value: 'MALE', label: 'Homme', hint: 'Avatar homme attribué automatiquement' },
];

const ISLAND_OPTIONS: { value: Island; label: string }[] = [
  { value: 'NGAZIDJA', label: 'Grande Comore (Ngazidja)' },
  { value: 'NDZUWANI', label: 'Anjouan (Ndzuwani)' },
  { value: 'MWALI', label: 'Mohéli (Mwali)' },
  { value: 'FRANCE', label: 'France / Diaspora' },
  { value: 'AUTRE', label: 'Autre' },
];

export const ProfilePage: React.FC = () => {
  const { user, isAuthenticated, isLoading, updateUser } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<UserGender>('UNSPECIFIED');
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone] = useState('');
  const [island, setIsland] = useState<Island>('NGAZIDJA');
  const [city, setCity] = useState('');
  const [originCityId, setOriginCityId] = useState<number | null>(null);
  const [bio, setBio] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showIdentityErrorBox, setShowIdentityErrorBox] = useState(false);

  const [mentorProfile, setMentorProfile] = useState<VolunteerProfile | null>(null);
  const [mentorType, setMentorType] = useState<MentorType>('diplome_pro');
  const [institutionName, setInstitutionName] = useState('');
  const [institutionType, setInstitutionType] = useState<InstitutionType>('');
  const [shareHoursWithInstitution, setShareHoursWithInstitution] = useState(false);
  const [allowBonusAttestation, setAllowBonusAttestation] = useState(false);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentFeedback, setConsentFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  type ContactField = 'EMAIL' | 'PHONE';
  interface PendingContactChange {
    id: number;
    challenge_token: string;
    field: ContactField;
    new_value: string;
    expires_at: string;
  }

  const [pendingChanges, setPendingChanges] = useState<Partial<Record<ContactField, PendingContactChange>>>({});
  const [editingContactField, setEditingContactField] = useState<ContactField | null>(null);
  const [newContactValue, setNewContactValue] = useState('');
  const [verificationCode, setVerificationCode] = useState<Record<ContactField, string>>({
    EMAIL: '',
    PHONE: '',
  });
  const [contactBusy, setContactBusy] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const syncFormFromUser = (u: User) => {
    setFirstName(u.first_name || '');
    setLastName(u.last_name || '');
    const userGender = u.gender || 'UNSPECIFIED';
    setGender(userGender);
    setBirthDate(u.birth_date ? String(u.birth_date).slice(0, 10) : '');
    setPhone(u.phone || '');
    setIsland(u.island || 'NGAZIDJA');
    setCity(u.city || '');
    setOriginCityId(u.origin_city ?? null);
    setBio(u.bio || '');
    setAvatarPreview(
      userGender === 'FEMALE' || userGender === 'MALE'
        ? getDefaultAvatarByGender(userGender)
        : u.avatar_display || getDefaultAvatarByGender('UNSPECIFIED', u.first_name)
    );
  };

  useEffect(() => {
    if (user) {
      syncFormFromUser(user);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!isAuthenticated) return;
    apiClient
      .get<User>('/auth/me/')
      .then((res) => {
        updateUser(res.data);
        syncFormFromUser(res.data);
        if (res.data.role === 'VOLUNTEER') {
          apiClient
            .get<VolunteerProfile>('/volunteering/profile/me/')
            .then((vpRes) => {
              const vp = vpRes.data;
              if (vp && !Array.isArray(vp) && typeof vp.id === 'number') {
                setMentorProfile(vp);
                setMentorType(vp.mentor_type || 'diplome_pro');
                setInstitutionName(vp.institution_name || '');
                setInstitutionType(vp.institution_type || '');
                setShareHoursWithInstitution(Boolean(vp.share_hours_with_institution));
                setAllowBonusAttestation(Boolean(vp.allow_bonus_attestation));
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

    apiClient
      .get<PendingContactChange[]>('/auth/contact-change/')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        const map: Partial<Record<ContactField, PendingContactChange>> = {};
        for (const item of list) {
          if (!map[item.field]) {
            map[item.field] = item;
          }
        }
        setPendingChanges(map);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-slate-600 text-sm">
        <div className="w-8 h-8 border-[3px] border-[#0E7C86]/25 border-t-[#0E7C86] rounded-full animate-spin" />
        <span>Chargement de votre profil...</span>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const canEditIdentityDirectly =
    user.role === 'ADMIN' ||
    user.role === 'TECH' ||
    user.role === 'COORDINATOR' ||
    Boolean(user.is_superuser);
  const isIdentityLocked =
    !canEditIdentityDirectly &&
    Boolean(user.identity_locked || user.is_verified || user.has_active_pairing);

  const handleGenderChange = (nextGender: 'FEMALE' | 'MALE') => {
    if (isIdentityLocked) return;
    setGender(nextGender);
    setAvatarPreview(getDefaultAvatarByGender(nextGender));
    if (feedback && !feedback.ok) {
      setFeedback(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isIdentityLocked && gender !== 'FEMALE' && gender !== 'MALE') {
      setFeedback({
        ok: false,
        text: 'Veuillez choisir votre sexe (Femme ou Homme) afin que votre avatar soit attribué.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      const payload: Record<string, unknown> = {
        island,
        city: city.trim(),
        ...(user.origin_verified ? {} : { origin_city: originCityId }),
        bio: bio.trim(),
        avatar_url: '',
        remove_avatar: true,
      };
      if (!isIdentityLocked) {
        payload.first_name = firstName.trim();
        payload.last_name = lastName.trim();
        payload.gender = gender;
        payload.birth_date = birthDate.trim() || null;
      }

      const res = await apiClient.patch<User>('/auth/me/', payload);

      updateUser(res.data);
      syncFormFromUser(res.data);

      if (mentorProfile) {
        const vpRes = await apiClient.patch<VolunteerProfile>('/volunteering/profile/me/', {
          mentor_type: mentorType,
          institution_name: institutionName.trim(),
          institution_type: institutionType,
        });
        if (vpRes.data && typeof vpRes.data.id === 'number') {
          setMentorProfile(vpRes.data);
          setMentorType(vpRes.data.mentor_type || 'diplome_pro');
          setInstitutionName(vpRes.data.institution_name || '');
          setInstitutionType(vpRes.data.institution_type || '');
        }
      }

      setFeedback({ ok: true, text: 'Votre profil et votre avatar ont bien été enregistrés.' });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Impossible de mettre à jour votre profil.') });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleInstitutionalConsent = async (
    field: 'share_hours_with_institution' | 'allow_bonus_attestation',
    nextValue: boolean
  ) => {
    if (!mentorProfile || consentSaving) return;
    setConsentSaving(true);
    setConsentFeedback(null);
    try {
      const res = await apiClient.patch<VolunteerProfile>('/volunteering/profile/me/', {
        [field]: nextValue,
      });
      const updated = res.data;
      if (updated && typeof updated.id === 'number') {
        setMentorProfile(updated);
        setShareHoursWithInstitution(Boolean(updated.share_hours_with_institution));
        setAllowBonusAttestation(Boolean(updated.allow_bonus_attestation));
      } else if (field === 'share_hours_with_institution') {
        setShareHoursWithInstitution(nextValue);
      } else {
        setAllowBonusAttestation(nextValue);
      }
      setConsentFeedback({
        ok: true,
        text: nextValue
          ? 'Préférence de partage enregistrée.'
          : 'Partage révoqué avec effet immédiat : aucune attestation institutionnelle ne pourra être générée sans votre accord.',
      });
    } catch (err) {
      setConsentFeedback({
        ok: false,
        text: formatApiError(err, 'Impossible de mettre à jour vos préférences de partage.'),
      });
    } finally {
      setConsentSaving(false);
    }
  };

  const openContactEditor = (field: ContactField) => {
    setContactFeedback(null);
    setEditingContactField(field);
    setNewContactValue(
      pendingChanges[field]?.new_value || (field === 'EMAIL' ? user.email || '' : user.phone || '')
    );
  };

  const requestContactVerification = async (field: ContactField, explicitValue?: string) => {
    const val = (explicitValue ?? newContactValue).trim();
    if (!val) {
      setContactFeedback({
        ok: false,
        text:
          field === 'EMAIL'
            ? 'Veuillez saisir une nouvelle adresse e-mail.'
            : 'Veuillez saisir un nouveau numéro de téléphone / WhatsApp.',
      });
      return;
    }

    setContactBusy(true);
    setContactFeedback(null);
    try {
      const res = await apiClient.post<{
        detail: string;
        request: PendingContactChange;
      }>('/auth/contact-change/request/', {
        field,
        new_value: val,
      });
      setPendingChanges((prev) => ({ ...prev, [field]: res.data.request }));
      setEditingContactField(null);
      setVerificationCode((prev) => ({ ...prev, [field]: '' }));
      setContactFeedback({ ok: true, text: res.data.detail });
    } catch (err) {
      setContactFeedback({
        ok: false,
        text: formatApiError(err, "Impossible d'envoyer le code de vérification."),
      });
    } finally {
      setContactBusy(false);
    }
  };

  const confirmContactVerification = async (field: ContactField) => {
    const reqObj = pendingChanges[field];
    const code = (verificationCode[field] || '').trim();
    if (!reqObj || !code) {
      setContactFeedback({ ok: false, text: 'Veuillez saisir le code de vérification à 6 chiffres.' });
      return;
    }

    setContactBusy(true);
    setContactFeedback(null);
    try {
      const res = await apiClient.post<{ detail: string; user: User }>(
        '/auth/contact-change/confirm/',
        {
          challenge_token: reqObj.challenge_token,
          code,
        }
      );
      updateUser(res.data.user);
      syncFormFromUser(res.data.user);
      setPendingChanges((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
      setVerificationCode((prev) => ({ ...prev, [field]: '' }));
      setContactFeedback({ ok: true, text: res.data.detail });
    } catch (err) {
      setContactFeedback({
        ok: false,
        text: formatApiError(err, 'Code invalide ou expiré.'),
      });
    } finally {
      setContactBusy(false);
    }
  };

  const cancelPendingContactChange = async (field: ContactField) => {
    const reqObj = pendingChanges[field];
    if (!reqObj) return;
    setContactBusy(true);
    try {
      await apiClient.delete(`/auth/contact-change/${reqObj.challenge_token}/`);
      setPendingChanges((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
      setVerificationCode((prev) => ({ ...prev, [field]: '' }));
      setContactFeedback(null);
    } catch (err) {
      setContactFeedback({
        ok: false,
        text: formatApiError(err, "Impossible d'annuler la demande."),
      });
    } finally {
      setContactBusy(false);
    }
  };

  const residenceModified =
    island !== (user.island || 'NGAZIDJA') || city.trim() !== (user.city || '').trim();
  const showResidencePairingNotice = Boolean(user.has_active_pairing && residenceModified);

  const displayName = `${firstName || user.first_name || ''} ${lastName || user.last_name || ''}`.trim() || user.username;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();

  const CARD_CLS =
    'bg-white text-[#111827] rounded-[20px] border border-[rgba(0,0,0,0.08)] shadow-none';
  const INPUT_CLS =
    'w-full rounded-xl border border-[#D1D5DB] px-3.5 py-2.5 text-sm text-[#111827] bg-white focus:border-[#0A6B74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74]/25';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6" style={{ colorScheme: 'light' }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A6B74] hover:text-[#08565E] transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74]"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour à mon tableau de bord
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {user.is_association_member && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] text-[11px] font-semibold">
              <Award className="w-3 h-3" />
              Membre adhérent
            </span>
          )}
          {user.safeguarding_signed && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] text-[11px] font-semibold">
              <ShieldCheck className="w-3 h-3" />
              Charte signée
            </span>
          )}
        </div>
      </div>

      <div className={`${CARD_CLS} overflow-hidden`}>
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          <div className="space-y-1 border-b border-[rgba(0,0,0,0.06)] pb-4">
            <h1 className="font-sans text-2xl font-bold tracking-[-0.02em] text-[#111827]">
              Mon profil &amp; mon avatar
            </h1>
            <p className="text-xs sm:text-sm text-[#4B5563]">
              Mettez à jour vos coordonnées, votre présentation et choisissez votre sexe pour attribuer automatiquement votre avatar.
            </p>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl text-xs sm:text-sm border flex items-start gap-2.5 ${
                feedback.ok
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Avatar unique synchronisé avec le sexe sélectionné */}
          <div className="p-5 rounded-2xl border border-[#E5E7EB] bg-[#F5F5F7]/70 flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative shrink-0 self-start sm:self-center">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt={displayName}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover object-top border-2 border-[#0A6B74]/30 bg-white"
                />
              ) : (
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#12355B] text-white flex items-center justify-center font-sans font-bold text-2xl border-2 border-[#0A6B74]/30">
                  {initials || <UserIcon className="w-9 h-9" />}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2.5">
              <div>
                <div className="text-sm font-bold text-[#111827]">Avatar du profil</div>
                <p className="text-xs text-[#4B5563] leading-relaxed mt-0.5">
                  L&apos;application attribue automatiquement votre avatar en fonction du sexe sélectionné ci-dessous.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#0A6B74]">
                {gender === 'FEMALE' || gender === 'MALE'
                  ? `Avatar attribué : ${GENDER_OPTIONS.find((g) => g.value === gender)?.label}`
                  : 'Sélectionnez Femme ou Homme ci-dessous'}
              </div>
            </div>
          </div>

          {/* Identité personnelle (verrouillée après validation du compte ou binôme actif) */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-[#F5F5F7]/40 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-[0.08em] text-[#111827]">
                  Identité personnelle
                </span>
                {isIdentityLocked && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] text-[11px] font-semibold">
                    <Lock className="w-3 h-3" />
                    Identité vérifiée
                  </span>
                )}
              </div>

              {isIdentityLocked && (
                <button
                  type="button"
                  onClick={() => setShowIdentityErrorBox((prev) => !prev)}
                  className="text-xs font-semibold text-[#0A6B74] hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74]"
                >
                  Signaler une erreur sur mon identité
                </button>
              )}
            </div>

            {isIdentityLocked && showIdentityErrorBox && (
              <div
                role="note"
                className="p-3.5 rounded-xl bg-white border border-[#E5E7EB] text-xs text-[#374151] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <p className="leading-relaxed">
                  Votre identité est verrouillée après validation du compte afin de garantir la fiabilité des dossiers et des attestations. Un coordinateur ou administrateur doit valider toute rectification.
                </p>
                <Link
                  to="/contact?objet=identite"
                  className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-full bg-[#F5F5F7] hover:bg-[#E5E7EB] text-[#111827] border border-[#D1D5DB] font-semibold whitespace-nowrap shrink-0"
                >
                  Contacter la coordination
                </Link>
              </div>
            )}

            {/* Choix du sexe (Femme / Homme) sans aperçu d'image dupliqué */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#111827]">
                Sexe * <span className="font-normal text-[#4B5563]">(attribue votre avatar automatiquement)</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {GENDER_OPTIONS.map((opt) => {
                  const selected = gender === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isIdentityLocked}
                      aria-pressed={selected}
                      onClick={() => handleGenderChange(opt.value)}
                      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] ${
                        isIdentityLocked ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'
                      } ${
                        selected
                          ? 'border-[#0A6B74] bg-[#0A6B74]/10 text-[#111827]'
                          : 'border-[#E5E7EB] bg-white hover:bg-[#F5F5F7] text-[#111827]'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-[#111827]">{opt.label}</div>
                        <div className="text-[11px] text-[#4B5563] mt-0.5">{opt.hint}</div>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          selected ? 'border-[#0A6B74] bg-[#0A6B74]' : 'border-[#D1D5DB] bg-white'
                        }`}
                      >
                        {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="profile-first-name" className="block text-xs font-semibold text-[#111827] mb-1.5">
                  Prénom *
                </label>
                <input
                  id="profile-first-name"
                  type="text"
                  required
                  disabled={isIdentityLocked}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={`${INPUT_CLS} disabled:bg-[#F5F5F7] disabled:text-[#4B5563] disabled:cursor-not-allowed`}
                />
              </div>

              <div>
                <label htmlFor="profile-last-name" className="block text-xs font-semibold text-[#111827] mb-1.5">
                  Nom *
                </label>
                <input
                  id="profile-last-name"
                  type="text"
                  required
                  disabled={isIdentityLocked}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={`${INPUT_CLS} disabled:bg-[#F5F5F7] disabled:text-[#4B5563] disabled:cursor-not-allowed`}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="profile-birth-date" className="block text-xs font-semibold text-[#111827] mb-1.5">
                  Date de naissance <span className="font-normal text-[#4B5563]">(optionnel — pour les vœux d&apos;anniversaire)</span>
                </label>
                <input
                  id="profile-birth-date"
                  type="date"
                  disabled={isIdentityLocked}
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full sm:w-64 rounded-xl border border-[#D1D5DB] px-3.5 py-2.5 text-sm text-[#111827] bg-white focus:border-[#0A6B74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74]/25 disabled:bg-[#F5F5F7] disabled:text-[#4B5563] disabled:cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          {/* Section Territoriale unifiée : badges de contexte regroupés en haut, puis origine & résidence */}
          <section
            aria-label="Territoire et rattachement"
            className="rounded-2xl border border-[#E5E7EB] bg-[#F5F5F7]/60 p-4 sm:p-5 space-y-4"
          >
            <div className="space-y-2.5 pb-3 border-b border-[#E5E7EB]">
              <div className="text-xs font-bold uppercase tracking-[0.08em] text-[#0A6B74]">
                Territoire &amp; rattachement
              </div>
              <TerritorialBanner user={user} variant="compact-light" className="w-full" />
            </div>

            <OriginCitySelector
              originCityId={originCityId}
              onChangeOriginCity={(id) => setOriginCityId(id)}
              originVerified={Boolean(user.origin_verified)}
              changeRequestAction={
                <Link
                  to="/contact?objet=rattachement"
                  className="font-semibold text-[#0A6B74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] rounded"
                >
                  Demander un changement de rattachement
                </Link>
              }
            />

            <div className="rounded-2xl p-4 sm:p-5 space-y-3.5 bg-white border border-[#E5E7EB]">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB]">
                <span className="text-xs sm:text-sm font-bold flex items-center gap-1.5 text-[#111827]">
                  <MapPin className="w-4 h-4 text-[#0A6B74]" />
                  Résidence actuelle
                </span>
                <span className="text-[11px] text-[#4B5563]">
                  Lieu où vous résidez actuellement (Comores ou diaspora)
                </span>
              </div>

              {showResidencePairingNotice && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-xs font-medium flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Ce changement sera signalé à votre coordination.</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-residence-island" className="block text-xs font-semibold text-[#4B5563] mb-1.5">
                    Île / Localisation (résidence actuelle)
                  </label>
                  <select
                    id="profile-residence-island"
                    value={island}
                    onChange={(e) => setIsland(e.target.value as Island)}
                    className={INPUT_CLS}
                  >
                    {ISLAND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="profile-residence-city" className="block text-xs font-semibold text-[#4B5563] mb-1.5">
                    Ville / Village (résidence actuelle)
                  </label>
                  <input
                    id="profile-residence-city"
                    type="text"
                    placeholder="Moroni, Mutsamudu, Fomboni..."
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
              </div>
            </div>
          </section>

          {mentorProfile && (
            <section
              aria-label="Profil de mentorat et établissement"
              className="rounded-2xl border border-[#E5E7EB] bg-[#F5F5F7]/60 p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-[#0A6B74]">
                  <GraduationCap className="w-4 h-4" />
                  <span>Profil de mentorat &amp; Établissement</span>
                </div>
                {mentorProfile.institution_verified ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                    <CheckCircle2 className="w-3 h-3" />
                    Établissement vérifié
                  </span>
                ) : institutionName.trim() ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                    Non vérifié
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white text-[#4B5563] border border-[#E5E7EB]">
                    Rattachement optionnel
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="profile-mentor-type" className="block text-xs font-semibold text-[#4B5563] mb-1.5">
                    Type de mentorat
                  </label>
                  <select
                    id="profile-mentor-type"
                    value={mentorType}
                    onChange={(e) => setMentorType(e.target.value as MentorType)}
                    className={INPUT_CLS}
                  >
                    <option value="pair_eleve">Pair / Élève mentor (lycéen·ne)</option>
                    <option value="etudiant">Étudiant·e</option>
                    <option value="diplome_pro">Diplômé·e / Actif·ve</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="profile-institution-type" className="block text-xs font-semibold text-[#4B5563] mb-1.5">
                    Type d&apos;établissement
                  </label>
                  <select
                    id="profile-institution-type"
                    value={institutionType}
                    onChange={(e) => setInstitutionType(e.target.value as InstitutionType)}
                    className={INPUT_CLS}
                  >
                    <option value="">Non précisé</option>
                    <option value="LYCEE">Lycée</option>
                    <option value="UNIVERSITE">Université / Grande école</option>
                    <option value="ENTREPRISE">Entreprise</option>
                    <option value="ASSOCIATION">Association</option>
                    <option value="AUTRE">Autre structure</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="profile-institution-name" className="block text-xs font-semibold text-[#4B5563] mb-1.5">
                    Établissement / Institution (optionnel)
                  </label>
                  <input
                    id="profile-institution-name"
                    type="text"
                    placeholder="Ex. Université des Comores, Lycée..."
                    value={institutionName}
                    onChange={(e) => setInstitutionName(e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <p className="text-[11px] text-[#4B5563] leading-relaxed">
                Distinct de votre ville d&apos;origine et de votre résidence actuelle. Toute modification du nom d&apos;établissement réinitialise sa validation jusqu&apos;à vérification par la coordination.
              </p>
            </section>
          )}

          {/* Présentation unique */}
          <div>
            <label htmlFor="profile-bio" className="block text-xs font-semibold text-[#111827] mb-1.5">
              Présentation / Biographie courte
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              placeholder="Présentez en quelques lignes votre parcours, vos engagements ou vos disponibilités..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className={INPUT_CLS}
            />
          </div>

          <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(0,0,0,0.06)]">
            <Link
              to={`/mot-de-passe-oublie?email=${encodeURIComponent(user.email)}`}
              className="text-xs font-semibold text-[#4B5563] hover:text-[#111827] underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74]"
            >
              Modifier mon mot de passe
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-sm disabled:opacity-60 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] focus-visible:ring-offset-2"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Enregistrement...' : 'Enregistrer mon profil'}
            </button>
          </div>
        </form>
      </div>

      {/* Section Partage école / institution (opt-in révocable immédiatement) */}
      {mentorProfile && (
        <div
          className={`${CARD_CLS} p-6 sm:p-8 space-y-5`}
          aria-labelledby="institutional-sharing-title"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2
                id="institutional-sharing-title"
                className="font-sans text-lg sm:text-xl font-bold tracking-[-0.02em] flex items-center gap-2 text-[#111827]"
              >
                <Share2 className="w-5 h-5 text-[#0A6B74]" />
                Partage école / institution
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5563] max-w-2xl">
                Choisissez librement d&apos;autoriser la coordination à produire un relevé d&apos;engagement vérifié (heures validées, matières et niveaux) pour votre établissement ou votre bonification universitaire. Aucune donnée nominative d&apos;élève mineur n&apos;est jamais incluse.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                shareHoursWithInstitution && allowBonusAttestation
                  ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                  : 'bg-[#F5F5F7] text-[#4B5563] border-[#E5E7EB]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              {shareHoursWithInstitution && allowBonusAttestation
                ? 'Partage actif'
                : shareHoursWithInstitution || allowBonusAttestation
                  ? 'Partage partiel (relevé désactivé)'
                  : 'Partage désactivé / révoqué'}
            </span>
          </div>

          {consentFeedback && (
            <div
              role="status"
              className={`p-3.5 rounded-2xl text-xs sm:text-sm border flex items-start gap-2.5 ${
                consentFeedback.ok
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {consentFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{consentFeedback.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border border-[#E5E7EB] bg-[#F5F5F7]/70 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-bold text-[#111827]">
                  Partager mes heures avec mon établissement
                </div>
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  Autorise la prise en compte de votre volume d&apos;heures validées pour un suivi académique ou scolaire.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={shareHoursWithInstitution}
                aria-label="Partager mes heures avec mon établissement"
                disabled={consentSaving}
                onClick={() =>
                  void handleToggleInstitutionalConsent(
                    'share_hours_with_institution',
                    !shareHoursWithInstitution
                  )
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] focus-visible:ring-offset-2 ${
                  shareHoursWithInstitution ? 'bg-[#0A6B74]' : 'bg-[#D1D5DB]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    shareHoursWithInstitution ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="p-4 rounded-2xl border border-[#E5E7EB] bg-[#F5F5F7]/70 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-bold text-[#111827]">
                  Autoriser l&apos;attestation d&apos;engagement
                </div>
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  Permet à la coordination d&apos;éditer votre relevé officiel (PDF/JSON) sur demande. Révocable à tout moment.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={allowBonusAttestation}
                aria-label="Autoriser l'attestation d'engagement"
                disabled={consentSaving}
                onClick={() =>
                  void handleToggleInstitutionalConsent(
                    'allow_bonus_attestation',
                    !allowBonusAttestation
                  )
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] focus-visible:ring-offset-2 ${
                  allowBonusAttestation ? 'bg-[#0A6B74]' : 'bg-[#D1D5DB]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    allowBonusAttestation ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4B5563] pt-1">
            <span>
              {mentorProfile.consent_updated_at
                ? `Dernière mise à jour du consentement : ${new Date(mentorProfile.consent_updated_at).toLocaleDateString('fr-FR')}`
                : 'Aucun consentement institutionnel activé pour le moment.'}
            </span>
            <span className="font-medium text-[#111827]">
              Révocation immédiate à chaque désactivation
            </span>
          </div>
        </div>
      )}

      {/* Coordonnées vérifiées : Adresse e-mail & Téléphone */}
      <div className={`${CARD_CLS} p-6 sm:p-8 space-y-5`}>
        <div className="space-y-1">
          <h2 className="font-sans text-lg sm:text-xl font-bold tracking-[-0.02em] flex items-center gap-2 text-[#111827]">
            <ShieldCheck className="w-5 h-5 text-[#0A6B74]" />
            Coordonnées vérifiées (E-mail &amp; Téléphone)
          </h2>
          <p className="text-xs sm:text-sm text-[#4B5563]">
            Pour votre sécurité, toute modification de votre adresse e-mail ou de votre numéro de téléphone doit être confirmée par un code à 6 chiffres avant d&apos;être appliquée.
          </p>
        </div>

        {contactFeedback && (
          <div
            className={`p-3.5 rounded-2xl text-xs sm:text-sm border flex items-start gap-2.5 ${
              contactFeedback.ok
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            {contactFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{contactFeedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['EMAIL', 'PHONE'] as ContactField[]).map((field) => {
            const isEmail = field === 'EMAIL';
            const pending = pendingChanges[field];
            const isEditing = editingContactField === field;
            const currentValue = isEmail ? user.email : phone || user.phone;

            return (
              <div
                key={field}
                className="p-4 sm:p-5 rounded-2xl border border-[#E5E7EB] bg-[#F5F5F7]/70 space-y-3 min-w-0"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                      {isEmail ? (
                        <Mail className="w-3.5 h-3.5 text-[#0A6B74]" />
                      ) : (
                        <Phone className="w-3.5 h-3.5 text-[#0A6B74]" />
                      )}
                      {isEmail ? 'Adresse e-mail' : 'Téléphone / WhatsApp'}
                    </div>

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => openContactEditor(field)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#D1D5DB] bg-white hover:border-[#0A6B74] hover:text-[#0A6B74] text-[#111827] text-xs font-semibold shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74]"
                      >
                        <Pencil className="w-3 h-3" />
                        Modifier
                      </button>
                    )}
                  </div>

                  <div
                    className="text-sm font-bold text-[#111827] whitespace-nowrap overflow-x-auto"
                    title={currentValue || 'Non renseigné'}
                  >
                    {currentValue || 'Non renseigné'}
                  </div>

                  {isEmail && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        user.email_verified
                          ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                          : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                      }`}
                    >
                      {user.email_verified ? 'E-mail vérifié' : 'En attente de confirmation'}
                    </span>
                  )}
                </div>

                {isEditing && (
                  <div className="pt-2 border-t border-[#E5E7EB] space-y-2.5">
                    <label
                      htmlFor={`contact-edit-${field.toLowerCase()}`}
                      className="block text-xs font-bold text-[#111827]"
                    >
                      {isEmail ? 'Nouvelle adresse e-mail' : 'Nouveau numéro de téléphone / WhatsApp'}
                    </label>
                    <input
                      id={`contact-edit-${field.toLowerCase()}`}
                      type={isEmail ? 'email' : 'text'}
                      placeholder={isEmail ? 'nouvelle.adresse@exemple.fr' : '+269 333 00 00'}
                      value={newContactValue}
                      onChange={(e) => setNewContactValue(e.target.value)}
                      className={INPUT_CLS}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={contactBusy}
                        onClick={() => void requestContactVerification(field)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        {contactBusy ? 'Envoi...' : 'Envoyer le code de vérification'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingContactField(null)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-slate-200 bg-white text-slate-600 text-xs font-bold cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Fermer
                      </button>
                    </div>
                  </div>
                )}

                {pending && (
                  <div className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/90 space-y-2.5">
                    <div className="text-xs font-bold text-amber-900">
                      En attente de validation : <span className="underline">{pending.new_value}</span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      {isEmail
                        ? `Saisissez le code à 6 chiffres envoyé à ${pending.new_value}. Votre adresse actuelle reste inchangée tant que ce code n'est pas validé.`
                        : `Saisissez le code à 6 chiffres envoyé à ${user.email}. Votre numéro actuel reste inchangé tant que ce code n'est pas validé.`}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        aria-label={isEmail ? 'Code de vérification e-mail' : 'Code de vérification téléphone'}
                        placeholder="Code à 6 chiffres"
                        value={verificationCode[field]}
                        onChange={(e) =>
                          setVerificationCode((prev) => ({
                            ...prev,
                            [field]: e.target.value.replace(/\s+/g, ''),
                          }))
                        }
                        className="w-36 rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-mono font-bold tracking-widest text-[#12355B] focus:border-[#0E7C86] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={contactBusy}
                        onClick={() => void confirmContactVerification(field)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#12355B] hover:bg-[#0D2847] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirmer et appliquer
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        disabled={contactBusy}
                        onClick={() => void requestContactVerification(field, pending.new_value)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C86] hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Renvoyer le code
                      </button>
                      <button
                        type="button"
                        disabled={contactBusy}
                        onClick={() => void cancelPendingContactChange(field)}
                        className="text-[11px] font-semibold text-slate-600 hover:text-rose-600 cursor-pointer"
                      >
                        Annuler la demande
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
