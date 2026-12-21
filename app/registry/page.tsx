import { redirect } from "next/navigation";

// The registry became the wedding fund, on the home page; links in invitations already sent still land there.
export default function Page() {
  redirect("/#fund");
}
