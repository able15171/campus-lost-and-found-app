import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AiMatchCandidate,
  AppNotification,
  CampusLocation,
  Category,
  ClaimStatus,
  DirectMessage,
  FIELD_LIMITS,
  ItemPrivateDetails,
  ItemReport,
  ItemStatus,
  ItemType,
  OwnershipClaim,
  RecoveryRecord,
  University,
  UserProfile,
  UserRole,
} from '../types/campusfind';
import {
  buildSampleItems,
  DEFAULT_CATEGORIES,
  DEFAULT_LOCATIONS,
  DEFAULT_UNIVERSITIES,
} from '../data/campusCatalog';

function clampText(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function sortByNewest<T extends { createdAt?: unknown; dateReported?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const diff = toMillis(b.createdAt) - toMillis(a.createdAt);
    if (diff !== 0) return diff;
    return (b.dateReported || '').localeCompare(a.dateReported || '');
  });
}

// --- Catalog Loading ---
export async function fetchCatalog(): Promise<{
  universities: University[];
  categories: Category[];
  locations: CampusLocation[];
}> {
  try {
    const [uniSnap, catSnap, locSnap] = await Promise.all([
      getDocs(query(collection(db, 'universities'), where('isActive', '==', true), limit(30))),
      getDocs(query(collection(db, 'categories'), where('sortOrder', '>=', 0), limit(30))),
      getDocs(query(collection(db, 'locations'), where('universityId', '!=', ''), limit(50))),
    ]);

    const universities =
      uniSnap.docs.length > 0
        ? (uniSnap.docs.map((d) => d.data() as University))
        : DEFAULT_UNIVERSITIES;
    const categories =
      catSnap.docs.length > 0
        ? (catSnap.docs.map((d) => d.data() as Category)).sort((a, b) => a.sortOrder - b.sortOrder)
        : DEFAULT_CATEGORIES;
    const locations =
      locSnap.docs.length > 0
        ? (locSnap.docs.map((d) => d.data() as CampusLocation))
        : DEFAULT_LOCATIONS;

    return { universities, categories, locations };
  } catch (error) {
    console.warn('Catalog query fallback to defaults:', error);
    return {
      universities: DEFAULT_UNIVERSITIES,
      categories: DEFAULT_CATEGORIES,
      locations: DEFAULT_LOCATIONS,
    };
  }
}

