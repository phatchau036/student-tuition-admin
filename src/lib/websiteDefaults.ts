/**
 * websiteDefaults.ts — Nội dung mặc định chuẩn thương mại & helper định tuyến thuần client cho Website Trung Tâm.
 * Không phụ thuộc Node built-ins hay DB (dùng chung cho Client Components, Server Components & Unit Tests).
 */
import type {
  WebsiteCoreValue,
  WebsiteDifferentiatorItem,
  WebsiteFaqItem,
  WebsitePillarItem,
  WebsiteSiteSection,
} from "@/types/website";

export const SECTION_SLUG_MAP: Record<WebsiteSiteSection, string> = {
  home: "",
  about: "ve-chung-toi",
  programs: "chuong-trinh",
  teachers: "doi-ngu-giao-vien",
  news: "tin-tuc",
  contact: "lien-he",
};

export function normalizeWebsiteSectionSlug(raw?: string | null): WebsiteSiteSection | null {
  const clean = String(raw || "")
    .trim()
    .toLowerCase();
  if (clean === "" || clean === "trang-chu") return "home";
  if (clean === "ve-chung-toi" || clean === "gioi-thieu") return "about";
  if (clean === "chuong-trinh" || clean === "khoa-hoc" || clean === "bo-mon-dao-tao") {
    return "programs";
  }
  if (clean === "doi-ngu-giao-vien" || clean === "giang-vien") return "teachers";
  if (clean === "tin-tuc" || clean === "su-kien" || clean === "blog") return "news";
  if (clean === "lien-he" || clean === "dang-ky") return "contact";
  return null;
}

export interface SiteRouteContext {
  isSlugRoute?: boolean;
  siteSlug: string;
  isPreview?: boolean;
}

/** Sinh đường dẫn đồng nhất cho cả Custom Domain (`/ve-chung-toi`) lẫn chế độ xem trước (`/truong/[slug]/ve-chung-toi?preview=1`). */
export function buildSiteHref(
  section: WebsiteSiteSection,
  ctx: SiteRouteContext,
  hash?: string,
  extraParams?: Record<string, string | undefined>
): string {
  const seg = SECTION_SLUG_MAP[section];
  const base = ctx.isSlugRoute
    ? `/truong/${encodeURIComponent(ctx.siteSlug)}${seg ? `/${seg}` : ""}`
    : seg
      ? `/${seg}`
      : "/";
  const params = new URLSearchParams();
  if (ctx.isPreview) params.set("preview", "1");
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v && v.trim()) params.set(k, v.trim());
    }
  }
  const qs = params.toString();
  const anchor = hash ? `#${hash.replace(/^#/, "")}` : "";
  return `${base}${qs ? `?${qs}` : ""}${anchor}`;
}

/** Chuẩn hóa link nút CTA trên Hero Slide để luôn giữ đúng ngữ cảnh Custom Domain hoặc Preview `/truong/[slug]?preview=1`. */
export function resolveSlideHref(
  rawHref: string | undefined,
  ctx: SiteRouteContext,
  showTrialForm: boolean
): { href: string; external: boolean } {
  const clean = String(rawHref || "").trim();
  if (!clean || clean === "#dang-ky-hoc-thu") {
    return {
      href: showTrialForm ? "#dang-ky-hoc-thu" : buildSiteHref("contact", ctx),
      external: false,
    };
  }
  if (/^https?:\/\//i.test(clean)) {
    return { href: clean, external: true };
  }
  if (clean.startsWith("#")) {
    return { href: clean, external: false };
  }
  if (clean.startsWith("/") && !clean.startsWith("//") && !clean.startsWith("/\\")) {
    const [rawPath, rawHash] = clean.split("#");
    const slug = rawPath.replace(/^\/+|\/+$/g, "");
    const mapped = normalizeWebsiteSectionSlug(slug);
    if (mapped) {
      return { href: buildSiteHref(mapped, ctx, rawHash), external: false };
    }
    return { href: clean, external: false };
  }
  return {
    href: showTrialForm ? "#dang-ky-hoc-thu" : buildSiteHref("contact", ctx),
    external: false,
  };
}

