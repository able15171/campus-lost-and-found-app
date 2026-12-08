import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  LogOut,
  MessageSquare,
  Package,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import {
  AppNotification,
  AppRoute,
  CampusLocation,
  Category,
  DirectMessage,
  FIELD_LIMITS,
  ItemReport,
  OwnershipClaim,
  RecoveryRecord,
  University,
  UserProfile,
} from '../types/campusfind';
import {
  markNotificationRead,
  sendMessage,
} from '../services/firestoreService';
import { ItemCard } from './ItemCard';

// --- My Reports & My Claims ---
interface MyActivityScreenProps {
  activeTab: 'reports' | 'claims';
  onTabChange: (tab: 'reports' | 'claims') => void;
  myItems: ItemReport[];
  myClaims: OwnershipClaim[];
  recoveryRecords: RecoveryRecord[];
  categories: Category[];
  locations: CampusLocation[];
  allItems: ItemReport[];
  onSelectItem: (item: ItemReport) => void;
  onNavigate: (route: AppRoute) => void;
}

export function MyActivityScreen({
  activeTab,
  onTabChange,
  myItems,
  myClaims,
  recoveryRecords,
  categories,
  locations,
  allItems,
  onSelectItem,
  onNavigate,
}: MyActivityScreenProps) {
  const itemMap = new Map(allItems.map((i) => [i.id, i]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            My CampusFind Activity
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track your lost &amp; found listings, ownership claims, and completed recoveries
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl self-start">
          <button
            type="button"
            onClick={() => onTabChange('reports')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
              activeTab === 'reports'
                ? 'bg-[#174EA6] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Reports ({myItems.length})
          </button>
          <button
            type="button"
            onClick={() => onTabChange('claims')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
              activeTab === 'claims'
                ? 'bg-[#174EA6] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Claims ({myClaims.length})
          </button>
        </div>
      </div>

      {activeTab === 'reports' ? (
        myItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <Package className="w-10 h-10 text-[#174EA6] mx-auto mb-3 opacity-75" />
            <h2 className="text-lg font-semibold text-slate-900">
              You have not submitted any reports yet
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Report a misplaced item or found belonging to activate automated AI matching.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('report-lost')}
                className="min-h-[44px] px-5 rounded-xl bg-[#174EA6] text-white text-sm font-semibold"
              >
                Report Lost Item
              </button>
              <button
                type="button"
                onClick={() => onNavigate('report-found')}
                className="min-h-[44px] px-5 rounded-xl bg-[#EFF6FF] text-[#174EA6] text-sm font-semibold"
              >
                Report Found Item
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {myItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                categories={categories}
                locations={locations}
                onSelect={onSelectItem}
              />
            ))}
          </div>
        )
      ) : (
        <div className="space-y-6">
          {myClaims.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
              <ShieldCheck className="w-10 h-10 text-[#174EA6] mx-auto mb-3 opacity-75" />
              <h2 className="text-lg font-semibold text-slate-900">
                No ownership claims submitted
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                When you recognize your property in Found Items, open its details to submit an ownership verification claim.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('found')}
                className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#174EA6] text-white text-sm font-semibold"
              >
                Browse Found Items
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
              {myClaims.map((claim) => {
                const targetItem = itemMap.get(claim.itemId);
                return (
                  <div
                    key={claim.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span
                          className={
                            claim.claimStatus === 'RECOVERED'
                              ? 'text-emerald-700'
                              : claim.claimStatus === 'APPROVED'
                              ? 'text-[#174EA6]'
                              : claim.claimStatus === 'REJECTED'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }
                        >
                          {claim.claimStatus}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-500">Claim ID {claim.id.slice(0, 8)}</span>
                      </div>
                      <p className="text-base font-bold text-slate-900">
                        {claim.itemName}
                      </p>
                      <p className="text-sm text-slate-600 line-clamp-2">
                        {claim.ownershipDescription}
                      </p>
                      {claim.reviewNotes && (
                        <p className="text-xs text-slate-500 pt-1">
                          Reviewer Note: {claim.reviewNotes}
                        </p>
                      )}
                    </div>
                    {targetItem && (
                      <button
                        type="button"
                        onClick={() => onSelectItem(targetItem)}
                        className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View Listing
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {recoveryRecords.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900">
                Completed Recovery Records
              </h2>
              <div className="divide-y divide-slate-100">
                {recoveryRecords.map((rec) => (
                  <div key={rec.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{rec.itemName}</p>
                      <p className="text-xs text-slate-500">
                        Handover at {rec.handoverLocation} · Verified by {rec.verifierName}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      Recovered
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// --- Notifications Screen ---
interface NotificationsScreenProps {
  notifications: AppNotification[];
  allItems: ItemReport[];
  onRefreshNotifications: () => void;
  onInspectItem: (item: ItemReport) => void;
}

export function NotificationsScreen({
  notifications,
  allItems,
  onRefreshNotifications,
  onInspectItem,
}: NotificationsScreenProps) {
  const itemMap = new Map(allItems.map((i) => [i.id, i]));

  const handleMarkRead = async (notif: AppNotification) => {
    if (notif.isRead) return;
    await markNotificationRead(notif.id);
    onRefreshNotifications();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Notifications &amp; AI Match Alerts
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Real-time alerts when Gemini AI detects potential matches or staff update your claims
        </p>
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Bell className="w-10 h-10 text-[#174EA6] mx-auto mb-3 opacity-75" />
          <h2 className="text-lg font-semibold text-slate-900">
            All caught up
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            You will receive alerts here whenever a potential item match is discovered or a claim status changes.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {notifications.map((notif) => {
            const targetId = notif.matchedItemId || notif.relatedItemId;
            const targetItem = targetId ? itemMap.get(targetId) : undefined;
            return (
              <div
                key={notif.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  !notif.isRead ? 'bg-[#EFF6FF]/45' : ''
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {notif.type === 'MATCH_ALERT' ? (
                      <span className="inline-flex items-center gap-1 text-[#174EA6]">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>AI Match Alert</span>
                      </span>
                    ) : (
                      <span className="text-slate-600">{notif.type.replace('_', ' ')}</span>
                    )}
                    {typeof notif.confidenceScore === 'number' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#174EA6]">
                          {notif.confidenceScore}% Confidence
                        </span>
                      </>
                    )}
                    {!notif.isRead && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#3B82F6]">Unread</span>
                      </>
                    )}
                  </div>
                  <p className="text-base font-bold text-slate-900">
                    {notif.title}
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {notif.message}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {targetItem && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleMarkRead(notif);
                        onInspectItem(targetItem);
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-[#174EA6] text-white text-xs font-semibold hover:bg-[#123E85] cursor-pointer"
                    >
                      View Item
                    </button>
                  )}
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(notif)}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Mark Read</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// --- Messages Screen ---
interface MessagesScreenProps {
  profile: UserProfile;
  messages: DirectMessage[];
  onMessageSent: () => void;
}

export function MessagesScreen({
  profile,
  messages,
  onMessageSent,
}: MessagesScreenProps) {
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const threads = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        itemId: string;
        itemName: string;
        peerId: string;
        peerName: string;
        messages: DirectMessage[];
      }
    >();

    for (const msg of messages) {
      const peerId = msg.senderId === profile.uid ? msg.recipientId : msg.senderId;
      const peerName = msg.senderId === profile.uid ? 'Campus Contact' : msg.senderName;
      const key = `${msg.itemId}__${peerId}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          itemId: msg.itemId,
          itemName: msg.itemName || 'Item Inquiry',
          peerId,
          peerName,
          messages: [],
        });
      }
      const entry = map.get(key)!;
      if (msg.senderId !== profile.uid && msg.senderName) {
        entry.peerName = msg.senderName;
      }
      entry.messages.push(msg);
    }
    return Array.from(map.values());
  }, [messages, profile.uid]);

  const activeThread =
    threads.find((t) => t.key === selectedThreadKey) || threads[0] || null;

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    setSending(true);
    try {
      await sendMessage({
        itemId: activeThread.itemId,
        itemName: activeThread.itemName,
        sender: profile,
        recipientId: activeThread.peerId,
        body: replyText.trim(),
      });
      setReplyText('');
      onMessageSent();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Messages &amp; Handover Coordination
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Communicate safely with item finders, claimants, and security desk staff
        </p>
      </div>

      {threads.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <MessageSquare className="w-10 h-10 text-[#174EA6] mx-auto mb-3 opacity-75" />
          <h2 className="text-lg font-semibold text-slate-900">
            No conversations yet
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Open any item listing and select "Message Reporter" to start coordinating verification or handover.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[460px]">
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 divide-y divide-slate-100">
            {threads.map((thread) => (
              <button
                key={thread.key}
                type="button"
                onClick={() => setSelectedThreadKey(thread.key)}
                className={`w-full text-left p-4 hover:bg-[#EFF6FF]/40 transition-colors cursor-pointer ${
                  activeThread?.key === thread.key ? 'bg-[#EFF6FF]' : ''
                }`}
              >
                <p className="text-sm font-bold text-slate-900 truncate">
                  {thread.itemName}
                </p>
                <p className="text-xs text-[#174EA6] font-medium mt-0.5">
                  {thread.peerName}
                </p>
                <p className="text-xs text-slate-500 truncate mt-1">
                  {thread.messages[0]?.body}
                </p>
              </button>
            ))}
          </div>

          <div className="md:col-span-8 flex flex-col justify-between">
            {activeThread && (
              <>
                <div className="p-4 border-b border-slate-100">
                  <p className="text-sm font-bold text-slate-900">
                    {activeThread.itemName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Conversation with {activeThread.peerName}
                  </p>
                </div>

                <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-[340px]">
                  {[...activeThread.messages].reverse().map((m) => {
                    const isMine = m.senderId === profile.uid;
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                            isMine
                              ? 'bg-[#174EA6] text-white'
                              : 'bg-[#EFF6FF] text-slate-900'
                          }`}
                        >
                          <p>{m.body}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleSendReply}
                  className="p-4 border-t border-slate-100 flex items-center gap-2.5"
                >
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.MESSAGE_MAX}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="min-h-[44px] px-4 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// --- User Profile & Settings Screen ---
interface ProfileSettingsScreenProps {
  profile: UserProfile;
  universities: University[];
  isStaff: boolean;
  onSaveProfile: (updates: {
    fullName: string;
    registrationNumber?: string;
    department?: string;
    phone?: string;
    universityId: string;
    notificationsEnabled: boolean;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export function ProfileSettingsScreen({
  profile,
  universities,
  isStaff,
  onSaveProfile,
  onSignOut,
  onNavigate,
}: ProfileSettingsScreenProps) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [regNumber, setRegNumber] = useState(profile.registrationNumber || '');
  const [department, setDepartment] = useState(profile.department || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [universityId, setUniversityId] = useState(profile.universityId);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    profile.notificationsEnabled
  );
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      await onSaveProfile({
        fullName,
        registrationNumber: regNumber,
        department,
        phone,
        universityId,
        notificationsEnabled,
      });
      setSavedBanner(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#174EA6] text-white text-xl font-bold flex items-center justify-center shrink-0">
            {profile.fullName.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{profile.fullName}</h1>
            <p className="text-sm text-slate-500">
              {profile.email} · Role:{' '}
              <span className="font-semibold text-[#174EA6] capitalize">
                {profile.role}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isStaff && (
            <button
              type="button"
              onClick={() => onNavigate('admin-dashboard')}
              className="min-h-[42px] px-4 rounded-xl bg-[#EFF6FF] text-[#174EA6] text-xs font-semibold hover:bg-blue-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Open Admin Console</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-center gap-2 text-slate-900">
          <Settings className="w-5 h-5 text-[#174EA6]" />
          <h2 className="text-lg font-bold">Profile &amp; Account Settings</h2>
        </div>

        {savedBanner && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Your profile settings have been updated.</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              University Campus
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
              Registration / Staff ID
            </label>
            <input
              type="text"
              value={regNumber}
              onChange={(e) => setRegNumber(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Department / Faculty
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Phone Number (Private)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#174EA6] focus:outline-none"
            />
          </div>
        </div>

        <label className="flex items-center justify-between p-4 rounded-2xl bg-[#EFF6FF]/60 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              AI Match &amp; Claim Notifications
            </p>
            <p className="text-xs text-slate-500">
              Receive real-time alerts when matching items or claim updates arrive
            </p>
          </div>
          <input
            type="checkbox"
            checked={notificationsEnabled}
            onChange={(e) => setNotificationsEnabled(e.target.checked)}
            className="w-5 h-5 accent-[#174EA6]"
          />
        </label>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => onNavigate('my-reports')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174EA6] hover:underline cursor-pointer"
          >
            <UserIcon className="w-4 h-4" />
            <span>View My Reports &amp; Claims</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] px-6 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
