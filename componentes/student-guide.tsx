import type { ComponentType, ReactNode } from "react";
import { BmBackIcon, type BmIconProps } from "@/componentes/icons";

export function StudentGuideProgress({ step, total, onBack, disabled = false, hideBack = false }: { step: number; total: number; onBack: () => void; disabled?: boolean; hideBack?: boolean }) {
  return <><header>{hideBack ? <i aria-hidden="true" /> : <button type="button" className="onboarding-back" onClick={onBack} disabled={disabled} aria-label="Volver"><BmBackIcon size={24} /></button>}<span>{step} de {total}</span><i aria-hidden="true" /></header><div className="onboarding-progress" style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }} role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step} aria-label={`Paso ${step} de ${total}`}>{Array.from({ length: total }, (_, index) => <i key={index} className={index < step ? "active" : ""} />)}</div></>;
}

export function StudentGuideField({ id, Icon, label, error, children }: { id: string; Icon?: ComponentType<BmIconProps>; label: string; error?: string; children: ReactNode }) {
  return <label htmlFor={id} className={error ? "onboarding-field-error" : undefined}><span>{Icon && <Icon size={18} />}{label}</span><div>{children}</div>{error && <small id={`${id}-error`} role="alert">{error}</small>}</label>;
}