/** Danh sách bộ môn dự phòng đồng bộ giữa Overview Hub, Sidebar & Cards khi trung tâm chưa nhập CMS Chương trình. */
export function buildFallbackSubjects(
  subjects: string[]
): Array<{ anchorId: string; name: string }> {
  const names =
    subjects.length > 0
      ? subjects
      : ["Chương trình Căn bản", "Chương trình Nâng cao", "Lớp Kèm 1-1"];
  return names.map((name, idx) => ({
    anchorId: `prog-subj-${idx}`,
    name,
  }));
}

export function buildPostHref(postSlug: string, ctx: SiteRouteContext): string {
  const params = new URLSearchParams();
  if (ctx.isSlugRoute) params.set("school", ctx.siteSlug);
  if (ctx.isPreview) params.set("preview", "1");
  const qs = params.toString();
  return `/tin-tuc/${encodeURIComponent(postSlug)}${qs ? `?${qs}` : ""}`;
}

export function buildDefaultMission(schoolName: string): string {
  return `Tại ${schoolName}, chúng tôi tin rằng giáo dục bài bản là nền tảng ươm mầm nhân cách, tư duy sáng tạo và sự tự tin cho mỗi học viên. Sứ mệnh của chúng tôi là đồng hành tận tâm trên từng buổi học, giúp học viên làm chủ kiến thức vững chắc và nuôi dưỡng niềm yêu thích học tập bền lâu.`;
}

export function buildDefaultVision(schoolName: string): string {
  return `${schoolName} hướng tới trở thành môi trường đào tạo uy tín hàng đầu tại địa phương với chuẩn mực giảng dạy chuyên nghiệp, lộ trình cá nhân hóa minh bạch và trải nghiệm phụng sự phụ huynh — học viên tận tâm mỗi ngày.`;
}

export function buildDefaultAboutContent(schoolName: string): string {
  return `${schoolName} được xây dựng với triết lý "Lấy học viên làm trung tâm" trong mọi hoạt động giảng dạy. Mỗi lớp học được thiết kế sĩ số tinh gọn, kết hợp hài hòa giữa nền tảng học thuật chuẩn mực và thực hành sinh động giúp học viên tiến bộ rõ rệt sau từng khóa học.\n\nPhụ huynh luôn được kết nối minh bạch qua Cổng tra cứu trực tuyến để theo dõi lịch học, đánh giá sau từng buổi, lịch biểu diễn — thi chứng chỉ và học phí định kỳ một cách thuận tiện nhất.`;
}

export function buildDefaultCoreValues(): WebsiteCoreValue[] {
  return [
    {
      title: "TÔN TRỌNG",
      color: "crimson",
      description:
        "Lắng nghe cá tính, tôn trọng nhịp tiến bộ riêng của từng học viên và xây dựng môi trường học tập ấm áp, cởi mở.",
    },
    {
      title: "TRUNG THỰC",
      color: "amber",
      description:
        "Đánh giá năng lực thực chất sau từng buổi học, minh bạch lộ trình đào tạo, sĩ số lớp và học phí với phụ huynh.",
    },
    {
      title: "TRÁCH NHIỆM",
      color: "sky",
      description:
        "Đồng hành sát sao từ buổi học thử đầu tiên đến các kỳ biểu diễn, đánh giá định kỳ và hỗ trợ học bù chu đáo.",
    },
    {
      title: "SÁNG TẠO",
      color: "charcoal",
      description:
        "Không ngừng đổi mới giáo trình và phương pháp truyền đạt để mỗi giờ lên lớp là một trải nghiệm truyền cảm hứng.",
    },
  ];
}

