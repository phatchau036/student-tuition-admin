"use client";

import React, { useState } from "react";
import type { PublicSchoolWebsiteData, WebsiteSiteSection } from "@/types/website";
import type { SiteRouteContext } from "@/lib/websiteDefaults";
import { getWebsiteTheme } from "./websiteTheme";
import { WebsiteHeader } from "./WebsiteHeader";
import { WebsiteFooterAndDock } from "./WebsiteFooterAndDock";
import { SchoolWebsiteHome } from "./SchoolWebsiteHome";
import { SchoolWebsiteSections } from "./SchoolWebsiteSections";
import { TrialRegistrationSection } from "./TrialRegistrationSection";
import { AboutUsPageView } from "./AboutUsPageView";
import { ProgramsPageView, TeachersPageView } from "./SubpageContentViews";
import { ContactPageView, NewsListPageView } from "./ContactAndNewsViews";

interface SchoolWebsiteViewProps {
  data: PublicSchoolWebsiteData;
  section?: WebsiteSiteSection;
  isPreview?: boolean;
  isSlugRoute?: boolean;
  initialProgram?: string;
}

export const SchoolWebsiteView: React.FC<SchoolWebsiteViewProps> = ({
  data,
  section = "home",
  isPreview = false,
  isSlugRoute = false,
  initialProgram = "",
}) => {
  const theme = getWebsiteTheme(data.profile.theme_color);
  const [selectedProgram, setSelectedProgram] = useState(initialProgram);

  const routeCtx: SiteRouteContext = {
    isSlugRoute,
    siteSlug: data.school.site_slug,
    isPreview,
  };

  const handleSelectProgramForTrial = (title: string) => {
    setSelectedProgram(title);
    const el = document.getElementById("dang-ky-hoc-thu");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      id="top"
      className="website-commercial min-h-screen flex flex-col bg-white text-slate-900 font-sans overflow-x-clip"
    >
      <WebsiteHeader data={data} theme={theme} activeSection={section} routeCtx={routeCtx} />

      <main className="flex-1">
        {section === "home" && (
          <>
            <SchoolWebsiteHome
              data={data}
              theme={theme}
              routeCtx={routeCtx}
              onSelectProgramForTrial={handleSelectProgramForTrial}
            />
            <SchoolWebsiteSections data={data} theme={theme} routeCtx={routeCtx} />
            <TrialRegistrationSection
              data={data}
              theme={theme}
              preselectedProgram={selectedProgram}
              showFaq
            />
          </>
        )}

        {section === "about" && <AboutUsPageView data={data} theme={theme} routeCtx={routeCtx} />}

        {section === "programs" && (
          <ProgramsPageView data={data} theme={theme} routeCtx={routeCtx} />
        )}

        {section === "teachers" && (
          <TeachersPageView data={data} theme={theme} routeCtx={routeCtx} />
        )}

        {section === "news" && <NewsListPageView data={data} theme={theme} routeCtx={routeCtx} />}

        {section === "contact" && (
          <ContactPageView
            data={data}
            theme={theme}
            routeCtx={routeCtx}
            initialProgram={initialProgram}
          />
        )}
      </main>

      <WebsiteFooterAndDock
        data={data}
        theme={theme}
        routeCtx={routeCtx}
        hideConsultBanner={section === "home" || section === "contact"}
      />
    </div>
  );
};
