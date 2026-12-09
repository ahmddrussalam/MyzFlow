"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Dialog as D } from "radix-ui";
import { BookOpen, ChevronsLeft, ChevronsRight, LogOut, Menu, Plus, Settings, Store, X } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Dropdown, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger } from "@/components/ui/dropdown";
import { logoutAction } from "@/server/actions/auth";
import { cn } from "@/lib/utils";
import { LinkPendingDot } from "@/components/nav-progress";
import { LanguageSwitch } from "@/components/language-switch";
import { StartTourMenuItem, Tour } from "@/components/tour";
import { isActive, mobileTabs, navGroups, type NavBadgeKey } from "./nav";

import { useT } from "@/i18n/client";
export const SIDEBAR_COOKIE = "myzflow_sidebar";

const allItems = navGroups.flatMap((g) => g.items);

interface ShellProps {
  children: ReactNode;
  user: { name: string; email: string };
  storeName: string;
  badges: Partial<Record<NavBadgeKey, number>>;
  initialCollapsed: boolean;
  /** Auto-start the guided tour on first visit (the shared demo account). */
  tourAutoStart: boolean;
}

export function AppShell({ children, user, storeName, badges, initialCollapsed, tourAutoStart }: ShellProps) {
  const { t } = useT();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <Tour autoStart={tourAutoStart} />
      <aside
        data-tour="sidebar"
        className={cn(
          "no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-sidebar transition-[width] duration-200 lg:flex",
          collapsed ? "w-[68px]" : "w-[248px]",
        )}
      >
        <div className={cn("flex h-16 items-center", collapsed ? "justify-center" : "px-5")}>
          <Link href="/dashboard" aria-label={t("MyzFlow – Dashboard")}>
            <Logo collapsed={collapsed} />
          </Link>
        </div>
        <NavList collapsed={collapsed} badges={badges} />
        <div className={cn("space-y-1 border-t border-border p-3", collapsed && "flex flex-col items-center")}>
          <div data-tour="theme">
            <ThemeToggle withLabel={!collapsed} />
          </div>
          {!collapsed && <LanguageSwitch className="mb-1 w-full justify-between" />}
          <button
            type="button"
            onClick={toggleCollapsed}
            className={cn(
              "inline-flex items-center gap-2 rounded-md text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
              collapsed ? "size-10 justify-center" : "h-9 w-full px-2.5",
            )}
            aria-label={collapsed ? t("Lebarkan sidebar") : t("Ciutkan sidebar")}
            title={collapsed ? t("Lebarkan sidebar") : t("Ciutkan sidebar")}
          >
            {collapsed ? <ChevronsRight className="size-[18px]" /> : <ChevronsLeft className="size-[18px]" />}
            {!collapsed && <span>{t("Ciutkan")}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      <D.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <D.Portal>
          <D.Overlay className="overlay-motion fixed inset-0 z-40 bg-black/40 lg:hidden" />
          <D.Content className="drawer-motion fixed inset-y-0 left-0 z-50 flex w-[84%] max-w-[300px] flex-col bg-sidebar shadow-pop lg:hidden">
            <D.Title className="sr-only">{t("Menu navigasi")}</D.Title>
            <D.Description className="sr-only">{t("Semua halaman MyzFlow")}</D.Description>
            <div className="flex h-16 items-center justify-between px-5">
              <Logo />
              <D.Close className="rounded-md p-2 text-muted-foreground hover:bg-muted" aria-label={t("Tutup menu")}>
                <X className="size-5" />
              </D.Close>
            </div>
            <NavList badges={badges} onNavigate={() => setDrawerOpen(false)} />
            <div className="space-y-2 border-t border-border p-3">
              <ThemeToggle withLabel />
              <LanguageSwitch className="w-full justify-between" />
            </div>
          </D.Content>
        </D.Portal>
      </D.Root>

      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200 print:!pl-0", collapsed ? "lg:pl-[68px]" : "lg:pl-[248px]")}>
        {/* Top bar */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-background/85 px-3 backdrop-blur-md sm:px-5 lg:h-16 lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setDrawerOpen(true)} aria-label={t("Buka menu")}>
            <Menu className="size-5" />
          </Button>
          <Link href="/dashboard" className="lg:hidden" aria-label={t("Dashboard")}>
            <LogoMark className="size-7" />
          </Link>
          <div className="ml-1 hidden min-w-0 items-center gap-2 text-sm text-muted-foreground lg:flex">
            <Store className="size-4" />
            <span className="truncate font-medium text-foreground">{storeName}</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link href="/sales/new">
                <Plus /> {" "}{t("Penjualan baru")}</Link>
            </Button>
            <span data-tour="theme" className="inline-flex lg:hidden">
              <ThemeToggle />
            </span>
            <UserMenu user={user} storeName={storeName} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-3 pt-4 pb-28 sm:px-5 lg:px-8 lg:pt-6 lg:pb-12 print:max-w-none print:p-0">
          <PageFade>{children}</PageFade>
        </main>
      </div>

      {/* Mobile bottom tabs */}
      <nav
        data-tour="tabs"
        className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        aria-label={t("Navigasi utama")}
      >
        {mobileTabs.map((tab) => (
          <MobileTab key={tab.href} item={tab} />
        ))}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-muted-foreground"
        >
          <Menu className="size-5" />
          {t("Menu")}</button>
      </nav>
    </div>
  );
}

