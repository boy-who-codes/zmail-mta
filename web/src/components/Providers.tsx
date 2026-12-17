"use client";

import React, { Suspense } from "react";
import { WindowManagerProvider } from "../context/WindowManagerContext";
import { TourProvider } from "../context/TourContext";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <TourProvider>
      <Suspense fallback={<div className="h-screen w-screen bg-[#010102]" />}>
        <WindowManagerProvider>{children}</WindowManagerProvider>
      </Suspense>
    </TourProvider>
  );
}
