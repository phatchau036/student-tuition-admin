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
  return generateDomainSectionMetadata("programs", searchParams);
}

export default function ProgramsDomainPage({
  searchParams,
}: {
  searchParams: DomainPageSearchParams;
}) {
  return <DomainWebsiteSectionPage section="programs" searchParams={searchParams} />;
}
