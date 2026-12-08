import React, { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Briefcase,
  CreditCard,
  FileText,
  Flag,
  KeyRound,
  Laptop,
  PackageCheck,
  Plus,
  Search,
  Shirt,
  Wallet,
  Watch,
  BookOpen,
} from 'lucide-react';
import {
  AppRoute,
  CampusLocation,
  Category,
  ItemReport,
  UserProfile,
} from '../types/campusfind';
import { CAMPUS_IMAGES } from '../data/campusCatalog';
import { ItemCard } from './ItemCard';

interface HomeDashboardProps {
  profile: UserProfile | null;
  items: ItemReport[];
  categories: Category[];
  locations: CampusLocation[];
  loading: boolean;
  onSearchSubmit: (query: string) => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectItem: (item: ItemReport) => void;
  onNavigate: (route: AppRoute) => void;
  onRequireAuth: () => void;
}

function CategoryGlyph({ slug }: { slug: string }) {
  switch (slug) {
    case 'electronics':
      return <Laptop className="w-5 h-5" />;
    case 'bags-backpacks':
      return <Briefcase className="w-5 h-5" />;
    case 'wallets-purses':
      return <Wallet className="w-5 h-5" />;
    case 'identification-cards':
      return <CreditCard className="w-5 h-5" />;
    case 'keys':
      return <KeyRound className="w-5 h-5" />;
    case 'books-stationery':
      return <BookOpen className="w-5 h-5" />;
    case 'clothing':
      return <Shirt className="w-5 h-5" />;
    case 'jewellery':
      return <Watch className="w-5 h-5" />;
    case 'documents':
      return <FileText className="w-5 h-5" />;
    default:
      return <PackageCheck className="w-5 h-5" />;
  }
}

export function HomeDashboard({
  profile,
  items,
  categories,
  locations,
  loading,
  onSearchSubmit,
  onSelectCategory,
  onSelectItem,
  onNavigate,
  onRequireAuth,
}: HomeDashboardProps) {
  const [searchInput, setSearchInput] = useState('');
  const [heroError, setHeroError] = useState(false);

  const lostCount = items.filter(
    (i) => i.itemType === 'LOST' && i.itemStatus !== 'RECOVERED'
  ).length;
  const foundCount = items.filter(
    (i) => i.itemType === 'FOUND' && i.itemStatus !== 'RECOVERED'
  ).length;
  const recoveredCount = items.filter((i) => i.itemStatus === 'RECOVERED').length;
  const totalCount = items.length;
  const recoveryPct =
    totalCount > 0 ? Math.round((recoveredCount / totalCount) * 100) : 0;

  const recentItems = items.slice(0, 6);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchInput.trim());
  };

  return (
    <div className="space-y-8">
      {/* Hero Split Section */}
      <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div>
              <p className="text-xs font-semibold text-[#174EA6] tracking-wide mb-2">
                Maseno University · Lost it? Find it. Return it.
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance leading-tight">
                {profile
                  ? `Welcome back, ${profile.fullName.split(' ')[0]}`
                  : 'Reconnecting campus belongings with their rightful owners'}
              </h1>
              <p className="mt-3 text-base text-slate-600 max-w-2xl leading-relaxed">
                Report misplaced items or found property across Siriba and College campuses. Every submission runs automated AI matching and notifies you immediately when a likely match appears.
              </p>
            </div>

            {/* Search Bar */}
            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search laptops, student IDs, keys, backpacks..."
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-slate-300 bg-[#EFF6FF]/40 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#174EA6] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="min-h-[46px] px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search Items
              </button>
            </form>

            {/* Primary Lost & Found Actions */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  profile ? onNavigate('report-lost') : onRequireAuth()
                }
                className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Report Lost Item</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  profile ? onNavigate('report-found') : onRequireAuth()
                }
                className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#EFF6FF] text-[#174EA6] text-sm font-semibold hover:bg-blue-100 transition-colors cursor-pointer"
              >
                <Flag className="w-4 h-4" />
                <span>Report Found Item</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-[#EFF6FF]">
            {!heroError ? (
              <img
                src={CAMPUS_IMAGES.heroMaseno}
                alt="Maseno University campus courtyard and main tuition building"
                referrerPolicy="no-referrer"
                onError={() => setHeroError(true)}
                className="w-full h-full lg:h-full object-cover object-[50%_25%]"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#174EA6] to-[#3B82F6] text-white p-8">
                <div className="text-center">
                  <p className="font-display text-2xl font-bold">CampusFind</p>
                  <p className="text-sm text-blue-100 mt-1">Maseno University</p>
                </div>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/50 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <p className="text-xs font-medium text-blue-100">
                Verified Campus Handovers
              </p>
              <p className="text-sm font-semibold">
                Main Library · Main Gate Security · Student Centre
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column KPI Strip */}
      <section aria-label="Campus Statistics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('lost')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-5 hover:border-[#3B82F6] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Active Lost Reports</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {lostCount}
          </p>
          <p className="mt-1 text-xs text-[#174EA6] font-medium">View missing items</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('found')}
          className="text-left bg-white rounded-2xl border border-slate-200 p-5 hover:border-[#3B82F6] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Found &amp; Unclaimed</p>
          <p className="mt-2 text-3xl font-bold text-[#174EA6] font-mono tabular-nums">
            {foundCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Ready for verification</p>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Recovered Belongings</p>
          <p className="mt-2 text-3xl font-bold text-emerald-700 font-mono tabular-nums">
            {recoveredCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Verified handovers</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Recovery Rate</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {recoveryPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 flex items-center gap-1">
            <BellRing className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>AI match alerts active</span>
          </p>
        </div>
      </section>

      {/* Browse by Category */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Browse by Category
            </h2>
            <p className="text-sm text-slate-500">
              Filter reported belongings across 10 standardized university categories
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174EA6] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Explore All</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {categories.map((cat) => {
            const count = items.filter((i) => i.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="text-left bg-white rounded-2xl border border-slate-200 p-4 hover:border-[#3B82F6] hover:bg-[#EFF6FF]/40 transition-colors flex items-center gap-3 min-h-[64px] cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#174EA6] flex items-center justify-center shrink-0">
                  <CategoryGlyph slug={cat.slug} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {cat.name}
                  </p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {count} {count === 1 ? 'listing' : 'listings'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recently Reported Items */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Recently Reported Items
            </h2>
            <p className="text-sm text-slate-500">
              Latest lost and found reports across Maseno University
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174EA6] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View Full Directory</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white rounded-2xl border border-slate-200 h-80 animate-pulse"
              />
            ))}
          </div>
        ) : recentItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <h3 className="text-lg font-semibold text-slate-900">
              No items reported yet
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Be the first to report a lost belonging or log a found item to help the university community.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  profile ? onNavigate('report-lost') : onRequireAuth()
                }
                className="min-h-[44px] px-5 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85]"
              >
                Report Lost Item
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {recentItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                categories={categories}
                locations={locations}
                onSelect={onSelectItem}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
