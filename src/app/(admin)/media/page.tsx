import type { Metadata } from "next";
import { MediaLibraryView } from "@/components/admin/MediaLibraryView";

export const metadata: Metadata = { title: "Media" };

export default function MediaPage() {
  return <MediaLibraryView />;
}
