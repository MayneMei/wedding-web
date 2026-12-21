import type { Metadata } from "next";
import FundPage from "@/components/fund-page";
import { settings } from "@/lib/wedding-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Maggie & Mayne · Wedding Fund",
  description: "Maggie and Mayne’s wedding fund.",
};

export default async function Page() {
  return <FundPage copy={(await settings()).copy} />;
}
