import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Package,
  ShieldCheck,
  Tag,
  User,
} from 'lucide-react';
import {
  CampusLocation,
  Category,
  FIELD_LIMITS,
  ItemPrivateDetails,
  ItemReport,
  University,
  UserProfile,
} from '../types/campusfind';
import {
  getCachedItemPhoto,
  getItemPrivateDetails,
  resolveItemPhoto,
  sendMessage,
  submitOwnershipClaim,
  updateItemPhoto,
  uploadItemPhoto,
} from '../services/firestoreService';
import { readFileAsCompressedDataUrl } from '../lib/imageUtils';
import { getStatusLabel, StatusIcon } from './ItemCard';

interface ItemDetailsScreenProps {
  item: ItemReport;
  profile: UserProfile | null;
  isStaff: boolean;
  categories: Category[];
  locations: CampusLocation[];
  universities: University[];
  onBack: () => void;
  onRequireAuth: () => void;
  onClaimSubmitted: () => void;
  onMessageSent: () => void;
  onItemPhotoUpdated?: (itemId: string, newImageUrl: string) => void;
}

export function ItemDetailsScreen({
  item,
  profile,
  isStaff,
  categories,
  locations,
  universities,
  onBack,
  onRequireAuth,
  onClaimSubmitted,
  onMessageSent,
  onItemPhotoUpdated,
}: ItemDetailsScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() =>
    getCachedItemPhoto(item.imageUrl)
  );
  const [uploadingReplacement, setUploadingReplacement] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [privateDetails, setPrivateDetails] =
    useState<ItemPrivateDetails | null>(null);

  const [showClaimForm, setShowClaimForm] = useState(false);
  const [ownershipDescription, setOwnershipDescription] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState(false);

  const [showMessageForm, setShowMessageForm] = useState(false);
  const [messageBody, setMessageBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgSuccess, setMsgSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const canViewPrivate =
    Boolean(profile && (profile.uid === item.userId || isStaff));
  const canEditPhoto =
    Boolean(
      profile &&
        (profile.uid === item.userId || isStaff) &&
        !['RECOVERED', 'CLOSED', 'REJECTED'].includes(item.itemStatus)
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

  useEffect(() => {
    let active = true;
    if (canViewPrivate) {
      void getItemPrivateDetails(item.id).then((details) => {
        if (active) setPrivateDetails(details);
      });
    } else {
      setPrivateDetails(null);
    }
    return () => {
      active = false;
    };
  }, [item.id, canViewPrivate]);

  const categoryName =
    categories.find((c) => c.id === item.categoryId)?.name || 'Other items';
  const locationName =
    locations.find((l) => l.id === item.locationId)?.name || 'Campus Grounds';
  const universityName =
    universities.find((u) => u.id === item.universityId)?.name ||
    'Maseno University';
  const statusMeta = getStatusLabel(item.itemStatus);

  const canClaim =
    item.itemStatus !== 'RECOVERED' &&
    item.itemStatus !== 'REJECTED' &&
    item.itemStatus !== 'CLOSED' &&
    profile?.uid !== item.userId;

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (ownershipDescription.trim().length < 10) {
      setErrorMsg(
        'Please describe at least 10 characters of identifying ownership details.'
      );
      return;
    }
    setSubmittingClaim(true);
    setErrorMsg('');
    try {
      await submitOwnershipClaim({
        item,
        claimant: profile,
        ownershipDescription: ownershipDescription.trim(),
        evidenceUrl: evidenceUrl.trim() || undefined,
      });
      setClaimSuccess(true);
      setShowClaimForm(false);
      onClaimSubmitted();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit claim.'
      );
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleMessageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (!messageBody.trim()) return;
    setSendingMsg(true);
    setErrorMsg('');
    try {
      await sendMessage({
        itemId: item.id,
        itemName: item.itemName,
        sender: profile,
        recipientId: item.userId,
        body: messageBody.trim(),
      });
      setMsgSuccess(true);
      setMessageBody('');
      setShowMessageForm(false);
      onMessageSent();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send message.'
      );
    } finally {
      setSendingMsg(false);
    }
  };

  const handleReplacePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReplacement(true);
    setErrorMsg('');
    try {
      const compressed = await readFileAsCompressedDataUrl(file);
      const newUrl = await uploadItemPhoto(compressed);
      await updateItemPhoto(item.id, newUrl);
      setResolvedSrc(compressed);
      setImgFailed(false);
      onItemPhotoUpdated?.(item.id, newUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to update item photo.'
      );
    } finally {
      setUploadingReplacement(false);
      if (photoInputRef.current) {
        photoInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Listings</span>
      </button>

      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Media Panel */}
          <div className="lg:col-span-5 bg-[#EFF6FF] min-h-[260px] flex flex-col items-center justify-center relative">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleReplacePhoto}
              className="hidden"
            />
            {resolvedSrc && !imgFailed ? (
              <img
                src={resolvedSrc}
                alt={item.itemName}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover max-h-[440px]"
              />
            ) : (
              <div className="p-10 text-center text-[#174EA6]">
                <Package className="w-12 h-12 mx-auto mb-3 opacity-75" />
                <p className="text-sm font-semibold">{categoryName}</p>
              </div>
            )}
            {canEditPhoto && (
              <button
                type="button"
                disabled={uploadingReplacement}
                onClick={() => photoInputRef.current?.click()}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-white/95 backdrop-blur-sm border border-slate-200 text-xs font-semibold text-[#174EA6] shadow-sm hover:bg-white cursor-pointer disabled:opacity-60"
              >
                {uploadingReplacement ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{resolvedSrc && !imgFailed ? 'Replace Photo' : 'Upload Photo'}</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Info Panel */}
          <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="text-[#174EA6]">
                  {item.itemType === 'LOST' ? 'Lost Report' : 'Found Item'}
                </span>
                <span aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-1 ${statusMeta.colorClass}`}>
                  <StatusIcon status={item.itemStatus} />
                  <span>{statusMeta.label}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{universityName}</span>
              </div>

              <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
                {item.itemName}
              </h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700 border-y border-slate-100 py-4">
              <div className="flex items-center gap-2.5">
                <Tag className="w-4 h-4 text-[#174EA6] shrink-0" />
                <span>{categoryName}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-[#174EA6] shrink-0" />
                <span>{locationName}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-[#174EA6] shrink-0" />
                <span className="font-mono tabular-nums">{item.dateReported}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <User className="w-4 h-4 text-[#174EA6] shrink-0" />
                <span>Reported by {item.reporterName}</span>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Item Description
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {item.description}
              </p>
            </div>

            {item.handoverLocation && (
              <div className="rounded-2xl bg-[#EFF6FF] p-4 text-sm">
                <p className="font-semibold text-[#174EA6]">
                  Designated Storage / Handover Point
                </p>
                <p className="text-slate-700 mt-0.5">{item.handoverLocation}</p>
              </div>
            )}

            {canViewPrivate && privateDetails && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-1">
                <p className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-[#174EA6]" />
                  <span>Protected Identifying Marks (Visible to Owner &amp; Staff)</span>
                </p>
                <p className="text-slate-600">{privateDetails.identifyingMarks}</p>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            {claimSuccess && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>
                  Ownership claim submitted! Track verification status under My Activity.
                </span>
              </div>
            )}

            {msgSuccess && (
              <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-sm text-[#174EA6] flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>Message delivered to {item.reporterName}.</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {canClaim && !claimSuccess && (
                <button
                  type="button"
                  onClick={() =>
                    profile ? setShowClaimForm((v) => !v) : onRequireAuth()
                  }
                  className="inline-flex items-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {item.itemType === 'FOUND'
                      ? 'Claim This Item'
                      : 'I Found This Item'}
                  </span>
                </button>
              )}

              {profile?.uid !== item.userId && (
                <button
                  type="button"
                  onClick={() =>
                    profile ? setShowMessageForm((v) => !v) : onRequireAuth()
                  }
                  className="inline-flex items-center gap-2 min-h-[46px] px-5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Message Reporter</span>
                </button>
              )}
            </div>

            {/* Submit Ownership Claim Form */}
            {showClaimForm && (
              <form
                onSubmit={handleClaimSubmit}
                className="rounded-2xl border border-slate-200 bg-[#EFF6FF]/40 p-5 space-y-4"
              >
                <h3 className="text-base font-bold text-slate-900">
                  Submit Ownership Verification Claim
                </h3>
                <p className="text-xs text-slate-600">
                  Provide specific details only the true owner would know (e.g., serial number, lockscreen photo, exact contents, or receipt reference).
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Identifying Proof &amp; Description *
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
                    value={ownershipDescription}
                    onChange={(e) => setOwnershipDescription(e.target.value)}
                    placeholder="Explain how you can verify ownership..."
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Supporting Proof Link (Optional)
                  </label>
                  <input
                    type="url"
                    maxLength={FIELD_LIMITS.IMAGE_URL_MAX}
                    value={evidenceUrl}
                    onChange={(e) => setEvidenceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={submittingClaim}
                    className="min-h-[44px] px-5 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] disabled:opacity-60"
                  >
                    {submittingClaim ? 'Submitting...' : 'Submit Verification Claim'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowClaimForm(false)}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Direct Message Form */}
            {showMessageForm && (
              <form
                onSubmit={handleMessageSubmit}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-slate-900">
                  Send Secure Message to {item.reporterName}
                </h3>
                <textarea
                  required
                  rows={3}
                  maxLength={FIELD_LIMITS.MESSAGE_MAX}
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  placeholder="Coordinate verification or ask about the item..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={sendingMsg}
                    className="min-h-[42px] px-5 rounded-xl bg-[#174EA6] text-white text-xs font-semibold hover:bg-[#123E85]"
                  >
                    {sendingMsg ? 'Sending...' : 'Send Message'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMessageForm(false)}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 bg-white"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
