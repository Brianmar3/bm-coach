import Image from "next/image";
import type { FormEventHandler, ReactNode } from "react";
import { AREZHUB } from "@/lib/platform-brand";
import styles from "./login-card.module.css";

export function LoginCard({ title, onSubmit, busy, action, error, children, footer }: {
  title: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  busy: boolean;
  action: string;
  error?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return <main className={styles.screen}>
    <section className={styles.card} aria-labelledby="access-title">
      <header className={styles.header}>
        <div className={styles.brand}>
          <Image
            src={AREZHUB.horizontal}
            alt={AREZHUB.name + " — " + AREZHUB.subtitle}
            width={910}
            height={225}
            priority
            unoptimized
            sizes="(max-width: 380px) 75vw, 244px"
          />
        </div>
        <h1 id="access-title">{title}</h1>
      </header>
      <form noValidate onSubmit={onSubmit} className={styles.form}>
        {children}
        {error && <p role="alert" className={styles.alert}>{error}</p>}
        <button type="submit" disabled={busy} aria-busy={busy} className={styles.submit}>
          {busy ? "Ingresando…" : action}
        </button>
      </form>
      {footer && <div className={styles.footer}>{footer}</div>}
    </section>
  </main>;
}
