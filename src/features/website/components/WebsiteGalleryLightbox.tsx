"use client";

import React, { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { WebsiteGalleryItem } from "@/types/website";

interface WebsiteGalleryLightboxProps {
  gallery: WebsiteGalleryItem[];
  activeIdx: number;
  schoolName: string;
  onChangeIdx: (nextIdx: number) => void;
  onClose: () => void;
}

/** Hộp phóng to ảnh chuẩn tiếp cận (ARIA dialog, Escape, ArrowLeft/ArrowRight & bộ đếm ảnh) */
export const WebsiteGalleryLightbox: React.FC<WebsiteGalleryLightboxProps> = ({
  gallery,
  activeIdx,
  schoolName,
  onChangeIdx,
  onClose,
}) => {
  const count = gallery.length;
  const item = gallery[activeIdx];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && count > 1) {
        onChangeIdx((activeIdx - 1 + count) % count);
      } else if (e.key === "ArrowRight" && count > 1) {
        onChangeIdx((activeIdx + 1) % count);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIdx, count, onChangeIdx, onClose]);

  if (!item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh phóng to"
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="absolute top-4 left-4 text-xs font-bold text-white/80 bg-white/10 px-3 py-1.5 rounded-full">
        {activeIdx + 1} / {count}
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng ảnh phóng to"
        className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIdx((activeIdx - 1 + count) % count);
            }}
            aria-label="Ảnh trước"
            className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/15 hover:bg-white/30 text-white cursor-pointer z-10"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIdx((activeIdx + 1) % count);
            }}
            aria-label="Ảnh tiếp theo"
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/15 hover:bg-white/30 text-white cursor-pointer z-10"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      <div className="max-w-4xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.url}
          alt={item.caption || schoolName}
          className="w-full max-h-[80vh] object-contain rounded-sm"
        />
        {item.caption && (
          <p className="text-center text-sm text-white/90 font-semibold">{item.caption}</p>
        )}
      </div>
    </div>
  );
};