/**
 * Re-mounts per path so each page eases in instead of popping.
 * Fill mode "backwards", not "both": a transform left on this wrapper after the animation
 * would make it the containing block for `position: fixed` children (the cashier's floating
 * pay bar), so they would scroll with the page instead of staying on screen.
 */
function PageFade({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="animate-[page-in_220ms_ease-out_backwards]">
      {children}
    </div>
  );
}

function NavList({
  collapsed,
  badges,
  onNavigate,
}: {
  collapsed?: boolean;
  badges: Partial<Record<NavBadgeKey, number>>;
  onNavigate?: () => void;
}) {
  const { t } = useT();
  const pathname = usePathname();
  return (
    <nav className="flex-1 [scrollbar-width:thin] overflow-y-auto px-3 pb-4" aria-label={t("Navigasi")}>
      {navGroups.map((group) => (
        <div key={group.label} className="mt-4 first:mt-1">
          {collapsed ? (
            <div className="mx-auto mb-2 h-px w-6 bg-border" />
          ) : (
            <p className="mb-1 px-2.5 text-[11px] font-medium tracking-wider text-muted-foreground/80 uppercase">
              {t(group.label)}
            </p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(item, pathname, allItems);
              const count = item.badge ? badges[item.badge] ?? 0 : 0;
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? t(item.label) : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-md text-sm transition-colors",
                      collapsed ? "mx-auto size-10 justify-center" : "h-9 px-2.5",
                      active
                        ? "bg-primary-soft font-medium text-primary-soft-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {active && !collapsed && (
                      <span className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r bg-primary" aria-hidden />
                    )}
                    <Icon className="size-[18px] shrink-0" />
                    {!collapsed && <span className="truncate">{t(item.label)}</span>}
                    {!collapsed && (
                      <span className="ml-auto flex items-center gap-1.5">
                        <LinkPendingDot />
                        {count > 0 && (
                          <span className="rounded-full bg-danger-soft px-1.5 text-[11px] font-semibold text-danger num">{count}</span>
                        )}
                      </span>
                    )}
                    {collapsed && count > 0 && (
                      <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-danger" aria-label={`${count}`} />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function MobileTab({ item }: { item: (typeof mobileTabs)[number] }) {
  const { t } = useT();
  const pathname = usePathname();
  const active = isActive(item, pathname, mobileTabs);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]",
        active ? "font-medium text-primary" : "text-muted-foreground",
      )}
    >
      <Icon className="size-5" />
      {t(item.label)}
    </Link>
  );
}

function UserMenu({ user, storeName }: { user: { name: string; email: string }; storeName: string }) {
  const { t } = useT();
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
  return (
    <Dropdown>
      <DropdownTrigger
        className="flex size-10 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        aria-label={t("Menu akun")}
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary-soft-foreground">
          {initials || "U"}
        </span>
      </DropdownTrigger>
      <DropdownContent className="w-60">
        <DropdownLabel>
          <span className="block truncate text-sm font-medium text-foreground">{user.name}</span>
          <span className="block truncate">{user.email}</span>
          <span className="mt-1 block truncate">{storeName}</span>
        </DropdownLabel>
        <DropdownSeparator />
        <DropdownItem asChild>
          <Link href="/settings">
            <Settings /> {" "}{t("Pengaturan")}</Link>
        </DropdownItem>
        <DropdownItem asChild>
          <Link href="/panduan">
            <BookOpen /> {" "}{t("Panduan penggunaan")}</Link>
        </DropdownItem>
        <StartTourMenuItem />
        <DropdownItem onSelect={() => logoutAction()} className="text-danger [&_svg]:text-danger">
          <LogOut /> {" "}{t("Keluar")}</DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}