export function buildDefaultPillars(): WebsitePillarItem[] {
  return [
    {
      title: "Chương trình chuẩn mực",
      description:
        'Lấy "học viên là trung tâm" trong mọi hoạt động giảng dạy với giáo trình phân cấp rõ ràng theo độ tuổi và năng lực.',
      target_section: "programs",
    },
    {
      title: "Biểu diễn & Thực hành",
      description:
        "Tổ chức báo cáo định kỳ, sân khấu biểu diễn và đánh giá năng lực giúp học viên rèn bản lĩnh tự tin tỏa sáng.",
      target_section: "news",
    },
    {
      title: "Lịch học linh hoạt",
      description:
        "Sắp xếp ca học đa dạng trong tuần và cuối tuần, hỗ trợ báo nghỉ — đăng ký học bù trực tuyến cực kỳ thuận tiện.",
      target_section: "contact",
    },
  ];
}

export function buildDefaultDifferentiators(schoolName: string): WebsiteDifferentiatorItem[] {
  return [
    {
      icon: "book",
      title: "Lộ trình đào tạo bài bản",
      description:
        "Giáo trình được thiết kế khoa học từ căn bản đến nâng cao, cá nhân hóa theo mục tiêu của từng học viên.",
    },
    {
      icon: "users",
      title: "Đội ngũ giảng viên tâm huyết",
      description:
        "Giảng viên giàu chuyên môn sư phạm, am hiểu tâm lý lứa tuổi và đồng hành sát sao từng bước tiến bộ.",
    },
    {
      icon: "building",
      title: "Cơ sở vật chất hiện đại",
      description:
        "Phòng học khang trang, cách âm thoáng mát, trang thiết bị đầy đủ cho cả lớp cá nhân và nhóm nhỏ.",
    },
    {
      icon: "gift",
      title: "Ưu đãi & Học bổng định kỳ",
      description:
        "Nhiều chính sách ưu đãi cho học viên đăng ký sớm, anh chị em ruột cùng học và học viên gắn bó dài hạn.",
    },
    {
      icon: "smartphone",
      title: "Cổng Phụ Huynh trực tuyến",
      description: `Phụ huynh ${schoolName} dễ dàng tra cứu lịch học, nhận xét giáo viên, báo nghỉ — xếp lịch bù ngay trên điện thoại.`,
    },
    {
      icon: "award",
      title: "Chứng chỉ & Sân khấu định kỳ",
      description:
        "Rèn luyện kỹ năng thực chiến qua các kỳ thi xếp bậc, cuộc thi năng khiếu và đêm nhạc giao lưu định kỳ.",
    },
  ];
}

export function buildDefaultFaqs(schoolName: string): WebsiteFaqItem[] {
  return [
    {
      question: `Học viên mới có được đăng ký học thử miễn phí tại ${schoolName} không?`,
      answer:
        "Có! Phụ huynh và học viên được xếp 01 buổi học thử & kiểm tra năng lực đầu vào miễn phí cùng giảng viên để trải nghiệm phương pháp dạy và nhận tư vấn lộ trình phù hợp nhất.",
    },
    {
      question: "Sĩ số mỗi lớp là bao nhiêu và có lớp 1 kèm 1 hay nhóm nhỏ không?",
      answer:
        "Trung tâm duy trì sĩ số lớp tinh gọn để giảng viên kèm sát từng bạn, đồng thời có cả hình thức lớp cá nhân và nhóm nhỏ linh hoạt theo nhu cầu gia đình.",
    },
    {
      question: "Nếu bé bận việc gia đình hoặc bị ốm thì có được bảo lưu hay học bù không?",
      answer:
        "Phụ huynh chỉ cần báo nghỉ trực tiếp trên Cổng Phụ Huynh trước giờ học để hệ thống giữ quyền lợi buổi học và chủ động chọn ca học bù còn trống phù hợp.",
    },
    {
      question: "Học phí và hình thức thanh toán được áp dụng như thế nào?",
      answer:
        "Học phí được niêm yết minh bạch theo từng chương trình và chu kỳ (theo tháng hoặc theo khóa dài hạn kèm ưu đãi). Phụ huynh có thể đóng trực tiếp tại cơ sở hoặc chuyển khoản mã QR tự động gạch nợ tức thì.",
    },
  ];
}

