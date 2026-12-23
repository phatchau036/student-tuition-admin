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
  return generateDomainSectionMetadata("contact", searchParams);
}

export default function ContactDomainPage({
  searchParams,
}: {
  searchParams: DomainPageSearchParams;
}) {
  return <DomainWebsiteSectionPage section="contact" searchParams={searchParams} />;
}
