import React, { useMemo } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import {
  CampusLocation,
  Category,
  ItemReport,
  ItemStatus,
  ItemType,
} from '../types/campusfind';
import { ItemCard } from './ItemCard';

interface ExploreScreenProps {
  items: ItemReport[];
  categories: Category[];
  locations: CampusLocation[];
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  typeFilter: 'ALL' | ItemType;
  onTypeFilterChange: (t: 'ALL' | ItemType) => void;
  categoryFilter: string;
  onCategoryFilterChange: (c: string) => void;
  locationFilter: string;
  onLocationFilterChange: (l: string) => void;
  statusFilter: 'ALL' | ItemStatus;
  onStatusFilterChange: (s: 'ALL' | ItemStatus) => void;
  dateFilter: string;
  onDateFilterChange: (d: string) => void;
  onResetFilters: () => void;
  onSelectItem: (item: ItemReport) => void;
}

export function ExploreScreen({
  items,
  categories,
  locations,
  loading,
  searchQuery,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  locationFilter,
  onLocationFilterChange,
  statusFilter,
  onStatusFilterChange,
  dateFilter,
  onDateFilterChange,
  onResetFilters,
  onSelectItem,
}: ExploreScreenProps) {
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'ALL' && item.itemType !== typeFilter) return false;
      if (categoryFilter !== 'ALL' && item.categoryId !== categoryFilter)
        return false;
      if (locationFilter !== 'ALL' && item.locationId !== locationFilter)
        return false;
      if (statusFilter !== 'ALL' && item.itemStatus !== statusFilter)
        return false;
      if (dateFilter && item.dateReported < dateFilter) return false;
      if (q) {
        const hay = `${item.itemName} ${item.description} ${item.reporterName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    items,
    typeFilter,
    categoryFilter,
    locationFilter,
    statusFilter,
    dateFilter,
    searchQuery,
  ]);

  const title =
    typeFilter === 'LOST'
      ? 'Lost Items Directory'
      : typeFilter === 'FOUND'
      ? 'Found Items Directory'
      : 'Explore Reported Items';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {title}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Search and filter across active Maseno University reports
          </p>
        </div>

        {/* Segmented Type Control */}
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl self-start">
          {(['ALL', 'LOST', 'FOUND'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => onTypeFilterChange(tab)}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                typeFilter === tab
                  ? 'bg-[#174EA6] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'ALL'
                ? 'All Items'
                : tab === 'LOST'
                ? 'Lost Items'
                : 'Found Items'}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by item name, brand, or description..."
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm focus:border-[#174EA6] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by location"
            value={locationFilter}
            onChange={(e) => onLocationFilterChange(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
          >
            <option value="ALL">All Campus Locations</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              onStatusFilterChange(e.target.value as 'ALL' | ItemStatus)
            }
            className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="APPROVED">Active</option>
            <option value="CLAIM_PENDING">Claim Under Review</option>
            <option value="CLAIMED">Claim Approved</option>
            <option value="RECOVERED">Recovered</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <Filter className="w-3.5 h-3.5 text-[#174EA6]" />
              <span className="font-mono tabular-nums">
                {filteredItems.length}
              </span>{' '}
              results
            </span>
            <label className="inline-flex items-center gap-2">
              <span>Reported from:</span>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => onDateFilterChange(e.target.value)}
                className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-800"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174EA6] hover:underline cursor-pointer min-h-[36px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white rounded-2xl border border-slate-200 h-80 animate-pulse"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            No matching items found
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Try clearing your search terms or adjusting the category and location filters.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => (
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
    </div>
  );
}
