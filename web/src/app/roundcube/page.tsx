"use client";

import React, { useEffect, useState } from "react";
import { Mail, ExternalLink, ShieldCheck, ArrowLeft } from "lucide-react";
import { getRoundcubeUrl } from "../../lib/roundcube";

export default function RoundcubeRedirectPage() {
  const [targetUrl, setTargetUrl] = useState<string>("/roundcube/");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const url = getRoundcubeUrl();
      setTargetUrl(url);
      // Avoid infinite redirect loop: only replace if url is a different target
      if (url !== window.location.href && url !== window.location.pathname) {
        window.location.replace(url);
      }
    }
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#010102] text-[#f7f8f8] font-sans p-6 text-center">
      <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-[#fcfdff] mb-4 animate-pulse">
        <Mail className="w-6 h-6" />
      </div>
      <h1 className="text-base font-semibold tracking-tight text-[#f7f8f8] mb-1">
        Launching Roundcube Webmail
      </h1>
      <p className="text-xs text-[#8a8f98] max-w-sm mb-6 leading-relaxed">
        Connecting to isolated Roundcube webmail container connected to Dovecot IMAP (:143) and HawkMTA SMTP (:2525)...
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-2 mb-6">
        <a
          href={targetUrl}
          className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#fcfdff] hover:bg-white text-black font-semibold shadow-sm text-xs font-medium transition-all"
        >
          <span>Open Roundcube Direct</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
        <a
          href="/webmail"
          className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#141516] hover:bg-[#18191a] border border-[#23252a] text-[#8a8f98] hover:text-white text-xs font-medium transition-colors"
        >
          <span>Built-in Webmail</span>
        </a>
        <a
          href="/"
          className="flex items-center gap-1 px-4 py-2 rounded-md bg-[#141516] hover:bg-[#18191a] border border-[#23252a] text-[#8a8f98] hover:text-white text-xs font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Desktop</span>
        </a>
      </div>

      <div className="mt-8 flex items-center gap-2 text-[10px] text-[#8a8f98] font-mono border-t border-[#23252a] pt-4">
        <ShieldCheck className="w-3.5 h-3.5 text-[#27a644]" />
        <span>Dovecot IMAP + HawkMTA Wire Ready</span>
      </div>
    </div>
  );
}
