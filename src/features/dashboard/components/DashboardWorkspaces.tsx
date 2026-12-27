"use client";

import React from "react";
import {
  CalendarCheck,
  ClipboardCheck,
  Globe,
  History,
  Layers,
  MessageSquare,
  Sliders,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  ClassRoom,
  DiscountOption,
  LevelSurcharge,
  MonthFormat,
  ReconciliationMode,
  SchedulePreset,
  SchoolAdmin,
  Student,
  Subject,
  Teacher,
  TimeSlot,
  TuitionPackage,
  ZaloReminderMode,
} from "@/lib/types";
import { AdminSection } from "@/features/dashboard/components/DashboardSidebar";
import { DashboardSchoolBranch } from "@/features/dashboard/components/DashboardHeader";
import {
  AdminWorkspaceTabs,
  FinanceTab,
  ManageTab,
  OperationsTab,
} from "@/features/dashboard/components/AdminWorkspaceTabs";
import { DailyAttendanceModal } from "@/features/schedule/components/DailyAttendanceModal";
import { MakeUpClassesModal } from "@/features/schedule/components/MakeUpClassesModal";
import { StatusLogModal } from "@/features/students/components/StatusLogModal";
import { MonthlySummaryModal } from "@/features/tuition/components/MonthlySummaryModal";
import { TuitionReminderQueueModal } from "@/features/tuition/components/TuitionReminderQueueModal";
import { ClassManagementModal } from "@/features/classes/components/ClassManagementModal";
import { StaffManagementModal } from "@/features/staff/components/StaffManagementModal";
import { SettingsModal } from "@/features/settings/components/SettingsModal";
import { WebsiteManagerPanel } from "@/features/website/components/admin/WebsiteManagerPanel";

export interface DashboardSchoolSettingsBundle {
  baseTuition: number;
  durationMode: "by_hours" | "by_sessions";
  monthFormat: MonthFormat;
  defaultHours: number;
  defaultSessions: number;
  defaultStudyTime: string;
  defaultMinutesPerSession: number;
  maxStudents: number;
  crowdedThreshold: number;
  capacityMode: "by_slot" | "by_teacher";
  reconciliationMode: ReconciliationMode;
  zaloReminderMode: ZaloReminderMode;
  zaloBotToken: string;
  zaloOaSecretKey: string;
  zaloAccessToken: string;
  zaloTemplateId: string;
  zaloBotName: string;
  zaloAdminChatId: string;
  zaloNotifyPayment: number;
  zaloNotifyStudentAbsence: number;
  zaloNotifyTeacherLeave: number;
  zaloNotifyParentFeedback: number;
  sepayApiKey: string;
  sepayAccountNumber: string;
  sepayBankName: string;
  sepayPrefix: string;
  timeSlots: TimeSlot[];
  levels: LevelSurcharge[];
  discountPresets: DiscountOption[];
  tuitionPackages: TuitionPackage[];
  subjects: Subject[];
  schedulePresets: SchedulePreset[];
}

interface DashboardWorkspacesProps {
  activeSection: AdminSection;
  operationsTab: OperationsTab;
  financeTab: FinanceTab;
  manageTab: ManageTab;
  onOperationsTabChange: (tab: OperationsTab) => void;
  onFinanceTabChange: (tab: FinanceTab) => void;
  onManageTabChange: (tab: ManageTab) => void;
  permissions: {
    canAttendance: boolean;
    canMakeups: boolean;
    canStatusLogs: boolean;
    canSummary: boolean;
    canReminders: boolean;
    canClasses: boolean;
    canStaff: boolean;
    canSettings: boolean;
  };
  totalPendingMakeups: number;
  sidebarUnpaidCount: number;
  selectedMonth: string;
  currentSchool: DashboardSchoolBranch | null;
  availableSchools?: DashboardSchoolBranch[];
  onOpenEditBranch?: (branch: DashboardSchoolBranch) => void;
  onOpenCreateBranch?: () => void;
  adminUser: SchoolAdmin | null;
  hasPerm: (permKey: string) => boolean;
  students: Student[];
  classes: ClassRoom[];
  teachers: Teacher[];
  schoolSettings: DashboardSchoolSettingsBundle;
  settingsLoadedSchoolId?: string | null;
  settingsSyncVersion?: number;
  workspaceRefreshVersion?: number;
  onExitWorkspace: () => void;
  onRefresh: () => void;
  onRefreshStudentsSilent: () => void;
  onOpenQuickAudit: (student: Student) => void;
  onOpenStudentDetail?: (student: Student) => void;
}