export async function seedCampusSampleData(adminProfile: UserProfile): Promise<{ seeded: boolean; count: number }> {
  const sentinelRef = doc(db, 'meta', 'seedStatus');
  try {
    const existingSentinel = await getDoc(sentinelRef);
    if (existingSentinel.exists()) {
      return { seeded: false, count: 0 };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'meta/seedStatus');
  }

  try {
    await Promise.all([
      ...DEFAULT_UNIVERSITIES.map((u) => setDoc(doc(db, 'universities', u.id), u)),
      ...DEFAULT_CATEGORIES.map((c) => setDoc(doc(db, 'categories', c.id), c)),
      ...DEFAULT_LOCATIONS.map((l) => setDoc(doc(db, 'locations', l.id), l)),
    ]);

    const sampleItems = buildSampleItems(adminProfile.uid);
    await Promise.all(
      sampleItems.map((item) =>
        setDoc(doc(db, 'items', item.id), {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
    );

    await setDoc(sentinelRef, {
      seededBy: adminProfile.uid,
      seededAt: serverTimestamp(),
      itemCount: sampleItems.length,
    });

    return { seeded: true, count: sampleItems.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'items');
  }
}

// --- Catalog Management (Admin) ---
export async function saveCategory(cat: Category): Promise<void> {
  const path = `categories/${cat.id}`;
  try {
    await setDoc(doc(db, 'categories', cat.id), {
      id: cat.id,
      name: clampText(cat.name, 80),
      slug: clampText(cat.slug, 80),
      sortOrder: Number(cat.sortOrder),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveLocation(loc: CampusLocation): Promise<void> {
  const path = `locations/${loc.id}`;
  try {
    await setDoc(doc(db, 'locations', loc.id), {
      id: loc.id,
      universityId: loc.universityId,
      name: clampText(loc.name, 120),
      zone: clampText(loc.zone || 'Main Campus', 80),
      isHandoverPoint: Boolean(loc.isHandoverPoint),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Persistent Image Storage (Firestore itemPhotos) ---
const FS_PHOTO_PREFIX = 'fs-photo:';
const photoCache = new Map<string, string>();
const photoInFlight = new Map<string, Promise<string | null>>();

export function getCachedItemPhoto(imageUrl?: string): string | null {
  if (!imageUrl) return null;
  if (!imageUrl.startsWith(FS_PHOTO_PREFIX)) return imageUrl;
  const photoId = imageUrl.slice(FS_PHOTO_PREFIX.length);
  return photoCache.get(photoId) ?? null;
}

export async function resolveItemPhoto(imageUrl?: string): Promise<string | null> {
  if (!imageUrl) return null;
  if (!imageUrl.startsWith(FS_PHOTO_PREFIX)) return imageUrl;

  const photoId = imageUrl.slice(FS_PHOTO_PREFIX.length).trim();
  if (!photoId) return null;

  const cached = photoCache.get(photoId);
  if (cached) return cached;

  const existingPromise = photoInFlight.get(photoId);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    try {
      const snap = await getDoc(doc(db, 'itemPhotos', photoId));
      if (!snap.exists()) return null;
      const data = snap.data() as { dataUrl?: string };
      if (typeof data.dataUrl === 'string' && data.dataUrl.length > 0) {
        photoCache.set(photoId, data.dataUrl);
        return data.dataUrl;
      }
      return null;
    } catch (error) {
      console.warn('Could not load item photo:', photoId, error);
      return null;
    } finally {
      photoInFlight.delete(photoId);
    }
  })();

  photoInFlight.set(photoId, promise);
  return promise;
}

export async function uploadItemPhoto(dataUrl: string): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to upload photos.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading photos.');
  }
  if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
    throw new Error('Unsupported image format. Please use JPEG, PNG, or WebP.');
  }
  if (dataUrl.length > 345_000) {
    throw new Error('Image is still too large after compression. Please choose a smaller photo.');
  }

  const photoId = crypto.randomUUID();
  const path = `itemPhotos/${photoId}`;
  try {
    await setDoc(doc(db, 'itemPhotos', photoId), {
      id: photoId,
      userId: user.uid,
      dataUrl,
      createdAt: serverTimestamp(),
    });
    photoCache.set(photoId, dataUrl);
    return `${FS_PHOTO_PREFIX}${photoId}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateItemPhoto(itemId: string, imageUrl: string): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      imageUrl: clampText(imageUrl, FIELD_LIMITS.IMAGE_URL_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Items ---
export async function listPublicItems(): Promise<ItemReport[]> {
  try {
    const q = query(collection(db, 'items'), where('isPublic', '==', true), limit(80));
    const snap = await getDocs(q);
    return sortByNewest(snap.docs.map((d) => d.data() as ItemReport));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'items');
  }
}

export async function listMyItems(uid: string): Promise<ItemReport[]> {
  try {
    const q = query(collection(db, 'items'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return sortByNewest(snap.docs.map((d) => d.data() as ItemReport));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'items');
  }
}

export async function listAllItemsForStaff(): Promise<ItemReport[]> {
  try {
    const q = query(collection(db, 'items'), limit(120));
    const snap = await getDocs(q);
    return sortByNewest(snap.docs.map((d) => d.data() as ItemReport));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'items');
  }
}

export async function getItemPrivateDetails(itemId: string): Promise<ItemPrivateDetails | null> {
  const path = `items/${itemId}/private/details`;
  try {
    const snap = await getDoc(doc(db, 'items', itemId, 'private', 'details'));
    return snap.exists() ? (snap.data() as ItemPrivateDetails) : null;
  } catch (error) {
    // Expected permission denial for non-owners; return null gracefully
    console.debug('Private details restricted:', path, error);
    return null;
  }
}

export interface CreateItemInput {
  itemName: string;
  description: string;
  itemType: ItemType;
  categoryId: string;
  locationId: string;
  universityId: string;
  dateReported: string;
  imageUrl?: string;
  handoverLocation?: string;
  identifyingMarks?: string;
}

export async function createItemReport(
  user: UserProfile,
  input: CreateItemInput,
  categories: Category[],
  locations: CampusLocation[]
): Promise<{
  item: ItemReport;
  matches: AiMatchCandidate[];
  aiError?: string;
}> {
  const itemRef = doc(collection(db, 'items'));
  const itemId = itemRef.id;

  const newItemData: Record<string, unknown> = {
    id: itemId,
    userId: user.uid,
    reporterName: clampText(user.fullName, FIELD_LIMITS.NAME_MAX),
    universityId: input.universityId,
    categoryId: input.categoryId,
    locationId: input.locationId,
    itemName: clampText(input.itemName, FIELD_LIMITS.ITEM_NAME_MAX),
    description: clampText(input.description, FIELD_LIMITS.DESCRIPTION_MAX),
    itemType: input.itemType,
    itemStatus: 'APPROVED' as ItemStatus,
    isPublic: true,
    dateReported: clampText(input.dateReported, 40),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.imageUrl && input.imageUrl.trim()) {
    newItemData.imageUrl = clampText(input.imageUrl, FIELD_LIMITS.IMAGE_URL_MAX);
  }
  if (input.handoverLocation && input.handoverLocation.trim()) {
    newItemData.handoverLocation = clampText(input.handoverLocation, FIELD_LIMITS.HANDOVER_MAX);
  }

  try {
    await setDoc(itemRef, newItemData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `items/${itemId}`);
  }

  if (input.identifyingMarks && input.identifyingMarks.trim()) {
    try {
      await setDoc(doc(db, 'items', itemId, 'private', 'details'), {
        userId: user.uid,
        identifyingMarks: clampText(input.identifyingMarks, FIELD_LIMITS.IDENTIFYING_MARKS_MAX),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `items/${itemId}/private/details`);
    }
  }

  const createdItem: ItemReport = {
    id: itemId,
    userId: user.uid,
    reporterName: String(newItemData.reporterName),
    universityId: input.universityId,
    categoryId: input.categoryId,
    locationId: input.locationId,
    itemName: String(newItemData.itemName),
    description: String(newItemData.description),
    itemType: input.itemType,
    itemStatus: 'APPROVED',
    isPublic: true,
    imageUrl: input.imageUrl?.trim() || undefined,
    handoverLocation: input.handoverLocation?.trim() || undefined,
    dateReported: String(newItemData.dateReported),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Run backend AI-based matching against counterpart items
  const oppositeType: ItemType = input.itemType === 'LOST' ? 'FOUND' : 'LOST';
  let matches: AiMatchCandidate[] = [];
  let aiError: string | undefined;

  try {
    const publicItems = await listPublicItems();
    const candidates = publicItems
      .filter(
        (item) =>
          item.id !== itemId &&
          item.itemType === oppositeType &&
          item.itemStatus !== 'RECOVERED' &&
          item.itemStatus !== 'CLOSED' &&
          item.itemStatus !== 'REJECTED'
      )
      .slice(0, 30);

    if (candidates.length > 0 && auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      const catMap = new Map(categories.map((c) => [c.id, c.name]));
      const locMap = new Map(locations.map((l) => [l.id, l.name]));

      const response = await fetch('/api/ai/match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          newItem: {
            id: createdItem.id,
            userId: createdItem.userId,
            itemName: createdItem.itemName,
            description: createdItem.description,
            itemType: createdItem.itemType,
            categoryId: createdItem.categoryId,
            categoryName: catMap.get(createdItem.categoryId) || createdItem.categoryId,
            locationId: createdItem.locationId,
            locationName: locMap.get(createdItem.locationId) || createdItem.locationId,
            dateReported: createdItem.dateReported,
          },
          candidates: candidates.map((c) => ({
            id: c.id,
            userId: c.userId,
            itemName: c.itemName,
            description: c.description,
            itemType: c.itemType,
            categoryId: c.categoryId,
            categoryName: catMap.get(c.categoryId) || c.categoryId,
            locationId: c.locationId,
            locationName: locMap.get(c.locationId) || c.locationId,
            dateReported: c.dateReported,
          })),
        }),
      });

      const payload = (await response.json()) as {
        matches?: AiMatchCandidate[];
        error?: string;
      };

      if (!response.ok) {
        aiError = payload.error || 'AI matching could not analyze items right now.';
      } else {
        matches = payload.matches || [];
      }

      // Automatically send notification(s) when potential matches are identified
      if (matches.length > 0) {
        const candidateById = new Map(candidates.map((c) => [c.id, c]));
        const topMatch = matches[0];
        const matchedItem = candidateById.get(topMatch.matchedItemId);

        if (matchedItem) {
          // Notify the reporting user
          const reporterNotifRef = doc(collection(db, 'notifications'));
          try {
            await setDoc(reporterNotifRef, {
              id: reporterNotifRef.id,
              userId: user.uid,
              senderId: user.uid,
              type: 'MATCH_ALERT',
              title: `Potential Match Found (${topMatch.confidenceScore}% match)`,
              message: `Your ${input.itemType.toLowerCase()} report "${createdItem.itemName}" closely matches "${matchedItem.itemName}". ${topMatch.matchReason}`,
              relatedItemId: createdItem.id,
              matchedItemId: matchedItem.id,
              confidenceScore: topMatch.confidenceScore,
              isRead: false,
              createdAt: serverTimestamp(),
            });
          } catch (notifErr) {
            console.warn('Could not save reporter match notification:', notifErr);
          }

          // Also notify the counterpart reporter if a different user posted the matched item
          if (matchedItem.userId && matchedItem.userId !== user.uid) {
            const ownerNotifRef = doc(collection(db, 'notifications'));
            try {
              await setDoc(ownerNotifRef, {
                id: ownerNotifRef.id,
                userId: matchedItem.userId,
                senderId: user.uid,
                type: 'MATCH_ALERT',
                title: `New ${input.itemType} Report Matches Your Item`,
                message: `"${createdItem.itemName}" was just reported as ${input.itemType.toLowerCase()} and scored a ${topMatch.confidenceScore}% match with your "${matchedItem.itemName}".`,
                relatedItemId: createdItem.id,
                matchedItemId: createdItem.id,
                confidenceScore: topMatch.confidenceScore,
                isRead: false,
                createdAt: serverTimestamp(),
              });
            } catch (notifErr) {
              console.warn('Could not notify counterpart item owner:', notifErr);
            }
          }
        }
      }
    }
  } catch (err) {
    aiError = err instanceof Error ? err.message : 'AI matching request failed.';
  }

  return { item: createdItem, matches, aiError };
}

export async function updateItemStatusByStaff(
  itemId: string,
  itemStatus: ItemStatus,
  isPublic: boolean
): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      itemStatus,
      isPublic,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Claims ---
export async function submitOwnershipClaim(params: {
  item: ItemReport;
  claimant: UserProfile;
  ownershipDescription: string;
  evidenceUrl?: string;
}): Promise<OwnershipClaim> {
  const claimRef = doc(collection(db, 'claims'));
  const claimId = claimRef.id;

  const claimDoc: Record<string, unknown> = {
    id: claimId,
    itemId: params.item.id,
    itemName: clampText(params.item.itemName, FIELD_LIMITS.ITEM_NAME_MAX),
    itemOwnerId: params.item.userId,
    claimantId: params.claimant.uid,
    claimantName: clampText(params.claimant.fullName, FIELD_LIMITS.NAME_MAX),
    ownershipDescription: clampText(params.ownershipDescription, FIELD_LIMITS.DESCRIPTION_MAX),
    claimStatus: 'PENDING' as ClaimStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.evidenceUrl && params.evidenceUrl.trim()) {
    claimDoc.evidenceUrl = clampText(params.evidenceUrl, FIELD_LIMITS.IMAGE_URL_MAX);
  }

  try {
    await setDoc(claimRef, claimDoc);
    if (params.item.itemStatus === 'APPROVED') {
      await updateDoc(doc(db, 'items', params.item.id), {
        itemStatus: 'CLAIM_PENDING',
        updatedAt: serverTimestamp(),
      });
    }

    // Notify item reporter if different user
    if (params.item.userId !== params.claimant.uid) {
      const notifRef = doc(collection(db, 'notifications'));
      await setDoc(notifRef, {
        id: notifRef.id,
        userId: params.item.userId,
        senderId: params.claimant.uid,
        type: 'CLAIM_UPDATE',
        title: `New Ownership Claim Submitted`,
        message: `${params.claimant.fullName} submitted a verification claim for "${params.item.itemName}".`,
        relatedItemId: params.item.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `claims/${claimId}`);
  }

  return {
    id: claimId,
    itemId: params.item.id,
    itemName: params.item.itemName,
    itemOwnerId: params.item.userId,
    claimantId: params.claimant.uid,
    claimantName: params.claimant.fullName,
    ownershipDescription: params.ownershipDescription,
    evidenceUrl: params.evidenceUrl,
    claimStatus: 'PENDING',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function listMyClaims(uid: string): Promise<OwnershipClaim[]> {
  try {
    const q = query(collection(db, 'claims'), where('claimantId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return sortByNewest(snap.docs.map((d) => d.data() as OwnershipClaim));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'claims');
  }
}

export async function listAllClaimsForStaff(): Promise<OwnershipClaim[]> {
  try {
    const q = query(collection(db, 'claims'), limit(80));
    const snap = await getDocs(q);
    return sortByNewest(snap.docs.map((d) => d.data() as OwnershipClaim));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'claims');
  }
}

export async function reviewClaimDecision(params: {
  claim: OwnershipClaim;
  reviewer: UserProfile;
  decision: 'APPROVED' | 'REJECTED' | 'RECOVERED';
  reviewNotes: string;
  handoverLocation?: string;
}): Promise<void> {
  const claimPath = `claims/${params.claim.id}`;
  try {
    await updateDoc(doc(db, 'claims', params.claim.id), {
      claimStatus: params.decision,
      reviewedBy: params.reviewer.uid,
      reviewNotes: clampText(params.reviewNotes || params.decision, FIELD_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });

    const nextItemStatus: ItemStatus =
      params.decision === 'APPROVED'
        ? 'CLAIMED'
        : params.decision === 'RECOVERED'
        ? 'RECOVERED'
        : 'APPROVED';

    await updateDoc(doc(db, 'items', params.claim.itemId), {
      itemStatus: nextItemStatus,
      updatedAt: serverTimestamp(),
    });

    if (params.decision === 'RECOVERED') {
      const recRef = doc(collection(db, 'recoveryRecords'));
      await setDoc(recRef, {
        id: recRef.id,
        itemId: params.claim.itemId,
        itemName: params.claim.itemName,
        claimId: params.claim.id,
        ownerId: params.claim.claimantId,
        ownerName: params.claim.claimantName,
        verifiedBy: params.reviewer.uid,
        verifierName: params.reviewer.fullName,
        handoverLocation: clampText(
          params.handoverLocation || 'Main Gate Security Desk',
          FIELD_LIMITS.HANDOVER_MAX
        ),
        handoverNotes: clampText(params.reviewNotes || 'Verified ID and completed handover.', FIELD_LIMITS.NOTES_MAX),
        createdAt: serverTimestamp(),
      });
    }

    const notifRef = doc(collection(db, 'notifications'));
    await setDoc(notifRef, {
      id: notifRef.id,
      userId: params.claim.claimantId,
      senderId: params.reviewer.uid,
      type: 'CLAIM_UPDATE',
      title:
        params.decision === 'APPROVED'
          ? `Claim Approved for ${params.claim.itemName}`
          : params.decision === 'RECOVERED'
          ? `Item Recovery Confirmed: ${params.claim.itemName}`
          : `Claim Update for ${params.claim.itemName}`,
      message:
        params.decision === 'APPROVED'
          ? `Your ownership claim was approved! Please coordinate handover at ${params.handoverLocation || 'the designated campus security desk'}.`
          : params.decision === 'RECOVERED'
          ? `Recovery has been officially logged. Thank you for using CampusFind!`
          : `Your claim was not approved. Reason: ${params.reviewNotes || 'Insufficient matching details.'}`,
      relatedItemId: params.claim.itemId,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, claimPath);
  }
}

// --- Notifications ---
export async function listMyNotifications(uid: string): Promise<AppNotification[]> {
  try {
    const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return sortByNewest(snap.docs.map((d) => d.data() as AppNotification));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

// --- Messages ---
export async function listMyMessages(uid: string): Promise<DirectMessage[]> {
  try {
    const [sentSnap, receivedSnap] = await Promise.all([
      getDocs(query(collection(db, 'messages'), where('senderId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'messages'), where('recipientId', '==', uid), limit(50))),
    ]);
    const combined = new Map<string, DirectMessage>();
    sentSnap.docs.forEach((d) => combined.set(d.id, d.data() as DirectMessage));
    receivedSnap.docs.forEach((d) => combined.set(d.id, d.data() as DirectMessage));
    return sortByNewest(Array.from(combined.values()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'messages');
  }
}

export async function sendMessage(params: {
  itemId: string;
  itemName: string;
  sender: UserProfile;
  recipientId: string;
  body: string;
}): Promise<DirectMessage> {
  const msgRef = doc(collection(db, 'messages'));
  const msgId = msgRef.id;

  const docData = {
    id: msgId,
    itemId: params.itemId,
    itemName: clampText(params.itemName, FIELD_LIMITS.ITEM_NAME_MAX),
    senderId: params.sender.uid,
    senderName: clampText(params.sender.fullName, FIELD_LIMITS.NAME_MAX),
    recipientId: params.recipientId,
    body: clampText(params.body, FIELD_LIMITS.MESSAGE_MAX),
    isRead: false,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(msgRef, docData);
    if (params.recipientId !== params.sender.uid) {
      const notifRef = doc(collection(db, 'notifications'));
      await setDoc(notifRef, {
        id: notifRef.id,
        userId: params.recipientId,
        senderId: params.sender.uid,
        type: 'MESSAGE',
        title: `New Message about ${params.itemName}`,
        message: `${params.sender.fullName}: "${clampText(params.body, 140)}"`,
        relatedItemId: params.itemId,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `messages/${msgId}`);
  }

  return {
    ...docData,
    createdAt: new Date().toISOString(),
  };
}

// --- Recovery Records & Users (Admin / Staff) ---
export async function listRecoveryRecords(uid: string, isStaff: boolean): Promise<RecoveryRecord[]> {
  try {
    const q = isStaff
      ? query(collection(db, 'recoveryRecords'), limit(50))
      : query(collection(db, 'recoveryRecords'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return sortByNewest(snap.docs.map((d) => d.data() as RecoveryRecord));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'recoveryRecords');
  }
}

export async function listUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return sortByNewest(snap.docs.map((d) => d.data() as UserProfile));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserByAdmin(
  targetUid: string,
  updates: { role?: UserRole; isSuspended?: boolean }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}
