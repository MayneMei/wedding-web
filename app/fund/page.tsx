import { redirect } from "next/navigation";

// The wedding fund lives in its card on the home page (and in the Los Angeles stop of the journey).
export default function Page() {
  redirect("/#fund");
}
