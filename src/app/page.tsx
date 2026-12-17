import { redirect } from "next/navigation";

/** The admin home is the enquiry list. */
export default function Home() {
  redirect("/enquiries");
}
