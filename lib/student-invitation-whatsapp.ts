export function studentInvitationWhatsappText(url: string, displayName = "ArezHub") {
  const invitationBrand = displayName.trim() || "ArezHub";
  return `Hola 👋 Te invito a ${invitationBrand} para que podamos llevar tu entrenamiento y seguimiento desde la app.\n\nCompletá tu registro acá:\n${url}`;
}
