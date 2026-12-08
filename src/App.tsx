import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navigation } from './components/Navigation';
import { AuthGateModal } from './components/AuthGateModal';
import { HomeDashboard } from './components/HomeDashboard';
import { ExploreScreen } from './components/ExploreScreen';
import { ReportItemScreen } from './components/ReportItemScreen';
import { ItemDetailsScreen } from './components/ItemDetailsScreen';
import {
  MessagesScreen,
  MyActivityScreen,
  NotificationsScreen,
  ProfileSettingsScreen,
} from './components/ActivityAndAlertsScreens';
import { AdminWorkspace } from './components/AdminWorkspace';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_LOCATIONS,
  DEFAULT_UNIVERSITIES,
} from './data/campusCatalog';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  fetchCatalog,
  listMyClaims,
  listMyItems,
  listMyMessages,
  listMyNotifications,
  listPublicItems,
  listRecoveryRecords,
  sortByNewest,
} from './services/firestoreService';
import {
  AppNotification,
  AppRoute,
  CampusLocation,
  Category,
  DirectMessage,
  ItemReport,
  ItemStatus,
  ItemType,
  OwnershipClaim,
  RecoveryRecord,
  University,
} from './types/campusfind';

function CampusFindShell() {
  const {
    profile,
    authReady,
    needsEmailVerification,
    signOut,
    saveProfile,
    isAdmin,
    isStaff,
  } = useAuth();

  const [route, setRoute] = useState<AppRoute>('home');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [universities, setUniversities] =
    useState<University[]>(DEFAULT_UNIVERSITIES);
  const [categories, setCategories] =
    useState<Category[]>(DEFAULT_CATEGORIES);
  const [locations, setLocations] =
    useState<CampusLocation[]>(DEFAULT_LOCATIONS);

  const [publicItems, setPublicItems] = useState<ItemReport[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [selectedItem, setSelectedItem] = useState<ItemReport | null>(null);

  const [myItems, setMyItems] = useState<ItemReport[]>([]);
  const [myClaims, setMyClaims] = useState<OwnershipClaim[]>([]);
  const [recoveryRecords, setRecoveryRecords] = useState<RecoveryRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [messages, setMessages] = useState<DirectMessage[]>([]);

  // Explore / Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ItemType>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ItemStatus>('ALL');
  const [dateFilter, setDateFilter] = useState('');

  const loadCatalogAndPublicItems = useCallback(async () => {
    setLoadingItems(true);
    try {
      const [catalog, items] = await Promise.all([
        fetchCatalog(),
        listPublicItems(),
      ]);
      setUniversities(catalog.universities);
      setCategories(catalog.categories);
      setLocations(catalog.locations);
      setPublicItems(items);
    } catch (error) {
      console.error('Failed loading public items:', error);
    } finally {
      setLoadingItems(false);
    }
  }, []);

  const loadUserWorkspaceData = useCallback(async () => {
    if (!profile) {
      setMyItems([]);
      setMyClaims([]);
      setRecoveryRecords([]);
      setNotifications([]);
      setMessages([]);
      return;
    }
    try {
      const [items, claims, recs, notifs, msgs] = await Promise.all([
        listMyItems(profile.uid),
        listMyClaims(profile.uid),
        listRecoveryRecords(profile.uid, isStaff),
        listMyNotifications(profile.uid),
        listMyMessages(profile.uid),
      ]);
      setMyItems(items);
      setMyClaims(claims);
      setRecoveryRecords(recs);
      setNotifications(notifs);
      setMessages(msgs);
    } catch (error) {
      console.error('Failed loading user workspace data:', error);
    }
  }, [profile, isStaff]);

  useEffect(() => {
    void loadCatalogAndPublicItems();
  }, [loadCatalogAndPublicItems]);

  useEffect(() => {
    if (authReady && profile) {
      void loadUserWorkspaceData();
    }
  }, [authReady, profile, loadUserWorkspaceData]);

  // Live listener for user notifications when signed in
  useEffect(() => {
    if (!authReady || !profile?.uid) return;
    const liveNotifQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', profile.uid),
      limit(40)
    );
    const unsubscribe = onSnapshot(
      liveNotifQuery,
      (snap) => {
        setNotifications(
          sortByNewest(snap.docs.map((d) => d.data() as AppNotification))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );
    return unsubscribe;
  }, [authReady, profile?.uid]);

  // Prompt email verification when needed, and auto-close auth modal once verified
  useEffect(() => {
    if (!authReady) return;
    if (needsEmailVerification) {
      setAuthModalOpen(true);
    } else if (profile) {
      setAuthModalOpen(false);
    }
  }, [authReady, profile, needsEmailVerification]);

  const handleNavigate = (nextRoute: AppRoute) => {
    if (
      [
        'report-lost',
        'report-found',
        'my-reports',
        'my-claims',
        'notifications',
        'messages',
        'profile',
        'settings',
      ].includes(nextRoute) &&
      !profile
    ) {
      setAuthModalOpen(true);
      return;
    }

    if (nextRoute.startsWith('admin-') && !isStaff) {
      setRoute('home');
      return;
    }

    if (nextRoute === 'lost') {
      setTypeFilter('LOST');
      setRoute('explore');
    } else if (nextRoute === 'found') {
      setTypeFilter('FOUND');
      setRoute('explore');
    } else if (nextRoute === 'explore') {
      setTypeFilter('ALL');
      setRoute('explore');
    } else {
      setRoute(nextRoute);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectItem = (item: ItemReport) => {
    setSelectedItem(item);
    setRoute('item-details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const unreadMessages = messages.filter(
    (m) => profile && m.recipientId === profile.uid && !m.isRead
  ).length;

  return (
    <div className="min-h-screen bg-[#EFF6FF] text-slate-900 flex flex-col pb-20 md:pb-8">
      <Navigation
        currentRoute={route}
        onNavigate={handleNavigate}
        unreadNotifications={unreadNotifications}
        unreadMessages={unreadMessages}
        profile={profile}
        isStaff={isStaff}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {route === 'home' && (
          <HomeDashboard
            profile={profile}
            items={publicItems}
            categories={categories}
            locations={locations}
            loading={loadingItems}
            onSearchSubmit={(q) => {
              setSearchQuery(q);
              setTypeFilter('ALL');
              setRoute('explore');
            }}
            onSelectCategory={(catId) => {
              setCategoryFilter(catId);
              setTypeFilter('ALL');
              setRoute('explore');
            }}
            onSelectItem={handleInspectItem}
            onNavigate={handleNavigate}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}

        {(route === 'explore' || route === 'lost' || route === 'found') && (
          <ExploreScreen
            items={publicItems}
            categories={categories}
            locations={locations}
            loading={loadingItems}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            locationFilter={locationFilter}
            onLocationFilterChange={setLocationFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            dateFilter={dateFilter}
            onDateFilterChange={setDateFilter}
            onResetFilters={() => {
              setSearchQuery('');
              setTypeFilter('ALL');
              setCategoryFilter('ALL');
              setLocationFilter('ALL');
              setStatusFilter('ALL');
              setDateFilter('');
            }}
            onSelectItem={handleInspectItem}
          />
        )}

        {(route === 'report-lost' || route === 'report-found') && profile && (
          <ReportItemScreen
            initialType={route === 'report-found' ? 'FOUND' : 'LOST'}
            profile={profile}
            universities={universities}
            categories={categories}
            locations={locations}
            allItems={publicItems}
            onReportCreated={(newItem) => {
              setPublicItems((prev) => [newItem, ...prev]);
              void loadUserWorkspaceData();
            }}
            onInspectItem={handleInspectItem}
          />
        )}

        {route === 'item-details' && selectedItem && (
          <ItemDetailsScreen
            item={selectedItem}
            profile={profile}
            isStaff={isStaff}
            categories={categories}
            locations={locations}
            universities={universities}
            onBack={() => setRoute('explore')}
            onRequireAuth={() => setAuthModalOpen(true)}
            onClaimSubmitted={() => {
              void loadCatalogAndPublicItems();
              void loadUserWorkspaceData();
            }}
            onMessageSent={() => {
              void loadUserWorkspaceData();
            }}
            onItemPhotoUpdated={(itemId, newImageUrl) => {
              setSelectedItem((prev) =>
                prev && prev.id === itemId ? { ...prev, imageUrl: newImageUrl } : prev
              );
              setPublicItems((prev) =>
                prev.map((it) =>
                  it.id === itemId ? { ...it, imageUrl: newImageUrl } : it
                )
              );
              void loadUserWorkspaceData();
            }}
          />
        )}

        {(route === 'my-reports' || route === 'my-claims') && profile && (
          <MyActivityScreen
            activeTab={route === 'my-claims' ? 'claims' : 'reports'}
            onTabChange={(tab) =>
              setRoute(tab === 'claims' ? 'my-claims' : 'my-reports')
            }
            myItems={myItems}
            myClaims={myClaims}
            recoveryRecords={recoveryRecords}
            categories={categories}
            locations={locations}
            allItems={publicItems}
            onSelectItem={handleInspectItem}
            onNavigate={handleNavigate}
          />
        )}

        {route === 'notifications' && profile && (
          <NotificationsScreen
            notifications={notifications}
            allItems={publicItems}
            onRefreshNotifications={() => {
              void loadUserWorkspaceData();
            }}
            onInspectItem={handleInspectItem}
          />
        )}

        {route === 'messages' && profile && (
          <MessagesScreen
            profile={profile}
            messages={messages}
            onMessageSent={() => {
              void loadUserWorkspaceData();
            }}
          />
        )}

        {(route === 'profile' || route === 'settings') && profile && (
          <ProfileSettingsScreen
            profile={profile}
            universities={universities}
            isStaff={isStaff}
            onSaveProfile={saveProfile}
            onSignOut={async () => {
              await signOut();
              setRoute('home');
            }}
            onNavigate={handleNavigate}
          />
        )}

        {route.startsWith('admin-') && profile && isStaff && (
          <AdminWorkspace
            route={route}
            onNavigate={handleNavigate}
            profile={profile}
            isAdmin={isAdmin}
            categories={categories}
            locations={locations}
            onDataMutated={() => {
              void loadCatalogAndPublicItems();
              void loadUserWorkspaceData();
            }}
            onSelectItem={handleInspectItem}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-slate-200 bg-white py-5 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between text-xs text-slate-500">
          <span>CampusFind · Maseno University Lost &amp; Found Management System</span>
          <span>Lost it? Find it. Return it.</span>
        </div>
      </footer>

      <AuthGateModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CampusFindShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
