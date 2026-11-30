"use client";

import React, { useState, useRef, useEffect } from "react";
import { execTerminalCommand } from "../../lib/api";

interface LogEntry {
  command?: string;
  output: string | React.ReactNode;
  isError?: boolean;
  duration?: string;
}

export const TerminalApp: React.FC = () => {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<LogEntry[]>([
    {
      output: (
        <div className="text-[#8a8f98] mb-2 leading-relaxed">
          HawkMTA Live Diagnostic Console & Interactive Shell
          <br />
          Host container environment: Linux x86_64 | Connected to Go Backend (Port 8080)
          <br />
          Type <span className="text-[#f7f8f8] font-bold">help</span> to view diagnostic commands, or run any standard Linux utility (e.g. <span className="text-white font-mono">uptime</span>, <span className="text-white font-mono">df -h</span>, <span className="text-white font-mono">free -m</span>, <span className="text-white font-mono">ps aux</span>).
        </div>
      ),
    },
  ]);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  const handleCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;

    setInput("");
    const lower = cmd.toLowerCase();

    if (lower === "clear") {
      setHistory([]);
      return;
    }

    setHistory((prev) => [...prev, { command: cmd, output: "Executing..." }]);

    try {
      const res = await execTerminalCommand(cmd);
      setHistory((prev) => [
        ...prev.slice(0, -1),
        {
          command: cmd,
          output: <pre className="whitespace-pre-wrap font-mono text-[11px] text-[#d0d6e0]">{res.output || "Done."}</pre>,
          isError: res.exit_code !== 0,
          duration: res.duration,
        },
      ]);
    } catch (err: any) {
      setHistory((prev) => [
        ...prev.slice(0, -1),
        {
          command: cmd,
          output: (
            <div className="text-[#ff2047] font-mono text-[11px]">
              Execution failed: {err.message || "Could not reach backend"}
            </div>
          ),
          isError: true,
        },
      ]);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#070709] font-mono text-xs p-3 overflow-hidden select-text">
      {/* Scrollable Output */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {history.map((entry, idx) => (
          <div key={idx} className="space-y-1">
            {entry.command && (
              <div className="flex items-center gap-2 text-[#8a8f98]">
                <span className="text-[#fcfdff]">hawkmta@cluster:~$</span>
                <span className="text-[#f7f8f8]">{entry.command}</span>
                {entry.duration && (
                  <span className="text-[10px] text-[#55595b]">({entry.duration})</span>
                )}
              </div>
            )}
            <div className={entry.isError ? "text-[#ff5555]" : "text-[#d0d6e0]"}>
              {entry.output}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* Input Prompt */}
      <form onSubmit={handleCommand} className="mt-2 pt-2 border-t border-[#1e2023] flex items-center gap-2">
        <span className="text-[#fcfdff] font-semibold">hawkmta@cluster:~$</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Run commands: 'help', 'status', 'queues', 'servers', 'mailboxes', 'uptime', 'df -h'..."
          className="flex-1 bg-transparent text-[#f7f8f8] focus:outline-none caret-white"
          autoFocus
        />
      </form>
    </div>
  );
};
