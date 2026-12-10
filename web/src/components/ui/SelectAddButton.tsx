"use client";

import React from "react";
import { Plus } from "lucide-react";

interface SelectAddButtonProps {
  onClick: () => void;
  title?: string;
  highlight?: boolean;
  className?: string;
}

/**
 * Compact '+' action button placed next to <select> dropdowns so users can
 * create or configure missing resources (domains, pools, templates, mailboxes)
 * without relying on hardcoded fallback options.
 */
export function SelectAddButton({
  onClick,
  title = "Add new option",
  highlight = false,
  className = "",
}: SelectAddButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors flex items-center justify-center shrink-0 cursor-pointer ${
        highlight
          ? "bg-[#ff2e88] hover:bg-[#ff52a8] border-[#ff2e88] text-white shadow-sm"
          : "bg-[#141720] hover:bg-[#ff2e88] border-[#262c3b] hover:border-[#ff2e88] text-[#fcfdff] hover:text-white"
      } ${className}`}
    >
      <Plus className="w-3.5 h-3.5" />
    </button>
  );
}
