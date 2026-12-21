import type { Metadata } from "next";
import FundPage from "@/components/fund-page";

export const metadata: Metadata = {
  title: "Maggie & Mayne · Wedding Fund",
  description: "Maggie and Mayne’s wedding fund.",
};

export default function Page() {
  return <FundPage />;
}