export const DashboardWorkspaces: React.FC<DashboardWorkspacesProps> = ({
  activeSection,
  operationsTab,
  financeTab,
  manageTab,
  onOperationsTabChange,
  onFinanceTabChange,
  onManageTabChange,
  permissions,
  totalPendingMakeups,
  sidebarUnpaidCount,
  selectedMonth,
  currentSchool,
  availableSchools = [],
  onOpenEditBranch,
  onOpenCreateBranch,
  adminUser,
  hasPerm,
  students,
  classes,
  teachers,
  schoolSettings,
  settingsLoadedSchoolId = null,
  settingsSyncVersion = 0,
  workspaceRefreshVersion = 0,
  onExitWorkspace,
  onRefresh,
  onRefreshStudentsSilent,
  onOpenQuickAudit,
  onOpenStudentDetail,
}) => {
  if (activeSection === "operations") {
    return (
      <div className="space-y-4 ui-fade-in">
        <AdminWorkspaceTabs
          activeTab={operationsTab}
          onSelectTab={(id) => onOperationsTabChange(id as OperationsTab)}
          tabs={[
            {
              id: "attendance",
              label: "Điểm danh ngày",
              icon: ClipboardCheck,
              visible: permissions.canAttendance,
            },
            {
              id: "makeups",
              label: "Xếp lịch học bù",
              icon: CalendarCheck,
              visible: permissions.canMakeups,
              badge: totalPendingMakeups,
            },
            {
              id: "status_logs",
              label: "Nhật ký Trạng thái",
              icon: History,
              visible: permissions.canStatusLogs,
            },
          ]}
        />

        {operationsTab === "attendance" && (
          <DailyAttendanceModal
            key={`inline-attendance-${currentSchool?.id || "none"}`}
            isOpen={true}
            inlineMode
            onClose={onExitWorkspace}
            classes={classes}
            teachers={teachers}
            students={students}
            schoolId={currentSchool?.id}
            defaultMinutesPerSession={schoolSettings.defaultMinutesPerSession}
            refreshVersion={workspaceRefreshVersion}
            onRefresh={onRefresh}
          />
        )}

        {operationsTab === "makeups" && (
          <MakeUpClassesModal
            key={`inline-makeup-${currentSchool?.id || "none"}`}
            isOpen={true}
            inlineMode
            onClose={onExitWorkspace}
            students={students}
            schoolId={currentSchool?.id}
            refreshVersion={workspaceRefreshVersion}
            onRefresh={onRefresh}
          />
        )}

        {operationsTab === "status_logs" && (
          <StatusLogModal
            key={`inline-status-${selectedMonth}-${currentSchool?.id || "none"}`}
            isOpen={true}
            inlineMode
            onClose={onExitWorkspace}
            selectedMonth={selectedMonth}
            monthFormat={schoolSettings.monthFormat}
            schoolId={currentSchool?.id}
            refreshVersion={workspaceRefreshVersion}
            onRefreshData={onRefreshStudentsSilent}
          />
        )}
      </div>
    );
  }

  if (activeSection === "finance") {
    return (
      <div className="space-y-4 ui-fade-in">
        <AdminWorkspaceTabs
          activeTab={financeTab}
          onSelectTab={(id) => onFinanceTabChange(id as FinanceTab)}
          tabs={[
            {
              id: "summary",
              label: "Báo cáo tháng & Thu chi",
              icon: TrendingUp,
              visible: permissions.canSummary,
            },
            {
              id: "reminders",
              label: "Nhắc nợ & Zalo Bot",
              icon: MessageSquare,
              visible: permissions.canReminders,
              badge: sidebarUnpaidCount,
            },
          ]}
        />

        {financeTab === "summary" && (
          <MonthlySummaryModal
            key={`inline-summary-${selectedMonth}-${currentSchool?.id || "none"}`}
            isOpen={true}
            inlineMode
            onClose={onExitWorkspace}
            initialMonth={selectedMonth}
            monthFormat={schoolSettings.monthFormat}
            schoolId={currentSchool?.id}
            refreshVersion={workspaceRefreshVersion}
            canAuditTuition={hasPerm("tuition.audit")}
            onPaymentUpdated={onRefreshStudentsSilent}
          />
        )}

        {financeTab === "reminders" && (
          <TuitionReminderQueueModal
            key={`inline-queue-${selectedMonth}-${currentSchool?.id || "none"}`}
            isOpen={true}
            inlineMode
            onClose={onExitWorkspace}
            students={students}
            initialMonth={selectedMonth}
            monthFormat={schoolSettings.monthFormat}
            schoolId={currentSchool?.id}
            schoolName={currentSchool?.name}
            sepayBankName={schoolSettings.sepayBankName}
            sepayAccountNumber={schoolSettings.sepayAccountNumber}
            sepayPrefix={schoolSettings.sepayPrefix}
            currentAdminName={adminUser?.full_name || adminUser?.username || "Lễ tân"}
            canRemind={hasPerm("tuition.remind")}
            refreshVersion={workspaceRefreshVersion}
            onOpenQuickAudit={onOpenQuickAudit}
          />
        )}
      </div>
    );
  }

  if (activeSection === "manage") {
    return (
      <div className="space-y-4 ui-fade-in">
        <AdminWorkspaceTabs
          activeTab={manageTab}
          onSelectTab={(id) => onManageTabChange(id as ManageTab)}
          tabs={[
            {
              id: "classes",
              label: "Quản lý Lớp học",
              icon: Layers,
              visible: permissions.canClasses,
              badge: classes.length,
            },
            {
              id: "staff",
              label: "Nhân sự & Giáo viên",
              icon: Users,
              visible: permissions.canStaff,
            },
            {
              id: "settings",
              label: "Cài đặt cơ sở",
              icon: Sliders,
              visible: permissions.canSettings,
            },
            {
              id: "website",
              label: "Website Trung Tâm",
              icon: Globe,
              visible: permissions.canSettings,
            },
          ]}
        />

        {manageTab === "classes" && (
          <ClassManagementModal
            key={`inline-classes-${currentSchool?.id || "none"}`}
            isOpen={true}
            inlineMode
            onClose={onExitWorkspace}
            classes={classes}
            teachers={teachers}
            subjects={schoolSettings.subjects}
            students={students}
            schoolId={currentSchool?.id}
            crowdedThreshold={schoolSettings.crowdedThreshold}
            onRefresh={onRefresh}
            onSelectStudent={onOpenStudentDetail}
          />
        )}

        {manageTab === "staff" && (
          <StaffManagementModal
            key={`inline-staff-${currentSchool?.id || "none"}`}
            isOpen={true}
            inlineMode
            onClose={onExitWorkspace}
            schoolId={currentSchool?.id}
            schoolName={currentSchool?.name}
            teachers={teachers}
            subjects={schoolSettings.subjects}
            refreshVersion={workspaceRefreshVersion}
            onRefresh={onRefresh}
            initialTab="teachers"
            hasPerm={hasPerm}
            isOwner={adminUser?.is_owner === 1}
          />
        )}

        {manageTab === "settings" &&
          (currentSchool?.id && settingsLoadedSchoolId !== currentSchool.id ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-10 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
              Đang tải cấu hình chi nhánh...
            </div>
          ) : (
            <SettingsModal
              key={`inline-settings-${currentSchool?.id || "none"}`}
              isOpen={true}
              inlineMode
              syncVersion={settingsSyncVersion}
              onClose={onExitWorkspace}
              onSaved={onRefresh}
              initialBaseTuition={schoolSettings.baseTuition}
              initialDurationMode={schoolSettings.durationMode}
              initialMonthFormat={schoolSettings.monthFormat}
              initialDefaultHours={schoolSettings.defaultHours}
              initialDefaultSessions={schoolSettings.defaultSessions}
              initialDefaultStudyTime={schoolSettings.defaultStudyTime}
              initialMaxStudents={schoolSettings.maxStudents}
              initialCrowdedThreshold={schoolSettings.crowdedThreshold}
              initialCapacityMode={schoolSettings.capacityMode}
              initialReconciliationMode={schoolSettings.reconciliationMode}
              initialSepayApiKey={schoolSettings.sepayApiKey}
              initialSepayAccountNumber={schoolSettings.sepayAccountNumber}
              initialSepayBankName={schoolSettings.sepayBankName}
              initialSepayPrefix={schoolSettings.sepayPrefix}
              initialDefaultMinutesPerSession={schoolSettings.defaultMinutesPerSession}
              initialZaloReminderMode={schoolSettings.zaloReminderMode}
              initialZaloBotToken={schoolSettings.zaloBotToken}
              initialZaloOaSecretKey={schoolSettings.zaloOaSecretKey}
              initialZaloAccessToken={schoolSettings.zaloAccessToken}
              initialZaloTemplateId={schoolSettings.zaloTemplateId}
              initialZaloBotName={schoolSettings.zaloBotName}
              initialZaloAdminChatId={schoolSettings.zaloAdminChatId}
              initialZaloNotifyPayment={schoolSettings.zaloNotifyPayment}
              initialZaloNotifyStudentAbsence={schoolSettings.zaloNotifyStudentAbsence}
              initialZaloNotifyTeacherLeave={schoolSettings.zaloNotifyTeacherLeave}
              initialZaloNotifyParentFeedback={schoolSettings.zaloNotifyParentFeedback}
              initialTimeSlots={schoolSettings.timeSlots}
              initialLevelSurcharges={schoolSettings.levels}
              initialDiscountPresets={schoolSettings.discountPresets}
              initialTuitionPackages={schoolSettings.tuitionPackages}
              initialSubjects={schoolSettings.subjects}
              initialSchedulePresets={schoolSettings.schedulePresets}
              schoolId={currentSchool?.id}
              branches={availableSchools}
              onEditBranch={onOpenEditBranch}
              onCreateBranch={onOpenCreateBranch}
            />
          ))}

        {manageTab === "website" && (
          <WebsiteManagerPanel
            key={`inline-website-${currentSchool?.id || "none"}`}
            schoolId={currentSchool?.id}
          />
        )}
      </div>
    );
  }

  return null;
};
