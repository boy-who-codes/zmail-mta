"use client";

import { WindowManagerProvider } from "../context/WindowManagerContext";
import { TourProvider } from "../context/TourContext";
import { SaasShell } from "../components/os/SaasShell";

export default function Home() {
  return (
    <TourProvider>
      <WindowManagerProvider>
        <SaasShell />
      </WindowManagerProvider>
    </TourProvider>
  );
}
