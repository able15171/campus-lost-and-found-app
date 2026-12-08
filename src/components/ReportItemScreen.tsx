import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiMatchCandidate,
  CampusLocation,
  Category,
  FIELD_LIMITS,
  ItemReport,
  ItemType,
  University,
  UserProfile,
} from '../types/campusfind';
import {
  createItemReport,
  uploadItemPhoto,
} from '../services/firestoreService';

interface ReportItemScreenProps {
  initialType: ItemType;
  profile: UserProfile;
  universities: University[];
  categories: Category[];
  locations: CampusLocation[];
  allItems: ItemReport[];
  onReportCreated: (newItem: ItemReport) => void;
  onInspectItem: (item: ItemReport) => void;
}

export function ReportItemScreen({
  initialType,
  profile,
  universities,
  categories,
  locations,
  allItems,
  onReportCreated,
  onInspectItem,
}: ReportItemScreenProps) {
  const [itemType, setItemType] = useState<ItemType>(initialType);
  const [itemName, setItemName] = useState('');
  const [categoryId, setCategoryId] = useState(
    categories[0]?.id || 'cat-electronics'
  );
  const [locationId, setLocationId] = useState(
    locations[0]?.id || 'loc-main-library'
  );
  const [universityId, setUniversityId] = useState(
    profile.universityId || 'maseno-uni'
  );
  const [dateReported, setDateReported] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [description, setDescription] = useState('');
  const [identifyingMarks, setIdentifyingMarks] = useState('');
  const [handoverLocation, setHandoverLocation] = useState(
    'Main Gate Security Desk'
  );
  const [imagePreview, setImagePreview] = useState<string>('');
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submissionResult, setSubmissionResult] = useState<{
    item: ItemReport;
    matches: AiMatchCandidate[];
    aiError?: string;
  } | null>(null);

  useEffect(() => {
    setItemType(initialType);
  }, [initialType]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const openCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError(
        'Camera access unavailable in this browser. You can select a photo from your device instead.'
      );
    }
  };

  const handleImageDataUrl = async (dataUrl: string) => {
    setImagePreview(dataUrl);
    setUploadingPhoto(true);
    setErrorMsg('');
    try {
      const url = await uploadItemPhoto(dataUrl);
      setUploadedImageUrl(url);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Photo upload failed.'
      );
      setImagePreview('');
      setUploadedImageUrl('');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    const maxW = 960;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    canvas.width = Math.round(video.videoWidth * scale) || 640;
    canvas.height = Math.round(video.videoHeight * scale) || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    stopCamera();
    void handleImageDataUrl(dataUrl);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Please select a JPEG, PNG, or WebP photograph.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        // Compress oversized gallery photos on a canvas before upload
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 1024;
          const scale =
            img.width > maxDim || img.height > maxDim
              ? maxDim / Math.max(img.width, img.height)
              : 1;
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            void handleImageDataUrl(canvas.toDataURL('image/jpeg', 0.84));
          }
        };
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (itemName.trim().length < 2) {
      setErrorMsg('Please enter an item name (at least 2 characters).');
      return;
    }
    if (description.trim().length < 5) {
      setErrorMsg('Please provide a clear item description.');
      return;
    }
    if (itemType === 'FOUND' && !uploadedImageUrl) {
      setErrorMsg(
        'Please attach or capture a photograph for found items so owners can recognize their property.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await createItemReport(
        profile,
        {
          itemName: itemName.trim(),
          description: description.trim(),
          itemType,
          categoryId,
          locationId,
          universityId,
          dateReported,
          imageUrl: uploadedImageUrl || undefined,
          handoverLocation:
            itemType === 'FOUND' ? handoverLocation.trim() : undefined,
          identifyingMarks: identifyingMarks.trim() || undefined,
        },
        categories,
        locations
      );
      setSubmissionResult(result);
      onReportCreated(result.item);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmissionResult(null);
    setItemName('');
    setDescription('');
    setIdentifyingMarks('');
    setImagePreview('');
    setUploadedImageUrl('');
    setErrorMsg('');
  };

  if (submissionResult) {
    const { item, matches, aiError } = submissionResult;
    const itemMap = new Map(allItems.map((i) => [i.id, i]));

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {item.itemType === 'LOST'
                  ? 'Lost Item Report Published'
                  : 'Found Item Report Published'}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                "{item.itemName}" is now indexed in CampusFind and checked against active{' '}
                {item.itemType === 'LOST' ? 'found' : 'lost'} reports.
              </p>
            </div>
          </div>

          {aiError && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-800 flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Automated AI Match Note</p>
                <p className="text-xs mt-0.5">{aiError}</p>
              </div>
            </div>
          )}

          {matches.length > 0 ? (
            <div className="rounded-2xl bg-[#EFF6FF] border border-blue-200 p-5 space-y-4">
              <div className="flex items-center gap-2 text-[#174EA6]">
                <Sparkles className="w-5 h-5" />
                <h2 className="text-base font-bold">
                  AI Matching Found {matches.length} Potential{' '}
                  {matches.length === 1 ? 'Match' : 'Matches'}
                </h2>
              </div>
              <p className="text-xs text-slate-600">
                A notification has been sent to your Alerts inbox. Review the matched listing(s) below:
              </p>
              <div className="space-y-3">
                {matches.map((m) => {
                  const matched = itemMap.get(m.matchedItemId);
                  if (!matched) return null;
                  return (
                    <div
                      key={m.matchedItemId}
                      className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#174EA6]">
                          <span className="font-mono tabular-nums">
                            {m.confidenceScore}% Match
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{matched.itemType}</span>
                        </div>
                        <p className="text-base font-semibold text-slate-900">
                          {matched.itemName}
                        </p>
                        <p className="text-xs text-slate-600">{m.matchReason}</p>
                        {m.matchingSignals.length > 0 && (
                          <p className="text-xs text-slate-500">
                            Signals: {m.matchingSignals.join(' · ')}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onInspectItem(matched)}
                        className="min-h-[42px] px-4 rounded-xl bg-[#174EA6] text-white text-xs font-semibold hover:bg-[#123E85] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Inspect Match
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            !aiError && (
              <div className="rounded-2xl bg-[#EFF6FF]/70 border border-slate-200 p-4 text-sm text-slate-700">
                No immediate counterpart match scored above 55% yet. We will automatically notify you when a matching report is submitted.
              </div>
            )
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onInspectItem(item)}
              className="min-h-[44px] px-5 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] cursor-pointer"
            >
              View Published Listing
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[44px] px-5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Submit Another Report
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {itemType === 'LOST' ? 'Report a Lost Item' : 'Report a Found Item'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Automated Gemini AI matching runs immediately upon submission
          </p>
        </div>

        {/* Switch between Lost and Found workflows */}
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setItemType('LOST')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              itemType === 'LOST'
                ? 'bg-[#174EA6] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lost Item Form
          </button>
          <button
            type="button"
            onClick={() => setItemType('FOUND')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              itemType === 'FOUND'
                ? 'bg-[#174EA6] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Found Item Form
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5"
      >
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Item Name *
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.ITEM_NAME_MAX}
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={
                itemType === 'LOST'
                  ? 'e.g., Black Lenovo ThinkPad Laptop or Hostel Keys'
                  : 'e.g., Brown Leather Wallet with Maseno Student ID'
              }
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Category *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {itemType === 'LOST' ? 'Date Lost *' : 'Date Found *'}
            </label>
            <input
              type="date"
              required
              value={dateReported}
              onChange={(e) => setDateReported(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              University Campus *
            </label>
            <select
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
            >
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {itemType === 'LOST' ? 'Location Last Seen *' : 'Location Found *'}
            </label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white focus:border-[#174EA6] focus:outline-none"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Public Description *
          </label>
          <textarea
            required
            rows={4}
            maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe color, brand, size, case, stickers, or where around the building it was lost or found. Avoid posting private serial numbers publicly."
            className="w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
          />
        </div>

        {itemType === 'FOUND' ? (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Current Storage or Handover Location *
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.HANDOVER_MAX}
              value={handoverLocation}
              onChange={(e) => setHandoverLocation(e.target.value)}
              placeholder="e.g., Main Gate Security Desk or Main Library Circulation Counter"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
            />
          </div>
        ) : null}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Private Identifying Information (Hidden from Public)
          </label>
          <textarea
            rows={2}
            maxLength={FIELD_LIMITS.IDENTIFYING_MARKS_MAX}
            value={identifyingMarks}
            onChange={(e) => setIdentifyingMarks(e.target.value)}
            placeholder="Serial number, lockscreen wallpaper, hidden tag, or contents used by campus staff to verify ownership."
            className="w-full rounded-xl border border-slate-300 p-3.5 text-sm bg-[#EFF6FF]/30 focus:bg-white focus:border-[#174EA6] focus:outline-none"
          />
        </div>

        {/* Photo Upload & Camera Capture */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-slate-700">
              Item Photograph {itemType === 'FOUND' ? '*' : '(Optional)'}
            </label>
            {imagePreview && (
              <button
                type="button"
                onClick={() => {
                  setImagePreview('');
                  setUploadedImageUrl('');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Photo</span>
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {cameraOpen ? (
            <div className="rounded-2xl border border-slate-300 overflow-hidden bg-slate-900 relative">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full max-h-72 object-cover"
              />
              <div className="p-3 bg-slate-900 flex items-center justify-between">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-700 text-white text-xs font-semibold"
                >
                  <X className="w-4 h-4" />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={captureFromCamera}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#3B82F6] text-white text-xs font-semibold"
                >
                  <Camera className="w-4 h-4" />
                  Capture Photo
                </button>
              </div>
            </div>
          ) : imagePreview ? (
            <div className="relative rounded-2xl border border-slate-200 overflow-hidden bg-[#EFF6FF] max-w-sm">
              <img
                src={imagePreview}
                alt="Selected item preview"
                className="w-full aspect-[4/3] object-cover"
              />
              {uploadingPhoto && (
                <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center text-white text-xs font-semibold gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading photo...</span>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[84px] rounded-2xl border border-dashed border-slate-300 hover:border-[#174EA6] hover:bg-[#EFF6FF]/40 transition-colors flex flex-col items-center justify-center gap-1.5 p-4 text-sm text-slate-700 cursor-pointer"
              >
                <ImagePlus className="w-5 h-5 text-[#174EA6]" />
                <span className="font-semibold">Choose from Gallery</span>
                <span className="text-xs text-slate-500">JPEG, PNG, WebP</span>
              </button>

              <button
                type="button"
                onClick={openCamera}
                className="min-h-[84px] rounded-2xl border border-dashed border-slate-300 hover:border-[#174EA6] hover:bg-[#EFF6FF]/40 transition-colors flex flex-col items-center justify-center gap-1.5 p-4 text-sm text-slate-700 cursor-pointer"
              >
                <Camera className="w-5 h-5 text-[#174EA6]" />
                <span className="font-semibold">Capture with Camera</span>
                <span className="text-xs text-slate-500">Live device camera</span>
              </button>
            </div>
          )}

          {cameraError && (
            <p className="text-xs text-amber-700">{cameraError}</p>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Your report will be scanned by Gemini AI for potential matches automatically.
          </p>
          <button
            type="submit"
            disabled={submitting || uploadingPhoto}
            className="min-h-[48px] px-6 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Publishing &amp; Checking AI Matches...</span>
              </>
            ) : (
              <span>
                {itemType === 'LOST'
                  ? 'Submit Lost Report'
                  : 'Submit Found Report'}
              </span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
