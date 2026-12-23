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
  return generateDomainSectionMetadata("teachers", searchParams);
}

export default function TeachersDomainPage({
  searchParams,
}: {
  searchParams: DomainPageSearchParams;
}) {
  return <DomainWebsiteSectionPage section="teachers" searchParams={searchParams} />;
}
