"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  Server,
  Lock,
} from "lucide-react";
import { useWindowManager } from "../../context/WindowManagerContext";
import { loginUser } from "../../lib/api";
import { Squares } from "../ui/Squares";
import { SpotlightCard } from "../ui/SpotlightCard";
import { ShinyText } from "../ui/ShinyText";

export const LoginPage: React.FC = () => {
  const { unlockScreen } = useWindowManager();

  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isShaking, setIsShaking] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>("");

  const usernameInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  // Minimalist Clock
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Autofocus password input if username is preset, else username
  useEffect(() => {
    if (username) {
      passwordInputRef.current?.focus();
    } else {
      usernameInputRef.current?.focus();
    }
  }, []);

  const triggerShake = (msg: string) => {
    setErrorMsg(msg);
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 500);
    passwordInputRef.current?.focus();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const cleanUser = username.trim();
    if (!cleanUser) {
      triggerShake("Please enter your email or username");
      usernameInputRef.current?.focus();
      return;
    }
    if (!password) {
      triggerShake("Please enter your password");
      passwordInputRef.current?.focus();
      return;
    }

    setIsLoading(true);
    setErrorMsg("");

    try {
      const res = await loginUser(cleanUser, password);
      unlockScreen(res);
    } catch (err: any) {
      triggerShake(err.message || "Invalid credentials. Please verify your login details.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[999999] flex flex-col justify-between overflow-hidden select-none bg-[#000000] text-[#fcfdff] font-sans antialiased">
      {/* 1. Sleek Minimalist Top Bar (No Toy Mac Indicators) */}
      <header className="flex items-center justify-between px-8 py-4 border-b border-white/[0.06] text-xs">
        {/* Brand Wordmark */}
        <div className="flex items-center gap-2.5">
          <span className="font-display text-sm tracking-wider text-[#fcfdff]">
            ZEVARG
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-white/[0.06] border border-white/[0.08]">
            <ShinyText text="Control Plane" speed={5} />
          </span>
        </div>

        {/* System Time & Telemetry Status */}
        <div className="flex items-center gap-4 text-white/50 text-[11px] font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-white/70">Cluster Ready</span>
          </div>
          <span className="text-white/20">|</span>
          <span>{currentTime || "00:00:00"}</span>
        </div>
      </header>

      {/* 2. Center Resend / Linear Precision Card */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 relative overflow-hidden">
        {/* Subtle React Bits Squares Background */}
        <div className="absolute inset-0 pointer-events-auto">
          <Squares
            direction="diagonal"
            speed={0.22}
            squareSize={46}
            borderColor="rgba(255, 255, 255, 0.045)"
            hoverFillColor="rgba(255, 255, 255, 0.035)"
          />
        </div>
        {/* Background Ambient Radial Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] bg-white/[0.025] rounded-full blur-3xl pointer-events-none" />

        <SpotlightCard
          spotlightColor="rgba(255, 255, 255, 0.06)"
          className={`w-full max-w-[380px] bg-[#0a0a0c]/95 backdrop-blur-xl border border-white/[0.09] rounded-xl p-8 shadow-2xl shadow-black relative z-10 transition-transform ${
            isShaking ? "animate-shake border-red-500/50" : ""
          }`}
        >
          {/* Card Header */}
          <div className="mb-6">
            <h1 className="text-lg font-semibold text-[#fcfdff] tracking-tight">
              Sign in to ZEVARG
            </h1>
            <p className="text-xs text-white/50 mt-1 leading-relaxed">
              Enter your operator credentials to access the delivery infrastructure control plane.
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            {/* Username / Email */}
            <div>
              <label className="block text-[11px] font-medium text-white/70 mb-1.5">
                Email or Username
              </label>
              <div className="relative flex items-center rounded-lg bg-[#0e0e11] border border-white/[0.08] focus-within:border-white/40 focus-within:ring-2 focus-within:ring-white/[0.08] transition-colors">
                <input
                  ref={usernameInputRef}
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  required
                  autoComplete="username"
                  className="w-full py-2.5 px-3 bg-transparent text-xs text-[#fcfdff] placeholder-white/25 focus:outline-none"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-medium text-white/70">
                  Password
                </label>
              </div>
              <div className="relative flex items-center rounded-lg bg-[#0e0e11] border border-white/[0.08] focus-within:border-white/40 focus-within:ring-2 focus-within:ring-white/[0.08] transition-colors">
                <input
                  ref={passwordInputRef}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  autoComplete="current-password"
                  className="w-full py-2.5 px-3 bg-transparent text-xs text-[#fcfdff] placeholder-white/25 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-2 text-white/40 hover:text-white transition-colors"
                  tabIndex={-1}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-500/[0.08] border border-red-500/20 text-red-400 text-xs flex items-start gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-tight">{errorMsg}</span>
              </div>
            )}

            {/* Primary Action Button (Resend Signature Contrast Button) */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-[#fcfdff] hover:bg-white text-black font-semibold text-xs tracking-tight transition-colors shadow-sm active:scale-[0.99] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          {/* Understated Security Callout */}
          <div className="mt-6 pt-5 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-white/60" />
              <span>Encrypted Session</span>
            </span>
            <span className="font-mono text-[10px] text-white/30">
              Auth v2.4
            </span>
          </div>
        </SpotlightCard>
      </main>

      {/* 3. Sleek Hairline Footer */}
      <footer className="flex items-center justify-between px-8 py-4 border-t border-white/[0.06] text-[11px] text-white/40">
        <div className="flex items-center gap-2">
          <Server className="w-3 h-3 text-white/30" />
          <span>ZEVARG Deliverability Engine</span>
        </div>
        <div className="text-right font-mono text-[10px] text-white/30">
          Isolated Environment • Port 3000
        </div>
      </footer>

      {/* Shake Keyframe Animation */}
      <style jsx>{`
        @keyframes shake {
          0%,
          100% {
            transform: translateX(0);
          }
          15%,
          45%,
          75% {
            transform: translateX(-8px);
          }
          30%,
          60%,
          90% {
            transform: translateX(8px);
          }
        }
        .animate-shake {
          animation: shake 0.4s ease-in-out;
        }
      `}</style>
    </div>
  );
};
