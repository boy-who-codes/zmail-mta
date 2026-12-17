"use client";

import React, { Suspense } from "react";
import { SaasShell } from "../../components/os/SaasShell";

export default function AppRoutePage() {
  return (
    <Suspense fallback={<div className="h-screen w-screen bg-[#010102]" />}>
      <SaasShell />
    </Suspense>
  );
}
