"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { WebmailApp } from "../../components/apps/WebmailApp";

function WebmailContent() {
  const searchParams = useSearchParams();
  const user = searchParams.get("user") || undefined;
  const ssoToken = searchParams.get("auth_sso") || undefined;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#010102] text-[#f7f8f8] font-sans overflow-hidden">
      <WebmailApp standalone={true} initialMailbox={user} ssoToken={ssoToken} />
    </div>
  );
}

export default function WebmailPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#010102] text-[#8a8f98] font-mono gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center text-[#fcfdff] animate-pulse">
            ✉️
          </div>
          <span className="text-xs">Loading Webmail Client...</span>
        </div>
      }
    >
      <WebmailContent />
    </Suspense>
  );
}
