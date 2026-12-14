import React, { useEffect, useState } from 'react';
import { apiClient, extractResults } from '../../api/client';
import { Article } from '../../types';
import { Reveal } from '../../components/Reveal';
import {
  FileText,
  Calendar,
  User,
  Search,
  ArrowUpDown,
  X,
  RotateCcw,
  ChevronRight,
  Clock,
} from 'lucide-react';

export const ArticlesPage: React.FC = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'recent' | 'oldest' | 'title'>('recent');
  const [readingArticle, setReadingArticle] = useState<Article | null>(null);

  useEffect(() => {
    apiClient
      .get('/cms/articles/')
      .then((res) => setArticles(extractResults<Article>(res.data)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Fermer la modale de lecture avec Échap
  useEffect(() => {
    if (!readingArticle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setReadingArticle(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readingArticle]);

  const categories = [
    { key: 'ALL', label: 'Toutes les publications' },
    { key: 'NEWS', label: 'Actualités du projet' },
    { key: 'PEDAGOGY', label: 'Pédagogie & Méthodes' },
    { key: 'COMMUNITY', label: 'Vie associative' },
  ];

  // Filtrage combiné : catégorie + recherche textuelle
  const filtered = articles.filter((a) => {
    const matchesCategory = selectedCategory === 'ALL' || a.category === selectedCategory;
    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      a.title.toLowerCase().includes(q) ||
      (a.excerpt && a.excerpt.toLowerCase().includes(q)) ||
      a.content.toLowerCase().includes(q) ||
      a.author_name.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  // Tri dynamique
  const sortedArticles = [...filtered].sort((a, b) => {
    if (sortBy === 'recent') {
      return new Date(b.published_at).getTime() - new Date(a.published_at).getTime();
    }
    if (sortBy === 'oldest') {
      return new Date(a.published_at).getTime() - new Date(b.published_at).getTime();
    }
    if (sortBy === 'title') {
      return a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
    }
    return 0;
  });

  const handleResetFilters = () => {
    setSelectedCategory('ALL');
    setSearchQuery('');
    setSortBy('recent');
  };

  const hasActiveFilters = selectedCategory !== 'ALL' || searchQuery.trim() !== '' || sortBy !== 'recent';

  return (
    <div className="space-y-8 pb-16">
      {/* 1. En-tête éditorial */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#F7FAFC] via-white to-[#FFF8EA] border-b border-slate-200/80 pt-24 sm:pt-28 pb-16 sm:pb-20 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 jm-dot-grid opacity-45 pointer-events-none" aria-hidden="true" />
        <img
          src="/logo-icon.png"
          alt=""
          aria-hidden="true"
          className="jm-watermark-drift pointer-events-none select-none absolute -right-10 -top-10 w-64 sm:w-80 h-auto opacity-[0.12]"
        />

        <div className="max-w-7xl mx-auto space-y-4 text-center sm:text-left relative z-10">
          <div className="jm-hero-enter inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white text-[#0A6B74] text-xs font-semibold border border-[#0E7C86]/25 shadow-2xs">
            <FileText className="w-3.5 h-3.5 text-[#0E7C86]" />
            <span>Vie associative &amp; Conseils pédagogiques</span>
          </div>

          <h1 className="jm-hero-enter jm-delay-100 font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#12355B] tracking-[-0.02em]">
            Actualités &amp; Bilans d'activités
          </h1>

          {/* Signature 4 pétales du logo */}
          <div className="jm-hero-enter jm-delay-100 inline-flex items-center gap-1.5" aria-hidden="true">
            <span className="w-5 h-1.5 rounded-full bg-[#12355B]" />
            <span className="w-5 h-1.5 rounded-full bg-[#0E7C86]" />
            <span className="w-5 h-1.5 rounded-full bg-[#FFB627]" />
            <span className="w-5 h-1.5 rounded-full bg-[#F26B4F]" />
          </div>

          <p className="jm-hero-enter jm-delay-200 text-slate-700 text-sm sm:text-base max-w-2xl leading-relaxed mx-auto sm:mx-0">
            Suivez les étapes du projet solidaire aux Comores, les retours d'expérience et les conseils méthodologiques partagés par nos tuteurs bénévoles.
          </p>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-[3px] jm-logo-bar" aria-hidden="true" />
      </section>

      {/* 2. Barre de recherche, tri et catégories */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-20">
        <div className="jm-hero-enter jm-delay-300 bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-[0_24px_60px_-20px_rgba(18,53,91,0.16)] space-y-3.5">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-[#0E7C86] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Rechercher par mot-clé, titre, extrait ou auteur..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs sm:text-sm pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 bg-[#F7FAFC] text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86] focus:bg-white transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#12355B] cursor-pointer p-0.5"
                  title="Effacer la recherche"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sort Menu */}
            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-600 shrink-0">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#0E7C86]" />
                <span className="font-semibold hidden sm:inline">Trier par :</span>
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'recent' | 'oldest' | 'title')}
                className="w-full sm:w-auto text-xs sm:text-sm px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F7FAFC] font-semibold text-[#12355B] focus:outline-none focus:border-[#0E7C86] focus:bg-white transition-colors"
              >
                <option value="recent">Plus récents d'abord</option>
                <option value="oldest">Plus anciens d'abord</option>
                <option value="title">Titre (A-Z)</option>
              </select>
            </div>
          </div>

          {/* Categories Pills & Counter */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => {
                const active = selectedCategory === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setSelectedCategory(c.key)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0E7C86] text-white shadow-xs'
                        : 'bg-[#F7FAFC] border border-slate-200 text-[#12355B] hover:border-[#0E7C86]'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-600 font-semibold">
                <strong className="text-[#12355B]">{sortedArticles.length}</strong> publication
                {sortedArticles.length > 1 ? 's' : ''}
              </span>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold text-[#D95338] bg-[#FFF4F1] border border-[#F26B4F]/40 hover:bg-[#F26B4F]/15 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Réinitialiser</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Grille des publications */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-9 h-9 border-4 border-[#0E7C86] border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">Chargement des articles...</p>
          </div>
        ) : sortedArticles.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-md max-w-xl mx-auto">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6" />
              </div>
              <p className="text-sm text-[#12355B] font-semibold">
                Aucun article ne correspond à vos critères de recherche ou de filtre.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser les filtres</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {sortedArticles.map((art, idx) => (
              <Reveal key={art.id} delay={(idx % 3) * 80}>
                <article
                  onClick={() => setReadingArticle(art)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setReadingArticle(art);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-[0_20px_48px_-16px_rgba(18,53,91,0.18)] hover:border-[#0E7C86] hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between group cursor-pointer h-full"
                >
                  <div>
                    {/* Thumbnail Banner */}
                    {art.image_url ? (
                      <div className="h-44 w-full overflow-hidden bg-slate-100 relative">
                        <img
                          src={art.image_url}
                          alt={art.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute top-3 left-3">
                          <span className="px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs text-[#0A6B74] font-bold text-[11px] shadow-xs">
                            {art.category_display || art.category}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="h-28 w-full bg-gradient-to-br from-[#F7FAFC] via-white to-[#0E7C86]/10 flex items-center justify-between px-5 border-b border-slate-100">
                        <span className="px-3 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] font-bold text-[11px]">
                          {art.category_display || art.category}
                        </span>
                        <FileText className="w-7 h-7 text-[#0E7C86]/35" />
                      </div>
                    )}

                    {/* Content body */}
                    <div className="p-5 sm:p-6 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#0E7C86]" />
                          {new Date(art.published_at).toLocaleDateString('fr-FR', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#F26B4F]" /> ~2 min
                        </span>
                      </div>

                      <h2 className="font-display font-bold text-[#12355B] text-base group-hover:text-[#0E7C86] transition-colors leading-snug line-clamp-2">
                        {art.title}
                      </h2>

                      <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {art.excerpt || art.content.slice(0, 110) + '...'}
                      </p>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="px-5 sm:px-6 pb-4 pt-3 border-t border-slate-100 bg-[#F7FAFC]/60 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-slate-600 font-medium truncate max-w-[160px] flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
                      <span className="truncate">{art.author_name}</span>
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0A6B74] group-hover:text-[#12355B] transition-colors">
                      <span>Lire</span>
                      <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </div>

      {/* 4. MODAL : Lecture complète d'un article */}
      {readingArticle && (
        <div
          className="fixed inset-0 z-50 bg-[#12355B]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="article-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReadingArticle(null);
          }}
        >
          <div className="jm-dropdown-in bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            {readingArticle.image_url ? (
              <div className="w-full h-52 sm:h-64 overflow-hidden rounded-t-3xl relative bg-slate-100">
                <img
                  src={readingArticle.image_url}
                  alt={readingArticle.title}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setReadingArticle(null)}
                  aria-label="Fermer l'article"
                  className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#12355B]/75 text-white flex items-center justify-center hover:bg-[#12355B] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            )}

            <div className="p-6 sm:p-8 space-y-5">
              {!readingArticle.image_url && (
                <div className="flex justify-end -mb-2">
                  <button
                    type="button"
                    onClick={() => setReadingArticle(null)}
                    aria-label="Fermer l'article"
                    className="p-2 rounded-full text-slate-500 hover:bg-slate-100 hover:text-[#12355B] transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              )}

              {/* Badges & Meta */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="px-3 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] font-bold text-xs">
                  {readingArticle.category_display || readingArticle.category}
                </span>
                <span className="flex items-center gap-1.5 text-xs">
                  <Calendar className="w-3.5 h-3.5 text-[#0E7C86]" />
                  {new Date(readingArticle.published_at).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <span className="flex items-center gap-1.5 text-xs">
                  <User className="w-3.5 h-3.5 text-[#F26B4F]" /> {readingArticle.author_name}
                </span>
              </div>

              {/* Title */}
              <h2 id="article-modal-title" className="font-display text-xl sm:text-2xl font-bold text-[#12355B] leading-snug">
                {readingArticle.title}
              </h2>

              {/* Excerpt if present */}
              {readingArticle.excerpt && (
                <p className="text-xs sm:text-sm text-[#12355B] font-medium italic border-l-4 border-[#0E7C86] pl-4 py-2 bg-[#F7FAFC] rounded-r-xl">
                  {readingArticle.excerpt}
                </p>
              )}

              {/* Full Content */}
              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed font-normal whitespace-pre-line pt-3 border-t border-slate-100">
                {readingArticle.content}
              </div>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setReadingArticle(null)}
                  className="px-6 py-2.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  Fermer la lecture
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
