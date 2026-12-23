"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Inbox,
  LayoutTemplate,
  Newspaper,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type {
  PublicSchoolWebsiteData,
  SchoolLeadItem,
  SchoolSiteProfile,
  WebsiteLeadStatus,
} from "@/types/website";
import { useToast } from "@/components/ui/Toast";
import { WebsiteProfileTab } from "./WebsiteProfileTab";
import { WebsiteEditorialTab } from "./WebsiteEditorialTab";
import { WebsiteProgramsTab } from "./WebsiteProgramsTab";
import { WebsiteTeachersTab } from "./WebsiteTeachersTab";
import { WebsitePostsTab } from "./WebsitePostsTab";
import { WebsiteLeadsTab } from "./WebsiteLeadsTab";

interface AdminSiteBundle extends PublicSchoolWebsiteData {
  leads: SchoolLeadItem[];
  preview_path: string;
  public_path: string;
}

interface WebsiteManagerPanelProps {
  schoolId?: string;
}

type SiteCmsTab = "profile" | "editorial" | "programs" | "teachers" | "posts" | "leads";

export const WebsiteManagerPanel: React.FC<WebsiteManagerPanelProps> = ({ schoolId }) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<SiteCmsTab>("profile");
  const [data, setData] = useState<AdminSiteBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const buildHeaders = useCallback(
    (json = true) => {
      const headers: Record<string, string> = {};
      if (json) headers["Content-Type"] = "application/json";
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      if (token) headers["Authorization"] = `Bearer ${token}`;
      if (schoolId) headers["x-school-id"] = schoolId;
      return headers;
    },
    [schoolId]
  );

  const fetchSiteBundle = useCallback(async (): Promise<AdminSiteBundle | null> => {
    const res = await fetch("/api/admin/site", { headers: buildHeaders(false) });
    const json = await res.json();
    if (json.success && json.data) {
      return json.data as AdminSiteBundle;
    }
    showToast(json.message || "Không thể tải cấu hình Website!", "error");
    return null;
  }, [buildHeaders, showToast]);

  const loadSiteBundle = useCallback(async () => {
    try {
      setLoading(true);
      const bundle = await fetchSiteBundle();
      if (bundle) setData(bundle);
    } catch {
      showToast("Lỗi kết nối máy chủ khi tải dữ liệu Website!", "error");
    } finally {
      setLoading(false);
    }
  }, [fetchSiteBundle, showToast]);

  useEffect(() => {
    let cancelled = false;
    fetchSiteBundle()
      .then((bundle) => {
        if (!cancelled && bundle) setData(bundle);
      })
      .catch(() => {
        if (!cancelled) showToast("Lỗi kết nối máy chủ khi tải dữ liệu Website!", "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchSiteBundle, showToast]);

  const mutateSite = async (payload: Record<string, unknown>): Promise<boolean> => {
    try {
      setSaving(true);
      const res = await fetch("/api/admin/site", {
        method: "POST",
        headers: buildHeaders(true),
        body: JSON.stringify({ ...payload, school_id: schoolId }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message || "Đã lưu thay đổi!", "success");
        await loadSiteBundle();
        return true;
      }
      showToast(json.message || "Không thể lưu thay đổi!", "error");
      return false;
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
        Đang tải cấu hình Website trung tâm...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
        <p className="text-xs text-slate-500">Không tải được dữ liệu Website trung tâm.</p>
        <button
          type="button"
          onClick={() => void loadSiteBundle()}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
        >
          Thử lại
        </button>
      </div>
    );
  }

  const newLeadsCount = data.leads.filter((l) => l.status === "new").length;
  const domainDisplay = data.school.domain
    ? `https://${data.school.domain}`
    : typeof window !== "undefined"
      ? `${window.location.origin}${data.public_path}`
      : data.public_path;
  const aboutPreviewPath = `${data.public_path}/ve-chung-toi?preview=1`;

  const handleCopyPublicLink = async () => {
    try {
      await navigator.clipboard.writeText(domainDisplay);
      showToast("Đã copy đường dẫn Website trung tâm!", "success");
    } catch {
      showToast("Không thể copy tự động.", "info");
    }
  };

  const tabs: Array<{
    id: SiteCmsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "profile", label: "Giao diện & Banner", icon: LayoutTemplate },
    { id: "editorial", label: "Về chúng tôi & FAQ", icon: FileText },
    { id: "programs", label: "Chương trình học", icon: BookOpen, badge: data.programs.length },
    {
      id: "teachers",
      label: "Đội ngũ GV",
      icon: GraduationCap,
      badge: data.teachers.filter((t) => t.show_on_website).length,
    },
    { id: "posts", label: "Tin tức & Sự kiện", icon: Newspaper, badge: data.posts.length },
    { id: "leads", label: "Đăng ký học thử", icon: Inbox, badge: newLeadsCount },
  ];

  return (
    <div className="space-y-4">
      {/* Header Status & Preview Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
            <h2 className="text-sm font-black text-slate-900 dark:text-white truncate">
              Website Thương Mại — {data.school.name}
            </h2>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                data.school.website_enabled
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                  : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
              }`}
            >
              {data.school.website_enabled ? "Đang bật công khai" : "Đang tắt (chỉ xem trước)"}
            </span>
            {data.branches.length > 1 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                Dùng chung {data.branches.length} chi nhánh
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
            {domainDisplay}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={() => void mutateSite({ action: "seed_commercial_template" })}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            title="Tự tạo chương trình theo môn học của trường, bài viết mở đầu, Sứ mệnh/Tầm nhìn & FAQ mà không ghi đè nội dung đã có"
          >
            <Sparkles className="w-3.5 h-3.5" /> Khởi tạo mẫu chuẩn
          </button>
          <button
            type="button"
            onClick={() => void handleCopyPublicLink()}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> Copy link
          </button>
          <a
            href={aboutPreviewPath}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Xem Về chúng tôi
          </a>
          <a
            href={data.preview_path}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center gap-1.5 shadow-xs"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Xem Trang chủ
          </a>
          <button
            type="button"
            onClick={() => void loadSiteBundle()}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title="Làm mới"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                    tab.id === "leads"
                      ? "bg-rose-500 text-white"
                      : "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active tab content */}
      {activeTab === "profile" && (
        <WebsiteProfileTab
          key={`prof-${data.profile.updated_at || data.school.id}`}
          schoolId={data.school.id}
          websiteEnabled={data.school.website_enabled}
          initialProfile={data.profile}
          saving={saving}
          onSave={async (payload: Partial<SchoolSiteProfile> & { website_enabled: boolean }) => {
            await mutateSite({ action: "save_profile", ...payload });
          }}
        />
      )}

      {activeTab === "editorial" && (
        <WebsiteEditorialTab
          key={`edit-${data.profile.updated_at || data.school.id}`}
          schoolId={data.school.id}
          initialProfile={data.profile}
          saving={saving}
          onSave={async (payload: Partial<SchoolSiteProfile>) => {
            await mutateSite({ action: "save_profile", ...payload });
          }}
        />
      )}

      {activeTab === "programs" && (
        <WebsiteProgramsTab
          schoolId={data.school.id}
          programs={data.programs}
          saving={saving}
          onSaveProgram={(payload) => mutateSite({ action: "save_program", ...payload })}
          onDeleteProgram={async (id) => {
            await mutateSite({ action: "delete_program", id });
          }}
        />
      )}

      {activeTab === "teachers" && (
        <WebsiteTeachersTab
          schoolId={data.school.id}
          teachers={data.teachers}
          saving={saving}
          onSaveTeacher={async (payload) => {
            await mutateSite({ action: "save_teacher_public", ...payload });
          }}
        />
      )}

      {activeTab === "posts" && (
        <WebsitePostsTab
          schoolId={data.school.id}
          siteSlug={data.school.site_slug}
          domain={data.school.domain}
          posts={data.posts}
          saving={saving}
          onSavePost={(payload) => mutateSite({ action: "save_post", ...payload })}
          onDeletePost={async (id) => {
            await mutateSite({ action: "delete_post", id });
          }}
        />
      )}

      {activeTab === "leads" && (
        <WebsiteLeadsTab
          leads={data.leads}
          saving={saving}
          onUpdateLead={async (id: string, status: WebsiteLeadStatus, adminNote: string) => {
            await mutateSite({ action: "update_lead", id, status, admin_note: adminNote });
          }}
          onDeleteLead={async (id: string) => {
            await mutateSite({ action: "delete_lead", id });
          }}
        />
      )}
    </div>
  );
};
