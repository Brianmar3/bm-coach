"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import type { StudentServiceType } from "@/types/gestion";

import { StudentRecoveryNotice } from "@/componentes/student-recovery-notice";
import { StudentNotificationCenter } from "@/componentes/admin-notification-center";
import { AchievementCelebration } from "@/componentes/achievement-celebration";
import { QuickNoteButton } from "@/componentes/quick-log";
import {
  BmClassesIcon,
  BmEvaluationIcon,
  BmHomeIcon,
  BmAppleIcon,
  BmRoutineIcon,
  type BmIconProps,
} from "@/componentes/icons";
import { PortalHeader, PortalNavigationLink, PORTAL_MOBILE_NAV_CLASS } from "@/componentes/portal-visuals";
import { RestTimerIndicator, RestTimerProvider } from "@/componentes/rest-timer-provider";
import { workspaceBrandingVariables, type WorkspaceBranding } from "@/lib/workspace-branding";
import { WorkspaceBrandingValueProvider } from "@/componentes/workspace-branding-provider";
import { NativePushOnboarding } from "@/componentes/native-push-onboarding";
import { OfflineTrainingBridge } from "@/componentes/offline-training";
import { OfflineClassesBoundary } from "@/componentes/offline-classes";
import type { OfflineClassScope } from "@/lib/offline-classes";
import { hydrateOfflineTraining, offlineTrainingState, subscribeOfflineTraining } from "@/lib/offline-training-client";
import { saveOfflineIdentity } from "@/lib/offline-identity";
import { isCompetitiveGamificationEligible } from "@/lib/student-service";
import { trackPortalHomeScroll } from "@/lib/portal-home-scroll";
import { BmTrophyIcon } from "@/componentes/icons";
import navigationStyles from "./portal-classes-navigation.module.css";

type PortalLink = readonly [title: string, href: string, icon: ComponentType<BmIconProps>];

const allLinks: PortalLink[] = [
  ["Inicio", "/portal", BmHomeIcon],
  ["Rutina", "/portal/rutina", BmRoutineIcon],
  ["Clases", "/portal/clases", BmClassesIcon],
  ["Nutrición", "/portal/nutricion", BmAppleIcon],
  ["Evaluación", "/portal/evaluaciones", BmEvaluationIcon],
];

