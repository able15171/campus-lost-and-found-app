import React from 'react';
import {
  Bell,
  Compass,
  Home,
  PlusCircle,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { AppRoute, UserProfile } from '../types/campusfind';

interface NavigationProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  unreadNotifications: number;
  unreadMessages: number;
  profile: UserProfile | null;
  isStaff: boolean;
  onOpenAuth: () => void;
}

export function Navigation({
  currentRoute,
  onNavigate,
  unreadNotifications,
  unreadMessages,
  profile,
  isStaff,
  onOpenAuth,
}: NavigationProps) {
  const isExploreActive =
    currentRoute === 'explore' ||
    currentRoute === 'lost' ||
    currentRoute === 'found' ||
    currentRoute === 'item-details';

  const isActivityActive =
    currentRoute === 'my-reports' || currentRoute === 'my-claims';

  const isAdminActive = currentRoute.startsWith('admin-');

  return (
    <>
      {/* Desktop Top Bar: Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-xl font-bold tracking-tight text-[#174EA6] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#174EA6]"
          >
            CampusFind
          </button>

          {/* Zone 2: 4-5 Single-Line Text Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentRoute === 'home'
                  ? 'border-[#174EA6] text-[#174EA6] font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                isExploreActive
                  ? 'border-[#174EA6] text-[#174EA6] font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Explore
            </button>
            <button
              type="button"
              onClick={() => onNavigate('my-reports')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                isActivityActive
                  ? 'border-[#174EA6] text-[#174EA6] font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              My Activity
            </button>
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentRoute === 'messages'
                  ? 'border-[#174EA6] text-[#174EA6] font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Messages{unreadMessages > 0 ? ` (${unreadMessages})` : ''}
            </button>
            {isStaff && (
              <button
                type="button"
                onClick={() => onNavigate('admin-dashboard')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  isAdminActive
                    ? 'border-[#174EA6] text-[#174EA6] font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Admin</span>
              </button>
            )}
          </nav>

          {/* Zone 3: 1 Primary CTA + Profile/Sign-in Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label="Notifications"
              className="hidden md:inline-flex relative items-center justify-center w-11 h-11 rounded-xl text-slate-600 hover:bg-[#EFF6FF] hover:text-[#174EA6] transition-colors cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#174EA6] text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            {profile ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                aria-label="User Profile"
                className="inline-flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#3B82F6] text-sm font-medium text-slate-800 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-[#174EA6] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {profile.fullName.charAt(0).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[120px] truncate">
                  {profile.fullName.split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                profile ? onNavigate('report-lost') : onOpenAuth()
              }
              className="hidden md:inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#123E85] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Report Item
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (5 Tabs, <= 15% Viewport Height) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium ${
              currentRoute === 'home' ? 'text-[#174EA6]' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="mt-1">Home</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium ${
              isExploreActive ? 'text-[#174EA6]' : 'text-slate-500'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span className="mt-1">Explore</span>
          </button>

          <button
            type="button"
            onClick={() =>
              profile ? onNavigate('report-lost') : onOpenAuth()
            }
            className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-semibold ${
              currentRoute === 'report-lost' || currentRoute === 'report-found'
                ? 'text-[#174EA6]'
                : 'text-[#3B82F6]'
            }`}
          >
            <PlusCircle className="w-6 h-6" />
            <span className="mt-0.5">Report</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className={`relative flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium ${
              currentRoute === 'notifications'
                ? 'text-[#174EA6]'
                : 'text-slate-500'
            }`}
          >
            <Bell className="w-5 h-5" />
            {unreadNotifications > 0 && (
              <span className="absolute top-1.5 right-4 w-4 h-4 rounded-full bg-[#174EA6] text-white text-[9px] font-bold flex items-center justify-center">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
            <span className="mt-1">Alerts</span>
          </button>

          <button
            type="button"
            onClick={() =>
              profile ? onNavigate('profile') : onOpenAuth()
            }
            className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium ${
              currentRoute === 'profile' ||
              currentRoute === 'settings' ||
              isAdminActive
                ? 'text-[#174EA6]'
                : 'text-slate-500'
            }`}
          >
            <UserIcon className="w-5 h-5" />
            <span className="mt-1">{profile ? 'Profile' : 'Sign In'}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
