"use client";

import Link from "next/link";
import { useEffect } from "react";
import { accessLoginPath, rememberAccessProfile, rememberedAccessProfile } from "@/lib/access-profile";
import { LoginPanel } from "@/componentes/login-card";
import styles from "@/componentes/login-card.module.css";

export function AccessWelcome({ alwaysChoose = false }: { alwaysChoose?: boolean }) {
  useEffect(() => {
    if (alwaysChoose) return;
    const profile = rememberedAccessProfile();
    if (profile) window.location.replace(accessLoginPath(profile));
  }, [alwaysChoose]);

  return <LoginPanel title="Bienvenido a ArezGES">
    <nav aria-label="Elegí tu perfil" className={styles.profiles}>
      <Link href={accessLoginPath("admin")} onClick={() => rememberAccessProfile("admin")}>
        <strong>Soy entrenador</strong><span>Gestioná tus clientes y entrenamientos.</span>
      </Link>
      <Link href={accessLoginPath("student")} onClick={() => rememberAccessProfile("student")}>
        <strong>Soy cliente</strong><span>Accedé a tus entrenamientos y progreso.</span>
      </Link>
    </nav>
  </LoginPanel>;
}
