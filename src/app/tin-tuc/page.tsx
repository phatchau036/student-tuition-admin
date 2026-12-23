import type { Metadata } from "next";
import {
  DomainWebsiteSectionPage,
  generateDomainSectionMetadata,
  type DomainPageSearchParams,
} from "@/app/_website/DomainWebsiteSectionPage";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: DomainPageSearchParams;
}): Promise<Metadata> {
  return generateDomainSectionMetadata("news", searchParams);
}

export default function NewsDomainPage({ searchParams }: { searchParams: DomainPageSearchParams }) {
  return <DomainWebsiteSectionPage section="news" searchParams={searchParams} />;
}
