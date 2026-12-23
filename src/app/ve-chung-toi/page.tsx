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
  return generateDomainSectionMetadata("about", searchParams);
}

export default function AboutUsDomainPage({
  searchParams,
}: {
  searchParams: DomainPageSearchParams;
}) {
  return <DomainWebsiteSectionPage section="about" searchParams={searchParams} />;
}
