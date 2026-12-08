import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  Lock,
  MapPin,
  Package,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AppRoute,
  CampusLocation,
  Category,
  ItemPrivateDetails,
  ItemReport,
  OwnershipClaim,
  RecoveryRecord,
  UserProfile,
  UserRole,
} from '../types/campusfind';
import {
  getItemPrivateDetails,
  listAllClaimsForStaff,
  listAllItemsForStaff,
  listRecoveryRecords,
  listUsersForAdmin,
  reviewClaimDecision,
  saveCategory,
  saveLocation,
  seedCampusSampleData,
  updateItemStatusByStaff,
  updateUserByAdmin,
} from '../services/firestoreService';

interface AdminWorkspaceProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  profile: UserProfile;
  isAdmin: boolean;
  categories: Category[];
  locations: CampusLocation[];
  onDataMutated: () => void;
  onSelectItem: (item: ItemReport) => void;
}

export function AdminWorkspace({
  route,
  onNavigate,
  profile,
  isAdmin,
  categories,
  locations,
  onDataMutated,
  onSelectItem,
}: AdminWorkspaceProps) {
  const [items, setItems] = useState<ItemReport[]>([]);
  const [claims, setClaims] = useState<OwnershipClaim[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [recoveries, setRecoveries] = useState<RecoveryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionNotice, setActionNotice] = useState('');

  // Claim verification modal state
  const [inspectingClaim, setInspectingClaim] = useState<OwnershipClaim | null>(
    null
  );
  const [claimItemPrivate, setClaimItemPrivate] =
    useState<ItemPrivateDetails | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [handoverPoint, setHandoverPoint] = useState(
    'Main Gate Security Desk'
  );

  // Catalog form state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationZone, setNewLocationZone] = useState('Siriba Campus');

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [allItems, allClaims, allRecoveries, allUsers] = await Promise.all([
        listAllItemsForStaff(),
        listAllClaimsForStaff(),
        listRecoveryRecords(profile.uid, true),
        isAdmin ? listUsersForAdmin() : Promise.resolve([]),
      ]);
      setItems(allItems);
      setClaims(allClaims);
      setRecoveries(allRecoveries);
      setUsers(allUsers);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, [isAdmin, profile.uid]);

  const handleInspectClaim = async (claim: OwnershipClaim) => {
    setInspectingClaim(claim);
    setReviewNotes(claim.reviewNotes || '');
    const details = await getItemPrivateDetails(claim.itemId);
    setClaimItemPrivate(details);
  };

  const handleClaimAction = async (
    claim: OwnershipClaim,
    decision: 'APPROVED' | 'REJECTED' | 'RECOVERED'
  ) => {
    await reviewClaimDecision({
      claim,
      reviewer: profile,
      decision,
      reviewNotes:
        reviewNotes.trim() ||
        (decision === 'APPROVED'
          ? 'Ownership details verified. Proceed to campus handover desk.'
          : decision === 'RECOVERED'
          ? 'ID verified and item handed over to rightful owner.'
          : 'Verification details did not match item records.'),
      handoverLocation: handoverPoint,
    });
    setInspectingClaim(null);
    setActionNotice(`Claim "${claim.itemName}" updated to ${decision}.`);
    await loadAdminData();
    onDataMutated();
  };

  const handleModerateItem = async (
    item: ItemReport,
    status: 'APPROVED' | 'REJECTED' | 'CLOSED'
  ) => {
    await updateItemStatusByStaff(item.id, status, status === 'APPROVED');
    setActionNotice(`Item "${item.itemName}" marked as ${status}.`);
    await loadAdminData();
    onDataMutated();
  };

  const handleRoleChange = async (target: UserProfile, role: UserRole) => {
    await updateUserByAdmin(target.uid, { role });
    setActionNotice(`Updated ${target.fullName}'s role to ${role}.`);
    await loadAdminData();
  };

  const handleToggleSuspend = async (target: UserProfile) => {
    await updateUserByAdmin(target.uid, { isSuspended: !target.isSuspended });
    setActionNotice(
      `${target.fullName} is now ${!target.isSuspended ? 'suspended' : 'active'}.`
    );
    await loadAdminData();
  };

  const handleSeedSamples = async () => {
    const res = await seedCampusSampleData(profile);
    if (res.seeded) {
      setActionNotice(
        `Initialized Maseno University catalog and ${res.count} sample listings.`
      );
      await loadAdminData();
      onDataMutated();
    } else {
      setActionNotice('Campus sample dataset has already been initialized.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    const slug = newCategoryName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    await saveCategory({
      id: `cat-${slug}`,
      name: newCategoryName.trim(),
      slug,
      sortOrder: categories.length + 1,
    });
    setNewCategoryName('');
    setActionNotice('New item category saved.');
    onDataMutated();
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLocationName.trim()) return;
    const slug = newLocationName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    await saveLocation({
      id: `loc-${slug}`,
      universityId: 'maseno-uni',
      name: newLocationName.trim(),
      zone: newLocationZone.trim() || 'Main Campus',
      isHandoverPoint: true,
    });
    setNewLocationName('');
    setActionNotice('New campus location saved.');
    onDataMutated();
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Item Name',
      'Type',
      'Status',
      'Reporter',
      'Date Reported',
    ];
    const rows = items.map((i) => [
      i.id,
      `"${i.itemName.replace(/"/g, '""')}"`,
      i.itemType,
      i.itemStatus,
      `"${i.reporterName.replace(/"/g, '""')}"`,
      i.dateReported,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `campusfind-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const pendingClaimsCount = claims.filter(
    (c) => c.claimStatus === 'PENDING'
  ).length;
  const approvedClaimsCount = claims.filter(
    (c) => c.claimStatus === 'APPROVED'
  ).length;
  const recoveredItemsCount = items.filter(
    (i) => i.itemStatus === 'RECOVERED'
  ).length;

  const tabs: { route: AppRoute; label: string; adminOnly?: boolean }[] = [
    { route: 'admin-dashboard', label: 'Overview' },
    { route: 'admin-claims', label: `Claims (${pendingClaimsCount})` },
    { route: 'admin-items', label: `Items (${items.length})` },
    { route: 'admin-users', label: 'Users', adminOnly: true },
    { route: 'admin-analytics', label: 'Analytics & Catalog' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            CampusFind Administration Console
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Verify ownership claims, moderate listings, manage campus locations, and review analytics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl self-start">
          {tabs
            .filter((t) => !t.adminOnly || isAdmin)
            .map((t) => (
              <button
                key={t.route}
                type="button"
                onClick={() => onNavigate(t.route)}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  route === t.route
                    ? 'bg-[#174EA6] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
        </div>
      </div>

      {actionNotice && (
        <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-sm text-[#174EA6] flex items-center justify-between gap-3">
          <span className="font-medium">{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice('')}
            className="text-xs font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="bg-white rounded-2xl border border-slate-200 h-28 animate-pulse"
            />
          ))}
        </div>
      ) : null}

      {/* 1. Admin Overview */}
      {route === 'admin-dashboard' && !loading && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500 font-medium">Total Listings</p>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900">
                {items.length}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500 font-medium">Pending Claims</p>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-amber-700">
                {pendingClaimsCount}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500 font-medium">Awaiting Handover</p>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#174EA6]">
                {approvedClaimsCount}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500 font-medium">Recovered Items</p>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-emerald-700">
                {recoveredItemsCount}
              </p>
            </div>
          </div>

          {isAdmin && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#174EA6]" />
                  <span>Maseno University Starter Catalog &amp; Sample Listings</span>
                </h2>
                <p className="text-sm text-slate-500">
                  Initialize default universities, 10 categories, 10 Maseno campus locations, and 6 starter lost &amp; found listings once.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSeedSamples()}
                className="min-h-[44px] px-5 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Initialize Campus Data
              </button>
            </div>
          )}

          {/* Recent Claims Queue */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Claims Requiring Review
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('admin-claims')}
                className="text-sm font-semibold text-[#174EA6] hover:underline cursor-pointer"
              >
                Manage All Claims
              </button>
            </div>

            {claims.length === 0 ? (
              <p className="text-sm text-slate-500">
                No ownership claims have been submitted yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {claims.slice(0, 5).map((claim) => (
                  <div
                    key={claim.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {claim.itemName}
                      </p>
                      <p className="text-xs text-slate-500">
                        Claimant: {claim.claimantName} · Status: {claim.claimStatus}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleInspectClaim(claim)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#EFF6FF] text-[#174EA6] text-xs font-semibold hover:bg-blue-100 self-start sm:self-auto cursor-pointer"
                    >
                      Verify Ownership
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Manage Claims */}
      {route === 'admin-claims' && !loading && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              Ownership Claims Verification Queue
            </h2>
          </div>

          {claims.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No ownership claims found.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {claims.map((claim) => (
                <div
                  key={claim.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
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
                      <span className="text-slate-500">
                        Claimant: {claim.claimantName}
                      </span>
                    </div>
                    <p className="text-base font-bold text-slate-900">
                      {claim.itemName}
                    </p>
                    <p className="text-sm text-slate-600">
                      {claim.ownershipDescription}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleInspectClaim(claim)}
                    className="min-h-[42px] px-4 rounded-xl bg-[#174EA6] text-white text-xs font-semibold hover:bg-[#123E85] whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
                  >
                    Review &amp; Decide
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Manage Items */}
      {route === 'admin-items' && !loading && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900">
              Moderate Reported Items
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                  <th className="py-3 px-4 font-semibold">Item</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Reporter</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className="text-left hover:text-[#174EA6] hover:underline"
                      >
                        {item.itemName}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-600">
                      {item.itemType}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.reporterName}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                      {item.itemStatus}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void handleModerateItem(item, 'APPROVED')}
                        className="text-xs font-semibold text-[#174EA6] hover:underline cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleModerateItem(item, 'REJECTED')}
                        className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        Flag/Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleModerateItem(item, 'CLOSED')}
                        className="text-xs font-semibold text-slate-600 hover:underline cursor-pointer"
                      >
                        Close
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Manage Users */}
      {route === 'admin-users' && isAdmin && !loading && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-[#174EA6]" />
            <h2 className="text-lg font-bold text-slate-900">
              Manage University Users &amp; Roles
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                  <th className="py-3 px-4 font-semibold">Full Name</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Reg / ID</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {u.fullName}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">
                      {u.registrationNumber || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          void handleRoleChange(u, e.target.value as UserRole)
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs bg-white"
                      >
                        <option value="student">Student</option>
                        <option value="staff">Staff</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleToggleSuspend(u)}
                        className={`text-xs font-semibold hover:underline cursor-pointer ${
                          u.isSuspended ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {u.isSuspended ? 'Restore Account' : 'Suspend'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Reports, Analytics & Catalog Management */}
      {route === 'admin-analytics' && !loading && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#174EA6]" />
                <h2 className="text-lg font-bold text-slate-900">
                  Category &amp; Recovery Analytics
                </h2>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="min-h-[42px] px-4 rounded-xl bg-[#174EA6] text-white text-xs font-semibold hover:bg-[#123E85] inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV Report</span>
              </button>
            </div>

            <div className="space-y-3">
              {categories.map((cat) => {
                const count = items.filter((i) => i.categoryId === cat.id).length;
                const pct = items.length
                  ? Math.round((count / items.length) * 100)
                  : 0;
                return (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">
                        {cat.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EFF6FF] overflow-hidden">
                      <div
                        className="h-full bg-[#174EA6] rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isAdmin && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <form
                onSubmit={handleAddCategory}
                className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
              >
                <h3 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#174EA6]" />
                  <span>Add Item Category</span>
                </h3>
                <input
                  type="text"
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g., Musical Instruments"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-[#174EA6] text-white text-xs font-semibold hover:bg-[#123E85] cursor-pointer"
                >
                  Save Category
                </button>
              </form>

              <form
                onSubmit={handleAddLocation}
                className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
              >
                <h3 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#174EA6]" />
                  <span>Add Campus Location</span>
                </h3>
                <input
                  type="text"
                  required
                  value={newLocationName}
                  onChange={(e) => setNewLocationName(e.target.value)}
                  placeholder="e.g., School of Medicine Wing"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
                <input
                  type="text"
                  value={newLocationZone}
                  onChange={(e) => setNewLocationZone(e.target.value)}
                  placeholder="Zone (e.g., College Campus)"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-[#174EA6] text-white text-xs font-semibold hover:bg-[#123E85] cursor-pointer"
                >
                  Save Location
                </button>
              </form>
            </div>
          )}

          {recoveries.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                Recent Verified Recovery Log
              </h3>
              <div className="divide-y divide-slate-100 text-sm">
                {recoveries.map((r) => (
                  <div
                    key={r.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{r.itemName}</p>
                      <p className="text-xs text-slate-500">
                        Returned to {r.ownerName} at {r.handoverLocation} · Verified by{' '}
                        {r.verifierName}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700">
                      Recovered
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Claim Verification Decision Modal */}
      {inspectingClaim && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-xl w-full p-6 sm:p-8 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Verify Ownership Claim
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Item: {inspectingClaim.itemName} · Claimant:{' '}
                  {inspectingClaim.claimantName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingClaim(null)}
                className="text-sm font-semibold text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-[#EFF6FF] space-y-1">
                <p className="text-xs font-semibold text-[#174EA6]">
                  Claimant&apos;s Ownership Proof
                </p>
                <p className="text-sm text-slate-800">
                  {inspectingClaim.ownershipDescription}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#174EA6]" />
                  <span>Private Identifying Marks on Record</span>
                </p>
                <p className="text-sm text-slate-700">
                  {claimItemPrivate?.identifyingMarks ||
                    'No private marks stored for this listing.'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Handover Location
                </label>
                <input
                  type="text"
                  value={handoverPoint}
                  onChange={(e) => setHandoverPoint(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Verification Decision Notes
                </label>
                <textarea
                  rows={2}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Notes for claimant and recovery audit log..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => void handleClaimAction(inspectingClaim, 'APPROVED')}
                className="min-h-[42px] px-4 rounded-xl bg-[#174EA6] text-white text-xs font-semibold hover:bg-[#123E85] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Approve Claim</span>
              </button>
              <button
                type="button"
                onClick={() => void handleClaimAction(inspectingClaim, 'RECOVERED')}
                className="min-h-[42px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirm Handover (Recovered)</span>
              </button>
              <button
                type="button"
                onClick={() => void handleClaimAction(inspectingClaim, 'REJECTED')}
                className="min-h-[42px] px-4 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                <span>Reject Claim</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
