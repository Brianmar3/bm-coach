"use client";

import { TrainerFloatingActions } from "@/componentes/trainer-floating-actions";
import { quickAddCommands } from "@/lib/trainer-commands";
import { BmUserPlusIcon, BmPaymentIcon, BmAttendanceIcon, BmCalendarIcon, BmProgressIcon } from "@/componentes/icons";

const icons = { "new-student": BmUserPlusIcon, payment: BmPaymentIcon, attendance: BmAttendanceIcon, "new-class": BmCalendarIcon, evaluation: BmProgressIcon };

export function DashboardFloatingActions({ enabled = true }: { enabled?: boolean }) {
  return <TrainerFloatingActions enabled={enabled} mode="menu" title="Agregar rápido" actions={quickAddCommands.map(command => { const Icon = icons[command.id as keyof typeof icons] ?? BmCalendarIcon; return { ...command, symbol: <Icon size={20} /> }; })} />;
}
