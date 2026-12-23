import type { ReactNode } from "react";
import { TrainerModuleHeader } from "@/componentes/trainer-module-header";
import { KeyboardResults } from "@/componentes/keyboard-results";

export function ModuleShell({
  title,
  subtitle,
  action,
  hideHeader = false,
  flushTop = false,
  unified = false,
  compactHeader = false,
  className = "",
  headerClassName = "",
  children,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  hideHeader?: boolean;
  flushTop?: boolean;
  unified?: boolean;
  compactHeader?: boolean;
  className?: string;
  headerClassName?: string;
  children: ReactNode;
}) {
  return (
    <main className={`admin-page ${unified ? "trainer-unified" : ""} min-h-screen px-4 pb-8 text-[var(--foreground)] sm:px-6 md:px-8 md:pb-12 xl:px-10 ${compactHeader ? "pt-0" : flushTop ? "pt-5 md:pt-7" : "pt-6 md:pt-9"}${className ? ` ${className}` : ""}`}>
      <div className="mx-auto min-w-0 max-w-7xl">
        {!hideHeader && (compactHeader ? <TrainerModuleHeader title={title} description={subtitle} action={action} className={headerClassName} /> : (
          <header className="bm-surface bm-card-pad admin-page-header mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.24em] text-yellow-400">Gestión diaria</p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
              <p className="mt-1 max-w-2xl text-sm text-zinc-400">{subtitle}</p>
            </div>
            {action && <div className="admin-module-action flex shrink-0 items-center">{action}</div>}
          </header>
        ))}
        <KeyboardResults>{children}</KeyboardResults>
      </div>
    </main>
  );
}

export const inputClass =
  "w-full min-h-11 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-base text-[var(--foreground)] shadow-inner shadow-black/10 outline-none transition placeholder:text-[var(--foreground-muted)] focus:border-yellow-400/70 focus:ring-2 focus:ring-yellow-400/10 sm:text-sm";
