'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Menu, X, Bell, Search, LogOut, ChevronDown, Globe, LayoutDashboard, CalendarDays, FileHeart,
  ShieldCheck, MessagesSquare, UserRound, CalendarPlus, Stethoscope, ListOrdered, Users, Clock4,
  UserCog, BriefcaseMedical, Wallet, Building2, ChartNoAxesCombined, Megaphone, BadgeCheck,
  Settings, CreditCard, LifeBuoy, ScrollText, Shield, Sparkles, BookOpen, BellRing,
  Layers,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type PortalIconName =
  | 'layout-dashboard'
  | 'calendar-days'
  | 'file-heart'
  | 'shield-check'
  | 'messages-square'
  | 'user-round'
  | 'calendar-plus'
  | 'stethoscope'
  | 'list-ordered'
  | 'users'
  | 'clock'
  | 'user-cog'
  | 'briefcase-medical'
  | 'wallet'
  | 'building-2'
  | 'chart-no-axes-combined'
  | 'megaphone'
  | 'book-open'
  | 'bell-ring'
  | 'badge-check'
  | 'settings'
  | 'credit-card'
  | 'life-buoy'
  | 'scroll-text'
  | 'shield'
  | 'sparkles'
  | 'bell'
  | 'layers';

export type PortalNavItem = { href: string; label: string; icon: PortalIconName };

const portalIcons: Record<PortalIconName, LucideIcon> = {
  'layout-dashboard': LayoutDashboard,
  'calendar-days': CalendarDays,
  'file-heart': FileHeart,
  'shield-check': ShieldCheck,
  'messages-square': MessagesSquare,
  'user-round': UserRound,
  'calendar-plus': CalendarPlus,
  stethoscope: Stethoscope,
  'list-ordered': ListOrdered,
  users: Users,
  clock: Clock4,
  'user-cog': UserCog,
  'briefcase-medical': BriefcaseMedical,
  wallet: Wallet,
  'building-2': Building2,
  'chart-no-axes-combined': ChartNoAxesCombined,
  megaphone: Megaphone,
  'book-open': BookOpen,
  'bell-ring': BellRing,
  'badge-check': BadgeCheck,
  settings: Settings,
  'credit-card': CreditCard,
  'life-buoy': LifeBuoy,
  'scroll-text': ScrollText,
  shield: Shield,
  sparkles: Sparkles,
  bell: Bell,
  layers: Layers,
};

