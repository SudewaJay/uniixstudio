import { notFound } from "next/navigation";
import { finlandHasPlaceholders } from "@/lib/finland";
import FinlandPageView, { finlandMetadata } from "@/components/finland/FinlandPageView";

/** /finland/fi/ — Finnish version of the Finland page. 404s while placeholders remain. */
export const metadata = finlandMetadata("fi");

export default function FinlandPageFi() {
  if (finlandHasPlaceholders) notFound();
  return <FinlandPageView lang="fi" />;
}
