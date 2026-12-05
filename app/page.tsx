import HomePage from "@/components/home-page";
import { settings } from "@/lib/wedding-server";
import { guestSettings } from "@/lib/wedding-shared";

export const dynamic = "force-dynamic";

export default async function Page() {
  return <HomePage config={guestSettings(await settings())} />;
}
