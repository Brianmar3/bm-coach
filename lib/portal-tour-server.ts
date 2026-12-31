import "server-only";
import { cookies } from "next/headers";
import { PORTAL_TOUR_COOKIE } from "@/lib/portal-tour";
export async function portalTourReadOnly() { return (await cookies()).get(PORTAL_TOUR_COOKIE)?.value === "1"; }
