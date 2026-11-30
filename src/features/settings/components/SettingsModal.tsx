"use client";

import React from "react";
import { formatVND } from "@/lib/tuition";
import {
  BookOpen,
  CheckCircle2,
  CreditCard,
  MessageSquare,
  Save,
  Sliders,
  Wallet,
  X,
} from "lucide-react";
import type { SettingsModalProps, SettingsTabId } from "../types";
import { useSettingsState } from "../hooks/useSettingsState";
import { TrainingScheduleTab } from "./tabs/TrainingScheduleTab";
import { TuitionSettingsTab } from "./tabs/TuitionSettingsTab";
import { ReconciliationTab } from "./tabs/ReconciliationTab";
import { ZaloBotTab, ZaloRecentChatsModal } from "./tabs/ZaloBotTab";

export type { SettingsModalProps };

/** Màn hình Cài đặt hệ thống cơ sở — thiết kế Minimalist SaaS 4 phân nhóm thống nhất. */
export const SettingsModal: React.FC<SettingsModalProps> = (props) => {
  const { isOpen, onClose, inlineMode = false } = props;
  const s = useSettingsState(props);

  if (!isOpen && !inlineMode) return null;

  const isPaymentConfigured =
    Boolean(s.sepayBankName.trim() && s.sepayAccountNumber.trim()) ||
    s.reconciliationMode === "auto";
  const isZaloConnected = Boolean(s.zaloBotName.trim());

  const tabs: {
    id: SettingsTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    dot?: boolean;
  }[] = [
    { id: "training", label: "Đào tạo & Lịch học", icon: BookOpen },
    { id: "tuition", label: "Học phí & Ưu đãi", icon: Wallet },
    {
      id: "payment",
      label: "Thanh toán & SePay",
      icon: CreditCard,
      dot: isPaymentConfigured,
    },
    {
      id: "zalo",
      label: "Zalo Bot & Thông báo",
      icon: MessageSquare,
      dot: isZaloConnected,
    },
  ];

  return (
    <div
      className={
        inlineMode
          ? "w-full font-sans"
          : "fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      }
    >
      <div
        className={
          inlineMode
            ? "bg-slate-50/60 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl w-full flex flex-col overflow-hidden ui-fade-in"
            : "bg-slate-50/60 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl w-full max-w-5xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden ui-scale-in"
        }
      >
        {/* Header + Unified Horizontal Tab Navigation */}
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-5 pt-4 pb-3 space-y-3.5">
          {!inlineMode && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    Cài đặt hệ thống cơ sở
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Môn học, lịch học, học phí, đối soát ngân hàng và thông báo Zalo
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 overflow-x-auto scrollbar-none flex-1 min-w-0"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = s.activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => s.setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition shrink-0 cursor-pointer min-h-[40px] ${
                      isActive
                        ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                    {tab.dot && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {s.hasUnsavedChanges ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shrink-0">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>Có thay đổi chưa lưu</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã đồng bộ</span>
              </span>
            )}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {s.activeTab === "training" && (
            <TrainingScheduleTab
              subjects={s.catalog.subjects}
              newSubjectName={s.catalog.newSubjectName}
              newSubjectColor={s.catalog.newSubjectColor}
              isAddingSubject={s.catalog.isAddingSubject}
              onNewSubjectNameChange={s.catalog.setNewSubjectName}
              onNewSubjectColorChange={s.catalog.setNewSubjectColor}
              onAddSubject={s.catalog.handleAddSubject}
              onDeleteSubject={s.catalog.handleDeleteSubject}
              defaultMinutesPerSession={s.defaultMinutesPerSession}
              onDefaultMinutesPerSessionChange={s.setDefaultMinutesPerSession}
              crowdedThreshold={s.crowdedThreshold}
              onCrowdedThresholdChange={s.setCrowdedThreshold}
              schedulePresets={s.schedulePresets}
              isEditingPreset={s.lists.isEditingPreset}
              editingPresetId={s.lists.editingPresetId}
              presetFormName={s.lists.presetFormName}
              presetFormDays={s.lists.presetFormDays}
              presetFormHours={s.lists.presetFormHours}
              presetFormStartTime={s.lists.presetFormStartTime}
              onOpenAddPreset={s.lists.handleOpenAddPreset}
              onOpenEditPreset={s.lists.handleOpenEditPreset}
              onCancelPresetEdit={s.lists.handleCancelPresetEdit}
              onPresetFormNameChange={s.lists.setPresetFormName}
              onPresetFormStartTimeChange={s.lists.setPresetFormStartTime}
              onPresetFormHoursChange={s.lists.setPresetFormHours}
              onTogglePresetDay={s.lists.handleTogglePresetDay}
              onSavePresetForm={s.lists.handleSavePresetForm}
              onSetDefaultPreset={s.lists.handleSetDefaultPreset}
              onDeletePreset={s.lists.handleDeletePreset}
              timeSlots={s.timeSlots}
              onAddSlot={s.lists.handleAddTimeSlot}
              onUpdateSlot={s.lists.handleUpdateTimeSlot}
              onRemoveSlot={s.lists.handleRemoveTimeSlot}
            />
          )}

          {s.activeTab === "tuition" && (
            <TuitionSettingsTab
              baseTuition={s.baseTuition}
              onBaseTuitionChange={s.setBaseTuition}
              packages={s.catalog.packages}
              isPackageFormOpen={s.catalog.isPackageFormOpen}
              isSavingPackage={s.catalog.isSavingPackage}
              isEditingPkgId={s.catalog.isEditingPkgId}
              newPkgName={s.catalog.newPkgName}
              newPkgAmount={s.catalog.newPkgAmount}
              newPkgOriginalAmount={s.catalog.newPkgOriginalAmount}
              newPkgCycleUnit={s.catalog.newPkgCycleUnit}
              newPkgCycleValue={s.catalog.newPkgCycleValue}
              newPkgDiscountType={s.catalog.newPkgDiscountType}
              newPkgDiscountValue={s.catalog.newPkgDiscountValue}
              newPkgBenefits={s.catalog.newPkgBenefits}
              onNewPkgNameChange={s.catalog.setNewPkgName}
              onNewPkgAmountChange={s.catalog.setNewPkgAmount}
              onNewPkgOriginalAmountChange={s.catalog.setNewPkgOriginalAmount}
              onNewPkgCycleUnitChange={s.catalog.setNewPkgCycleUnit}
              onNewPkgCycleValueChange={s.catalog.setNewPkgCycleValue}
              onNewPkgDiscountTypeChange={s.catalog.setNewPkgDiscountType}
              onNewPkgDiscountValueChange={s.catalog.setNewPkgDiscountValue}
              onNewPkgBenefitsChange={s.catalog.setNewPkgBenefits}
              onOpenAddPackage={s.catalog.handleOpenAddPackage}
              onStartEditPackage={s.catalog.handleStartEditPackage}
              onCancelEditPackage={s.catalog.handleCancelEditPackage}
              onSubmitPackage={s.catalog.handleCreateOrUpdatePackage}
              onTogglePackageActive={s.catalog.handleTogglePackageActive}
              onDeletePackage={s.catalog.handleDeletePackage}
              levels={s.levels}
              onAddLevel={s.lists.handleAddLevel}
              onUpdateLevel={s.lists.handleUpdateLevel}
              onRemoveLevel={s.lists.handleRemoveLevel}
              onMoveLevel={s.lists.handleMoveLevel}
              onDragStartLevel={s.lists.handleDragStartLevel}
              onDropLevel={s.lists.handleDropLevel}
              discounts={s.discounts}
              onAddDiscount={s.lists.handleAddDiscount}
              onUpdateDiscount={s.lists.handleUpdateDiscount}
              onRemoveDiscount={s.lists.handleRemoveDiscount}
              formatMoney={formatVND}
            />
          )}

          {s.activeTab === "payment" && (
            <ReconciliationTab
              reconciliationMode={s.reconciliationMode}
              onReconciliationModeChange={s.setReconciliationMode}
              sepayApiKey={s.sepayApiKey}
              onSepayApiKeyChange={s.setSepayApiKey}
              sepayPrefix={s.sepayPrefix}
              onSepayPrefixChange={s.setSepayPrefix}
              sepayAccountNumber={s.sepayAccountNumber}
              onSepayAccountNumberChange={s.setSepayAccountNumber}
              sepayBankName={s.sepayBankName}
              onSepayBankNameChange={s.setSepayBankName}
              isSimulatingSepay={s.isSimulatingSepay}
              onSimulateSepay={s.handleSimulateSepay}
              onCopyWebhookUrl={s.zaloBot.handleCopyWebhookUrl}
            />
          )}

          {s.activeTab === "zalo" && (
            <ZaloBotTab
              zaloBotToken={s.zaloBotToken}
              onZaloBotTokenChange={s.setZaloBotToken}
              zaloBotName={s.zaloBotName}
              zaloBotAccountName={s.zaloBot.zaloBotAccountName}
              zaloAdminChatId={s.zaloAdminChatId}
              onZaloAdminChatIdChange={s.setZaloAdminChatId}
              zaloNotifyPayment={s.zaloNotifyPayment}
              onZaloNotifyPaymentChange={s.setZaloNotifyPayment}
              zaloNotifyStudentAbsence={s.zaloNotifyStudentAbsence}
              onZaloNotifyStudentAbsenceChange={s.setZaloNotifyStudentAbsence}
              zaloNotifyTeacherLeave={s.zaloNotifyTeacherLeave}
              onZaloNotifyTeacherLeaveChange={s.setZaloNotifyTeacherLeave}
              zaloNotifyParentFeedback={s.zaloNotifyParentFeedback}
              onZaloNotifyParentFeedbackChange={s.setZaloNotifyParentFeedback}
              isTestingBot={s.zaloBot.isTestingBot}
              isSettingWebhook={s.zaloBot.isSettingWebhook}
              isCheckingWebhook={s.zaloBot.isCheckingWebhook}
              isDeletingWebhook={s.zaloBot.isDeletingWebhook}
              isFetchingUpdates={s.zaloBot.isFetchingUpdates}
              listenCountdown={s.zaloBot.listenCountdown}
              isSendingAdminTest={s.zaloBot.isSendingAdminTest}
              webhookUrl={s.zaloBot.currentWebhookUrl}
              isLocalEnv={s.zaloBot.isLocalEnv}
              webhookInfoUrl={s.zaloBot.webhookInfoUrl}
              webhookConflictHint={s.zaloBot.webhookConflictHint}
              onTestBotConnection={s.zaloBot.handleTestBotConnection}
              onAutoSetWebhook={s.zaloBot.handleAutoSetWebhook}
              onCheckWebhookInfo={s.zaloBot.handleCheckWebhookInfo}
              onDeleteWebhook={s.zaloBot.handleDeleteWebhook}
              onFetchRecentChats={s.zaloBot.handleFetchRecentChats}
              onCancelFetchRecentChats={s.zaloBot.handleCancelFetchRecentChats}
              onTestAdminMessage={s.zaloBot.handleTestAdminMessage}
              pollerRunning={s.zaloBot.pollerRunning}
              pollerHandledCount={s.zaloBot.pollerHandledCount}
              pollerLastError={s.zaloBot.pollerLastError}
              aiReadyForZalo={s.zaloBot.aiReadyForZalo}
              isTogglingPoller={s.zaloBot.isTogglingPoller}
              onTogglePoller={s.zaloBot.handleToggleZaloAssistantPoller}
              onCopyWebhookUrl={s.zaloBot.handleCopyWebhookUrl}
            />
          )}
        </div>

        {/* Sticky Unsaved Changes Bar / Modal Footer */}
        {(s.hasUnsavedChanges || !inlineMode) && (
          <div className="sticky bottom-0 z-10 px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
              {s.hasUnsavedChanges
                ? "Bạn có thay đổi chưa được lưu vào hệ thống."
                : "Mọi cấu hình đã được đồng bộ."}
            </span>

            <div className="flex items-center gap-2">
              {!inlineMode && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Đóng
                </button>
              )}
              {s.hasUnsavedChanges && (
                <>
                  <button
                    type="button"
                    onClick={s.handleResetUnsaved}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    Hoàn tác
                  </button>
                  <button
                    type="button"
                    onClick={s.handleSave}
                    disabled={s.isSaving}
                    className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{s.isSaving ? "Đang lưu..." : "Lưu thay đổi"}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <ZaloRecentChatsModal
        isOpen={s.zaloBot.showRecentChatsModal}
        recentChatsList={s.zaloBot.recentChatsList}
        onClose={() => s.zaloBot.setShowRecentChatsModal(false)}
        onSelectChat={(chatId, fromName) => {
          s.setZaloAdminChatId(chatId);
          s.zaloBot.setShowRecentChatsModal(false);
          s.showToast(`Đã chọn Chat ID của ${fromName}!`, "success");
        }}
      />
    </div>
  );
};