export function buildDefaultStats(branchCount: number, teacherCount: number) {
  return [
    { value: "100%", label: "Lộ trình cá nhân hóa" },
    { value: teacherCount > 0 ? `${teacherCount}+` : "10+", label: "Giảng viên chuyên môn" },
    { value: branchCount > 1 ? `${branchCount} Cơ sở` : "Chính quy", label: "Không gian đào tạo" },
    { value: "4.9/5", label: "Mức độ hài lòng PH" },
  ];
}

export function buildDisciplinesTicker(
  customBar: string,
  programTitles: string[],
  subjects: string[]
): string {
  if (customBar.trim()) return customBar.trim();
  const source =
    programTitles.length > 0
      ? programTitles.slice(0, 7)
      : subjects.length > 0
        ? subjects.slice(0, 7)
        : [
            "ĐÀO TẠO CĂN BẢN",
            "NÂNG CAO",
            "LUYỆN THI CHỨNG CHỈ",
            "BIỂU DIỄN ĐỊNH KỲ",
            "HỌC THỬ 1-1",
          ];
  return source.map((s) => s.trim().toUpperCase()).join("  ·  ");
}

function isSafeGoogleMapsHttpsUrl(raw?: string | null): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== "https:") return "";
    if (parsed.username || parsed.password) return "";
    const host = parsed.hostname.toLowerCase();
    const isGoogleMaps =
      host === "maps.google.com" ||
      ((host === "google.com" || host === "www.google.com") &&
        parsed.pathname.toLowerCase().startsWith("/maps"));
    return isGoogleMaps ? parsed.toString() : "";
  } catch {
    return "";
  }
}

export interface BranchMapSource {
  address?: string;
  map_embed_url?: string;
  is_root?: boolean;
}

/** Trả về URL nhúng iframe Google Maps an toàn cho chi nhánh (ưu tiên URL riêng → URL dự phòng tổ chức ở cơ sở gốc → tự định vị theo địa chỉ). */
export function buildBranchMapEmbedUrl(
  branch: BranchMapSource,
  orgFallbackMapUrl?: string
): string {
  const custom = isSafeGoogleMapsHttpsUrl(branch.map_embed_url);
  if (custom) return custom;
  if (branch.is_root && orgFallbackMapUrl) {
    const fallback = isSafeGoogleMapsHttpsUrl(orgFallbackMapUrl);
    if (fallback) return fallback;
  }
  const addr = String(branch.address || "").trim();
  if (!addr) return "";
  return `https://maps.google.com/maps?q=${encodeURIComponent(addr)}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
}

/** Trả về link mở trực tiếp Google Maps để chỉ đường tới chi nhánh. */
export function buildBranchDirectionsUrl(branch: BranchMapSource): string {
  const addr = String(branch.address || "").trim();
  if (addr) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
  }
  const custom = isSafeGoogleMapsHttpsUrl(branch.map_embed_url);
  if (custom) {
    try {
      const parsed = new URL(custom);
      const q = parsed.searchParams.get("q") || parsed.searchParams.get("query");
      if (q && q.trim()) {
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q.trim())}`;
      }
      if (!parsed.pathname.toLowerCase().includes("/embed")) {
        return custom;
      }
    } catch {
      return "";
    }
  }
  return "";
}

/**
 * Gỡ ký hiệu Markdown cơ bản (`##`, `###`, `**`, `*`, `- `) để hiển thị gọn trên card tóm tắt,
 * footer và thẻ `<meta description>` (thuần JS, dùng chung cho cả Server & Client Component).
 */
export function stripMarkdownForPreview(raw?: string | null): string {
  if (!raw) return "";
  return String(raw)
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) =>
      line
        .trim()
        .replace(/^#{1,6}\s+/, "")
        .replace(/^[-*•]\s+/, "")
        .replace(/^\d+[.)]\s+/, "")
    )
    .filter(Boolean)
    .join(" ")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,!?;:]|$)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}
