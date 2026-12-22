import { PlatformWordmark } from "./platform-wordmark";
import type { FormEventHandler, ReactNode } from "react";
import styles from "./login-card.module.css";

export function LoginCard({ title, onSubmit, busy, action, busyLabel = "Ingresando…", error, children, footer }: {
  title: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  busy: boolean;
  action: string;
  busyLabel?: string;
  error?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return <LoginPanel title={title} footer={footer}>
    <form noValidate onSubmit={onSubmit} className={styles.form}>
      {children}
      {error && <p role="alert" className={styles.alert}>{error}</p>}
      <button type="submit" disabled={busy} aria-busy={busy} className={styles.submit}>
        {busy ? busyLabel : action}
      </button>
    </form>
  </LoginPanel>;
}

export function LoginPanel({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return <main className={styles.screen}>
    <section className={styles.card} aria-labelledby="access-title">
      <header className={styles.header}>
        <div className={styles.brand}>
          <PlatformWordmark />
        </div>
        <h1 id="access-title">{title}</h1>
      </header>
      {children}
      {footer && <div className={styles.footer}>{footer}</div>}
    </section>
  </main>;
}