export function PortalShell({
  studentName,
  studentId,
  classScope,
  profileImageUrl,
  serviceType,
  hasRoutine,
  sportsPoints = false,
  branding,
  children,
}: {
  studentName: string;
  studentId?: string;
  classScope?: OfflineClassScope;
  profileImageUrl: string;
  serviceType: StudentServiceType;
  hasRoutine: boolean;
  sportsPoints?: boolean;
  branding: WorkspaceBranding;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const destination = ["/portal/clases", "/portal/rutina", "/portal/puntos", "/portal/progreso"].includes(pathname);
    if (main.current && previousPath.current === "/portal" && destination) {
      main.current.dataset.impulso = "true";
    }
    previousPath.current = pathname;
  }, [pathname]);
  useEffect(() => {
    if (!studentId) return;
    return trackPortalHomeScroll(window, `bm:portal-home-scroll:${studentId}`, pathname === "/portal");
  }, [pathname, serviceType, studentId]);
  const [currentBranding, setCurrentBranding] = useState(branding);
  const [currentProfileImageUrl, setCurrentProfileImageUrl] =
    useState(profileImageUrl);
  useEffect(() => {
    if (!studentId || !["PERSONALIZED", "MIXED"].includes(serviceType)) return;
    const save = () => {
      const snapshot = offlineTrainingState().snapshot;
      if (snapshot?.studentId === studentId) void saveOfflineIdentity(snapshot.scope, studentId, currentProfileImageUrl, currentBranding).catch(() => {});
    };
    const unsubscribe = subscribeOfflineTraining(save);
    void hydrateOfflineTraining().then(save).catch(() => {});
    window.addEventListener("online", save);
    return () => { unsubscribe(); window.removeEventListener("online", save); };
  }, [studentId, serviceType, currentProfileImageUrl, currentBranding]);
  useEffect(() => {
    let controller: AbortController | null = null;
    let stopped = false;
    async function refreshBranding() {
      if (document.visibilityState === "hidden") return;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch("/api/portal/branding", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const body = await response.json() as WorkspaceBranding;
        if (!stopped && body.accentColor) setCurrentBranding((current) => current.accentColor === body.accentColor && current.logoMode === body.logoMode && current.customLogoUrl === body.customLogoUrl && current.displayName === body.displayName ? current : body);
      } catch (error) {
        if (!(error instanceof Error && error.name === "AbortError")) return;
      }
    }
    const onFocus = () => void refreshBranding();
    const onVisibilityChange = () => { if (document.visibilityState === "visible") void refreshBranding(); };
    void refreshBranding();
    const interval = window.setInterval(() => void refreshBranding(), 10000);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stopped = true;
      controller?.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);
  useEffect(() => {
    const update = (event: Event) => {
      const detail = (event as CustomEvent<{ photoUrl?: string }>).detail;
      setCurrentProfileImageUrl(detail?.photoUrl ?? "");
    };
    window.addEventListener("bm:profile-photo-updated", update);
    return () => window.removeEventListener("bm:profile-photo-updated", update);
  }, []);
  useEffect(() => {
    document.title = currentBranding.displayName;
  }, [currentBranding.displayName]);
  const links = allLinks.filter(([, href]) => {
    if (href === "/portal/clases") return serviceType !== "PERSONALIZED";
    if (href === "/portal/rutina") return serviceType !== "CLASSES" || hasRoutine;
    return true;
  });
  const isHome = pathname === "/portal";
  const showNavigationQuickLog = serviceType !== "MIXED";
  const mobileQuickLogIndex = Math.ceil(links.length / 2);
  const isLinkActive = (href: string) => {
    if (href === "/portal/clases" && (pathname.startsWith("/portal/registro") || pathname.startsWith("/portal/asistencias"))) {
      return true;
    }
    if (
      href === "/portal/rutina" &&
      ["/portal/entrenamiento", "/portal/historial", "/portal/comentarios", "/portal/progreso"].some(
        (route) => pathname.startsWith(route),
      )
    ) {
      return true;
    }
    return href === "/portal" ? pathname === href : pathname.startsWith(href);
  };
  const linkStyle = (href: string) => {
    return isLinkActive(href)
      ? "text-yellow-400"
      : "text-zinc-500 hover:text-zinc-200";
  };

  return <OfflineClassesBoundary scope={classScope}><WorkspaceBrandingValueProvider branding={currentBranding}><RestTimerProvider><AchievementCelebration key={studentId} isHome={isHome} achievementsHref={serviceType === "PERSONALIZED" && !sportsPoints ? "/portal/progreso" : "/portal/puntos"}>
    <div className={`workspace-brand ${isHome ? "portal-home-shell flex min-h-dvh flex-col" : "min-h-screen"} overflow-x-clip bg-[var(--background)] text-[var(--foreground)]`} style={workspaceBrandingVariables(currentBranding.accentColor) as CSSProperties} onClickCapture={(event) => {
      if (navigator.onLine || serviceType === "CLASSES" || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest("a");
      if (!link) return;
      const url = new URL(link.href);
      if (url.origin === window.location.origin && ["/portal", "/portal/rutina"].includes(url.pathname)) { event.preventDefault(); event.stopPropagation(); window.location.assign(url.href); }
    }}>

      <NativePushOnboarding audience="student" />
      <PortalHeader branding={currentBranding} studentName={studentName} profileImageUrl={currentProfileImageUrl} actions={<>{(sportsPoints || isCompetitiveGamificationEligible(serviceType)) && <Link href="/portal/ranking" aria-label="Abrir Ranking" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-yellow-400/20 text-yellow-300 transition-colors hover:bg-yellow-400/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300"><BmTrophyIcon size={22} /></Link>}<StudentNotificationCenter /></>}>
        <nav
          aria-label="Navegación del portal"
          className="mx-auto hidden max-w-6xl gap-5 px-5 pb-2 md:flex"
        >
          {links.map(([title, href]) => (
            <Link
              key={href}
              href={href}
              className={`border-b-2 px-1 py-2 text-sm font-semibold transition ${linkStyle(
                href,
              )} ${
                linkStyle(href) === "text-yellow-400"
                  ? "border-yellow-400"
                  : "border-transparent"
              }`}
            >
              {title}
            </Link>
          ))}
          {showNavigationQuickLog && <QuickNoteButton placement="inline" />}
        </nav>
      </PortalHeader>

      <main key={pathname} ref={main} className={`portal-nav-content ${navigationStyles.enter} mx-auto max-w-6xl p-2.5 pb-[calc(var(--portal-bottom-nav-height)+var(--portal-bottom-nav-offset)+var(--portal-bottom-nav-clearance)+env(safe-area-inset-bottom))] sm:p-6 md:pb-12`}>
        {(serviceType === "PERSONALIZED" || serviceType === "MIXED") && <OfflineTrainingBridge />}
        {isHome && studentId && <StudentRecoveryNotice key={studentId} studentId={studentId} />}
        {children}
      </main>

      <RestTimerIndicator />

      <nav
        aria-label="Navegación móvil del portal"
        style={{ gridTemplateColumns: `repeat(${links.length + (showNavigationQuickLog ? 1 : 0)}, minmax(0, 1fr))` }}
        className={PORTAL_MOBILE_NAV_CLASS}
      >
        {links.map(([title, href, Icon], index) => {
          const active = isLinkActive(href);
          return (
            <span key={href} className="contents">
            {showNavigationQuickLog && index === mobileQuickLogIndex && <QuickNoteButton placement="navigation" />}
            <PortalNavigationLink title={title} href={href} Icon={Icon} active={active} />
            </span>
          );
        })}
        {showNavigationQuickLog && mobileQuickLogIndex === links.length && <QuickNoteButton placement="navigation" />}
      </nav>
    </div>
  </AchievementCelebration></RestTimerProvider></WorkspaceBrandingValueProvider></OfflineClassesBoundary>;
}
