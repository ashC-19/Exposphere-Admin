import type { Metadata } from "next";
import { EnquiryDetail } from "@/components/admin/EnquiryDetail";

export const metadata: Metadata = { title: "Enquiry" };

export default async function EnquiryPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  return <EnquiryDetail reference={decodeURIComponent(reference).toUpperCase()} />;
}
