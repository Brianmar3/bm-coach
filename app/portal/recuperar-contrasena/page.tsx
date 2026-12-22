import Link from "next/link";
import { LoginPanel } from "@/componentes/login-card";
import styles from "@/componentes/login-card.module.css";

export default function PortalPasswordHelpPage() {
  return <LoginPanel title="Recuperar contraseña" footer={<Link href="/portal/login?mode=student">Volver al acceso alumno</Link>}>
    <p className={styles.help}>La recuperación por correo todavía no está disponible. Contactá a tu entrenador para restablecer el acceso.</p>
  </LoginPanel>;
}
