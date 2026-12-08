import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  MapPin,
  Package,
  SearchCheck,
  ShieldAlert,
} from 'lucide-react';
import { CampusLocation, Category, ItemReport, ItemStatus } from '../types/campusfind';
import { getCachedItemPhoto, resolveItemPhoto } from '../services/firestoreService';

interface ItemCardProps {
  item: ItemReport;
  categories: Category[];
  locations: CampusLocation[];
  onSelect: (item: ItemReport) => void;
  matchConfidence?: number;
}

export function getStatusLabel(status: ItemStatus): {
  label: string;
  colorClass: string;
} {
  switch (status) {
    case 'APPROVED':
      return { label: 'Active', colorClass: 'text-[#174EA6]' };
    case 'CLAIM_PENDING':
      return { label: 'Claim Under Review', colorClass: 'text-amber-700' };
    case 'CLAIMED':
      return { label: 'Claim Approved', colorClass: 'text-[#3B82F6]' };
    case 'RECOVERED':
      return { label: 'Recovered', colorClass: 'text-emerald-700' };
    case 'PENDING':
      return { label: 'Pending Review', colorClass: 'text-slate-600' };
    case 'REJECTED':
      return { label: 'Rejected', colorClass: 'text-red-700' };
    case 'CLOSED':
      return { label: 'Closed', colorClass: 'text-slate-500' };
    default:
      return { label: status, colorClass: 'text-slate-600' };
  }
}

export function StatusIcon({ status }: { status: ItemStatus }) {
  switch (status) {
    case 'RECOVERED':
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />;
    case 'CLAIM_PENDING':
    case 'CLAIMED':
      return <SearchCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" />;
    case 'REJECTED':
      return <ShieldAlert className="w-3.5 h-3.5 text-red-700 shrink-0" />;
    default:
      return <Clock className="w-3.5 h-3.5 text-[#174EA6] shrink-0" />;
  }
}

export function ItemCard({
  item,
  categories,
  locations,
  onSelect,
  matchConfidence,
}: ItemCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() =>
    getCachedItemPhoto(item.imageUrl)
  );

  useEffect(() => {
    setImgFailed(false);
    const cached = getCachedItemPhoto(item.imageUrl);
    setResolvedSrc(cached);
    if (!item.imageUrl || cached) return;

    let active = true;
    void resolveItemPhoto(item.imageUrl).then((src) => {
      if (active) setResolvedSrc(src);
    });
    return () => {
      active = false;
    };
  }, [item.imageUrl]);

  const categoryName =
    categories.find((c) => c.id === item.categoryId)?.name || 'Other items';
  const locationName =
    locations.find((l) => l.id === item.locationId)?.name || 'Campus Grounds';
  const statusMeta = getStatusLabel(item.itemStatus);

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="group text-left bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:border-[#3B82F6] transition-all duration-200 flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#174EA6]"
    >
      <div className="relative aspect-[4/3] w-full bg-[#EFF6FF] overflow-hidden">
        {resolvedSrc && !imgFailed ? (
          <img
            src={resolvedSrc}
            alt={item.itemName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#EFF6FF] to-blue-100/70 text-[#174EA6] p-4">
            {item.itemType === 'LOST' ? (
              <HelpCircle className="w-9 h-9 mb-2 opacity-75" />
            ) : (
              <Package className="w-9 h-9 mb-2 opacity-75" />
            )}
            <span className="text-xs font-medium text-slate-600 text-center line-clamp-1">
              {categoryName}
            </span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-900/65 via-slate-900/20 to-transparent pointer-events-none" />
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white text-xs font-semibold">
          <span>{item.itemType === 'LOST' ? 'Lost Report' : 'Found Item'}</span>
          {typeof matchConfidence === 'number' && (
            <span className="font-mono tabular-nums">
              {matchConfidence}% Match
            </span>
          )}
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 group-hover:text-[#174EA6] transition-colors line-clamp-1">
            {item.itemName}
          </h3>
          <p className="mt-1 text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
            <span>{categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate max-w-[140px]">{locationName}</span>
            </span>
          </p>
          <p className="mt-2 text-sm text-slate-600 line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className={`inline-flex items-center gap-1.5 font-medium ${statusMeta.colorClass}`}>
            <StatusIcon status={item.itemStatus} />
            <span>{statusMeta.label}</span>
          </span>
          <span className="text-slate-400 font-mono tabular-nums">
            {item.dateReported}
          </span>
        </div>
      </div>
    </button>
  );
}
