import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { apiClient, formatApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Island, User, UserGender } from '../../types';
import { getDefaultAvatarByGender } from '../../utils/avatar';
import { OriginCitySelector } from '../../components/OriginResidenceSelector';
import { TerritorialBanner } from '../../components/TerritorialBanner';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Save,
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
    setBirthDate(u.birth_date || '');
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

  const handleGenderChange = (nextGender: 'FEMALE' | 'MALE') => {
    setGender(nextGender);
    setAvatarPreview(getDefaultAvatarByGender(nextGender));
    if (feedback && !feedback.ok) {
      setFeedback(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gender !== 'FEMALE' && gender !== 'MALE') {
      setFeedback({
        ok: false,
        text: 'Veuillez choisir votre sexe (Femme ou Homme) afin que votre avatar soit attribué.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      const res = await apiClient.patch<User>('/auth/me/', {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        gender,
        birth_date: birthDate.trim() || null,
        island,
        city: city.trim(),
        ...(user.origin_verified ? {} : { origin_city: originCityId }),
        bio: bio.trim(),
        avatar_url: '',
        remove_avatar: true,
      });

      updateUser(res.data);
      syncFormFromUser(res.data);
      setFeedback({ ok: true, text: 'Votre profil et votre avatar ont bien été enregistrés.' });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Impossible de mettre à jour votre profil.') });
    } finally {
      setSaving(false);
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

  const displayName = `${firstName || user.first_name || ''} ${lastName || user.last_name || ''}`.trim() || user.username;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6 text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0E7C86] hover:text-[#12355B] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour à mon tableau de bord
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-[#12355B]/10 text-[#12355B] text-[11px] font-bold">
            {user.role_display}
          </span>
          {user.is_association_member && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
              <Award className="w-3 h-3" />
              Membre adhérent
            </span>
          )}
          {user.safeguarding_signed && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
              <ShieldCheck className="w-3 h-3" />
              Charte signée
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-lg shadow-[#12355B]/5 overflow-hidden">
        <div className="h-1.5 w-full jm-logo-bar" aria-hidden="true" />

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-[#12355B]">
              Mon profil &amp; mon avatar
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Mettez à jour vos coordonnées, votre présentation et choisissez votre sexe pour attribuer automatiquement votre avatar.
            </p>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl text-xs sm:text-sm border flex items-start gap-2.5 ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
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

          {/* Avatar attribué automatiquement selon le sexe */}
          <div className="p-5 rounded-2xl border border-slate-200 bg-[#F7FAFC] flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative shrink-0 self-start sm:self-center">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt={displayName}
                  className="w-24 h-24 rounded-full object-cover object-top border-2 border-[#0E7C86] shadow-sm bg-white"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#12355B] text-white flex items-center justify-center font-display font-bold text-2xl border-2 border-[#FFB627] shadow-sm">
                  {initials || <UserIcon className="w-9 h-9" />}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <div className="text-sm font-bold text-[#12355B]">Avatar du profil</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                L&apos;application attribue automatiquement votre avatar en fonction du sexe sélectionné ci-dessous.
              </p>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF7F8] border border-[#0E7C86]/25 text-[11px] font-bold text-[#0A6B74]">
                {gender === 'FEMALE' || gender === 'MALE'
                  ? `Avatar attribué : ${GENDER_OPTIONS.find((g) => g.value === gender)?.label}`
                  : 'Sélectionnez Femme ou Homme ci-dessous'}
              </div>
            </div>
          </div>

          {/* Choix du sexe (Femme / Homme) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-600">
              Sexe * <span className="font-normal text-slate-500">(attribue votre avatar automatiquement)</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GENDER_OPTIONS.map((opt) => {
                const selected = gender === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleGenderChange(opt.value)}
                    className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[#0E7C86] bg-[#EAF7F8] ring-2 ring-[#0E7C86]/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={getDefaultAvatarByGender(opt.value)}
                      alt={opt.label}
                      className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0 bg-white"
                    />
                    <div>
                      <div className="text-xs font-bold text-[#12355B]">{opt.label}</div>
                      <div className="text-[11px] text-slate-500">{opt.hint}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Informations personnelles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Prénom *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#12355B] bg-white focus:border-[#0E7C86] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Nom *</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#12355B] bg-white focus:border-[#0E7C86] focus:outline-none"
              />
            </div>

            <div
              className="sm:col-span-2 rounded-2xl p-4 sm:p-5 space-y-3.5"
              style={{
                backgroundColor: 'var(--jm-surface)',
                border: '1px solid var(--jm-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--jm-border)' }}>
                <span className="text-xs sm:text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--jm-text)' }}>
                  <MapPin className="w-4 h-4" style={{ color: 'var(--jm-accent)' }} />
                  Résidence actuelle
                </span>
                <span className="text-[11px] jm-apple-muted">
                  Lieu où vous résidez actuellement (Comores ou diaspora)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold jm-apple-muted mb-1">
                    Île / Localisation (résidence actuelle)
                  </label>
                  <select
                    value={island}
                    onChange={(e) => setIsland(e.target.value as Island)}
                    className="w-full jm-apple-input px-3.5 py-2.5 text-sm"
                  >
                    {ISLAND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold jm-apple-muted mb-1">
                    Ville / Village (résidence actuelle)
                  </label>
                  <input
                    type="text"
                    placeholder="Moroni, Mutsamudu, Fomboni..."
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full jm-apple-input px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="sm:col-span-2">
              <OriginCitySelector
                originCityId={originCityId}
                onChangeOriginCity={(id) => setOriginCityId(id)}
                originVerified={Boolean(user.origin_verified)}
              />
            </div>

            <div className="sm:col-span-2">
              <TerritorialBanner user={user} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="profile-birth-date" className="block text-xs font-bold text-slate-600 mb-1">
                Date de naissance <span className="font-normal text-slate-500">(optionnel — pour les vœux d&apos;anniversaire)</span>
              </label>
              <input
                id="profile-birth-date"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full sm:w-64 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#12355B] bg-white focus:border-[#0E7C86] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Présentation / Biographie courte
              </label>
              <textarea
                rows={3}
                placeholder="Présentez en quelques lignes votre parcours, vos engagements ou vos disponibilités..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#12355B] bg-white focus:border-[#0E7C86] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
            <Link
              to={`/mot-de-passe-oublie?email=${encodeURIComponent(user.email)}`}
              className="text-xs font-semibold text-slate-500 hover:text-[#12355B] underline underline-offset-4"
            >
              Modifier mon mot de passe
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-sm shadow-sm disabled:opacity-60 cursor-pointer transition-colors"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Enregistrement...' : 'Enregistrer mon profil'}
            </button>
          </div>
        </form>
      </div>

      {/* Coordonnées vérifiées : Adresse e-mail & Téléphone */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-lg shadow-[#12355B]/5 p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#12355B] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0E7C86]" />
            Coordonnées vérifiées (E-mail &amp; Téléphone)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Pour votre sécurité, toute modification de votre adresse e-mail ou de votre numéro de téléphone doit être confirmée par un code à 6 chiffres avant d&apos;être appliquée.
          </p>
        </div>

        {contactFeedback && (
          <div
            className={`p-3.5 rounded-2xl text-xs sm:text-sm border flex items-start gap-2.5 ${
              contactFeedback.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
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
                className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-[#F7FAFC] space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      {isEmail ? (
                        <Mail className="w-3.5 h-3.5 text-[#0E7C86]" />
                      ) : (
                        <Phone className="w-3.5 h-3.5 text-[#0E7C86]" />
                      )}
                      {isEmail ? 'Adresse e-mail' : 'Téléphone / WhatsApp'}
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-[#12355B] break-all">
                      {currentValue || 'Non renseigné'}
                    </div>
                    {isEmail && (
                      <span
                        className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          user.email_verified
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {user.email_verified ? 'E-mail vérifié' : 'En attente de confirmation'}
                      </span>
                    )}
                  </div>

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => openContactEditor(field)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:border-[#0E7C86] text-[#12355B] text-xs font-bold shrink-0 cursor-pointer transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      Modifier
                    </button>
                  )}
                </div>

                {isEditing && (
                  <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                    <label
                      htmlFor={`contact-edit-${field.toLowerCase()}`}
                      className="block text-xs font-bold text-[#12355B]"
                    >
                      {isEmail ? 'Nouvelle adresse e-mail' : 'Nouveau numéro de téléphone / WhatsApp'}
                    </label>
                    <input
                      id={`contact-edit-${field.toLowerCase()}`}
                      type={isEmail ? 'email' : 'text'}
                      placeholder={isEmail ? 'nouvelle.adresse@exemple.fr' : '+269 333 00 00'}
                      value={newContactValue}
                      onChange={(e) => setNewContactValue(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#12355B] bg-white focus:border-[#0E7C86] focus:outline-none"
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