export function PortalShell({
  locale,
  portalLabel,
  portalName,
  homeHref,
  user,
  nav,
  secondaryNav = [],
  children,
}: {
  locale: Locale;
  portalLabel: string;
  portalName: string;
  homeHref: string;
  user: { name: string; role: string; email: string; initials: string };
  nav: PortalNavItem[];
  secondaryNav?: PortalNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<Array<{ id: string; title: string; body: string; readAt: string | null }>>([]);

  useEffect(() => {
    let mounted = true;
    fetch('/api/v1/notifications', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!mounted || !body?.data) return;
        setUnreadCount(Number(body.data.unread ?? 0));
        setRecentNotifs(Array.isArray(body.data.items) ? body.data.items.slice(0, 5) : []);
      })
      .catch(() => null);
    return () => {
      mounted = false;
    };
  }, [pathname]);

  const navContent = (
    <>
      <div className="flex h-[68px] items-center gap-2.5 border-b border-white/10 px-5">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[11px] font-extrabold text-navy-900">N</span>
          <span className="leading-none">
            <span className="block text-sm font-extrabold text-white">NABD</span>
            <span className="mt-0.5 block text-[9px] font-semibold tracking-[0.18em] text-blue-300 rtl:tracking-normal">نَبْض</span>
          </span>
        </Link>
        <span className="ms-auto rounded-md bg-white/10 px-2 py-1 text-[8px] font-bold text-blue-100">{portalLabel}</span>
      </div>

      <div className="px-3 py-4">
        <p className="px-2 text-[9px] font-bold uppercase tracking-[0.16em] text-blue-200 rtl:tracking-normal">{portalName}</p>
        <nav className="mt-2 grid gap-0.5">
          {nav.map((item) => {
            const active = pathname === item.href || (item.href !== homeHref && pathname.startsWith(item.href));
            const Icon = portalIcons[item.icon];
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={() => setOpen(false)}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition',
                  active ? 'bg-white/10 text-white ring-1 ring-white/10' : 'text-blue-100/90 hover:bg-white/5 hover:text-white',
                )}
              >
                <Icon className={cn('h-4 w-4', active ? 'text-blue-300' : 'text-blue-200')} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {secondaryNav.length > 0 && (
          <>
            <div className="my-3 h-px bg-white/10" />
            <nav className="grid gap-0.5">
              {secondaryNav.map((item) => {
                const Icon = portalIcons[item.icon];
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-blue-100/90 transition hover:bg-white/5 hover:text-white"
                  >
                    <Icon className="h-4 w-4 text-blue-200" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </>
        )}
      </div>

      <div className="mt-auto border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-white/5 p-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-400/20 text-[11px] font-bold text-white">{user.initials}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-white">{user.name}</p>
            <p className="truncate text-[9px] text-blue-200">{user.role}</p>
          </div>
          <ChevronDown className="h-3.5 w-3.5 text-blue-200" />
        </div>
        {/*
          Sign-out must never be a GET link: Next.js prefetches links as they
          enter the viewport, which revoked the session in the background and
          then redirected the user to /login on the next click.
        */}
        <form action="/logout" method="post" className="mt-2">
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[11px] font-semibold text-blue-100/90 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> {locale === 'ar' ? 'تسجيل الخروج' : 'Sign out'}
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-navy-900 focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-white focus:shadow-lg"
      >
        {locale === 'ar' ? 'تخطي إلى المحتوى الرئيسي' : 'Skip to main content'}
      </a>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-60 flex-col bg-navy-900 lg:flex">{navContent}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-label="Close menu" />
          <aside className="absolute inset-y-0 start-0 flex w-64 flex-col bg-navy-900 shadow-2xl">
            <button type="button" onClick={() => setOpen(false)} className="absolute end-2 top-2 rounded-lg p-1.5 text-white/60 hover:bg-white/10" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      <div className="lg:ps-60">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6">
            <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-navy-800 lg:hidden" aria-label="Open menu">
              <Menu className="h-4 w-4" />
            </button>

            <div className="hidden items-center gap-2 text-[11px] text-slate-600 sm:flex">
              <span className="font-semibold text-slate-700">{portalLabel}</span>
              <span>/</span>
              <span className="text-navy-800">{portalName}</span>
            </div>

            <div className="ms-auto flex items-center gap-2">
              <form action={homeHref} className="relative hidden md:block">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
                <input
                  name="q"
                  aria-label={locale === 'ar' ? 'بحث سريع' : 'Quick search'}
                  placeholder={locale === 'ar' ? 'بحث سريع…' : 'Quick search…'}
                  className="h-9 w-48 rounded-xl border border-slate-200 bg-slate-50/70 ps-8 pe-3 text-[11px] outline-none placeholder:text-slate-600 focus:border-blue-400 focus:bg-white"
                />
              </form>
              <Link href="/" className="hidden h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex">
                <Globe className="h-3.5 w-3.5" /> {locale === 'ar' ? 'الموقع' : 'Website'}
              </Link>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-expanded={notifOpen}
                  aria-label={locale === 'ar' ? `الإشعارات (${unreadCount} غير مقروء)` : `Notifications (${unreadCount} unread)`}
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 ? (
                    <span className="absolute -end-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  ) : null}
                </button>
                {notifOpen ? (
                  <div className="absolute end-0 top-12 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-extrabold text-navy-900">
                        {locale === 'ar' ? 'أحدث الإشعارات' : 'Recent notifications'}
                      </span>
                      <span className="text-[10px] font-bold text-slate-600">{unreadCount} {locale === 'ar' ? 'غير مقروء' : 'unread'}</span>
                    </div>
                    {recentNotifs.length ? (
                      <div className="max-h-60 space-y-2 overflow-y-auto">
                        {recentNotifs.map((n) => (
                          <div key={n.id} className={cn('rounded-xl p-2 text-[11px]', n.readAt ? 'bg-slate-50/70' : 'bg-blue-50/60')}>
                            <p className="font-bold text-navy-900">{n.title}</p>
                            <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-600">{n.body}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="py-4 text-center text-[11px] text-slate-600">
                        {locale === 'ar' ? 'لا توجد إشعارات جديدة.' : 'No notifications right now.'}
                      </p>
                    )}
                    {homeHref === '/patient' ? (
                      <Link
                        href="/patient/notifications"
                        onClick={() => setNotifOpen(false)}
                        className="mt-2 block rounded-xl bg-slate-100 py-1.5 text-center text-[11px] font-bold text-navy-900 hover:bg-slate-200"
                      >
                        {locale === 'ar' ? 'عرض جميع الإشعارات' : 'View all notifications'}
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-navy-900 ring-1 ring-blue-100">{user.initials}</span>
            </div>
          </div>
        </header>

        <main id="main-content" className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:py-8 lg:pb-24">{children}</main>
      </div>
    </div>
  );
}
