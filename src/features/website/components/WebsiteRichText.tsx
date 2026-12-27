"use client";

import React from "react";
import type { WebsiteThemeMeta } from "./websiteTheme";

interface WebsiteRichTextProps {
  content: string;
  theme?: WebsiteThemeMeta;
  dropCap?: boolean;
  className?: string;
}

/** Chuyển nội dung inline (`**đậm**`, `*nghiêng*`) sang React node an toàn (không dùng dangerouslySetInnerHTML). */
function renderInlineTokens(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${partIdx++}`} className="font-bold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      nodes.push(
        <em key={`${keyPrefix}-i-${partIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return nodes;
}

type Block =
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "p"; lines: string[] };

function parseBlocks(raw: string): Block[] {
  const lines = String(raw || "")
    .replace(/\r\n/g, "\n")
    .split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    const h3 = /^###\s+(.+)$/.exec(trimmed);
    if (h3) {
      blocks.push({ type: "h3", text: h3[1].trim() });
      i++;
      continue;
    }

    const h2 = /^#{1,2}\s+(.+)$/.exec(trimmed);
    if (h2) {
      blocks.push({ type: "h2", text: h2[1].trim() });
      i++;
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = /^[-*•]\s+(.+)$/.exec(cur);
        if (!m) break;
        items.push(m[1].trim());
        i++;
      }
      if (items.length > 0) blocks.push({ type: "ul", items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = /^\d+[.)]\s+(.+)$/.exec(cur);
        if (!m) break;
        items.push(m[1].trim());
        i++;
      }
      if (items.length > 0) blocks.push({ type: "ol", items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (!cur || /^#{1,3}\s+/.test(cur) || /^[-*•]\s+/.test(cur) || /^\d+[.)]\s+/.test(cur)) {
        break;
      }
      paraLines.push(cur);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "p", lines: paraLines });
    }
  }

  return blocks;
}

/**
 * Hiển thị nội dung bài viết / giới thiệu hỗ trợ Markdown nhẹ (tiêu đề `##`/`###`, `**đậm**`,
 * `*nghiêng*`, danh sách `-`/`•`/`1.`) hoàn toàn bằng React node an toàn (XSS-free).
 */
export const WebsiteRichText: React.FC<WebsiteRichTextProps> = ({
  content,
  theme,
  dropCap = false,
  className = "space-y-4 text-sm sm:text-[15px] text-slate-700 leading-8",
}) => {
  const blocks = parseBlocks(content);
  if (blocks.length === 0) return null;

  const firstParagraphIdx = dropCap ? blocks.findIndex((b) => b.type === "p") : -1;

  return (
    <div className={className}>
      {blocks.map((block, bIdx) => {
        const key = `blk-${bIdx}`;
        if (block.type === "h2") {
          return (
            <h3
              key={key}
              className={`text-base sm:text-lg font-extrabold tracking-tight pt-2 ${
                theme?.headingAccentText || "text-slate-900"
              }`}
            >
              {renderInlineTokens(block.text, key)}
            </h3>
          );
        }
        if (block.type === "h3") {
          return (
            <h4 key={key} className="text-sm sm:text-base font-extrabold text-slate-900 pt-1">
              {renderInlineTokens(block.text, key)}
            </h4>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={key} className="space-y-2 pl-1">
              {block.items.map((item, idx) => (
                <li key={`${key}-${idx}`} className="flex items-start gap-2.5 leading-7">
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-2.5 shrink-0 ${
                      theme?.accentBg || "bg-slate-600"
                    }`}
                  />
                  <span>{renderInlineTokens(item, `${key}-${idx}`)}</span>
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={key} className="list-decimal list-inside space-y-2 leading-7">
              {block.items.map((item, idx) => (
                <li key={`${key}-${idx}`}>{renderInlineTokens(item, `${key}-${idx}`)}</li>
              ))}
            </ol>
          );
        }

        const shouldDropCap = bIdx === firstParagraphIdx;

        return (
          <p
            key={key}
            className={
              shouldDropCap
                ? "first-letter:float-left first-letter:text-5xl first-letter:font-extrabold first-letter:mr-3 first-letter:leading-none first-letter:text-slate-900"
                : ""
            }
          >
            {block.lines.map((line, lIdx) => (
              <React.Fragment key={`${key}-${lIdx}`}>
                {lIdx > 0 && <br />}
                {renderInlineTokens(line, `${key}-${lIdx}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};
