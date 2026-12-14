"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { WindowInstance } from "../../types/os";
import { useWindowManager } from "../../context/WindowManagerContext";
import { useTour, APP_TOURS } from "../../context/TourContext";
import { Minus, Square, X, RefreshCw, HelpCircle, ExternalLink, PanelLeft, PanelRight } from "lucide-react";

interface WindowFrameProps {
  instance: WindowInstance;
  children: React.ReactNode;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({ instance, children }) => {
  const {
    activeWindowId,
    focusWindow,
    closeWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    snapWindow,
    updateWindowBounds,
    accessibility,
  } = useWindowManager();
  const { startAppTour } = useTour();
  const hasTour = !!APP_TOURS[instance.appId];

  const isFocused = activeWindowId === instance.id;
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const isDragging = useRef(false);
  const dragStart = useRef({ mouseX: 0, mouseY: 0, winX: 0, winY: 0 });

  const isResizing = useRef(false);
  const resizeDir = useRef<"n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw">("se");
  const resizeStart = useRef({ mouseX: 0, mouseY: 0, x: 0, y: 0, width: 0, height: 0 });

  const handleMouseDown = () => {
    focusWindow(instance.id);
  };

  // Title bar drag
  const handleTitleBarMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (instance.isMaximized || isMobile) return;

    focusWindow(instance.id);
    isDragging.current = true;
    dragStart.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      winX: instance.x,
      winY: instance.y,
    };

    e.preventDefault();
  };

  // Resize handle (supports all 8 edges and corners)
  const handleResizeMouseDown = (dir: "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw") => (e: React.MouseEvent) => {
    if (instance.isMaximized) return;

    focusWindow(instance.id);
    isResizing.current = true;
    resizeDir.current = dir;
    resizeStart.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      x: instance.x,
      y: instance.y,
      width: instance.width,
      height: instance.height,
    };

    e.preventDefault();
    e.stopPropagation();
  };

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (isDragging.current) {
        const deltaX = e.clientX - dragStart.current.mouseX;
        const deltaY = e.clientY - dragStart.current.mouseY;

        const newX = Math.max(-instance.width + 100, Math.min(window.innerWidth - 100, dragStart.current.winX + deltaX));
        const newY = Math.max(36, Math.min(window.innerHeight - 100, dragStart.current.winY + deltaY));

        updateWindowBounds(instance.id, { x: newX, y: newY });
      }

      if (isResizing.current) {
        const deltaX = e.clientX - resizeStart.current.mouseX;
        const deltaY = e.clientY - resizeStart.current.mouseY;
        const dir = resizeDir.current;
        const minW = 480;
        const minH = 340;

        let newX = resizeStart.current.x;
        let newY = resizeStart.current.y;
        let newW = resizeStart.current.width;
        let newH = resizeStart.current.height;

        if (dir.includes("e")) {
          newW = Math.max(minW, Math.min(window.innerWidth - newX, resizeStart.current.width + deltaX));
        }
        if (dir.includes("s")) {
          newH = Math.max(minH, Math.min(window.innerHeight - newY - 12, resizeStart.current.height + deltaY));
        }
        if (dir.includes("w")) {
          const maxDelta = resizeStart.current.width - minW;
          const clampedDelta = Math.min(maxDelta, Math.max(-resizeStart.current.x, deltaX));
          newX = resizeStart.current.x + clampedDelta;
          newW = resizeStart.current.width - clampedDelta;
        }
        if (dir.includes("n")) {
          const maxDelta = resizeStart.current.height - minH;
          const clampedDelta = Math.min(maxDelta, Math.max(36 - resizeStart.current.y, deltaY));
          newY = resizeStart.current.y + clampedDelta;
          newH = resizeStart.current.height - clampedDelta;
        }

        updateWindowBounds(instance.id, { x: newX, y: newY, width: newW, height: newH });
      }
    },
    [instance.id, instance.width, updateWindowBounds]
  );

  const handleMouseUp = useCallback(() => {
    isDragging.current = false;
    isResizing.current = false;
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  if (instance.isMinimized) {
    return null;
  }

  const effectiveFull = instance.isMaximized || isMobile;

  return (
    <div
      onMouseDown={handleMouseDown}
      style={
        effectiveFull
          ? {
              position: "fixed",
              top: "36px",
              left: "0px",
              width: "100vw",
              height: isMobile ? "calc(100dvh - 36px - 62px)" : "calc(100dvh - 36px)",
              zIndex: 10000 + (instance.zIndex % 100),
            }
          : {
              transform: `translate3d(${instance.x}px, ${instance.y}px, 0)`,
              width: `${instance.width}px`,
              height: `${instance.height}px`,
              zIndex: instance.zIndex,
            }
      }
      className={`${
        effectiveFull
          ? "fixed top-9 left-0 w-screen rounded-none border-x-0 border-b-0 border-t"
          : "absolute top-0 left-0 rounded-xl border"
      } flex flex-col overflow-hidden shadow-2xl transition-colors duration-150 ${
        isFocused
          ? accessibility?.enhancedFocus
            ? "border-[#ff2e88]/60 shadow-black/90 ring-2 ring-[#ff2e88]/30"
            : accessibility?.highContrast
            ? "border-[#ff2e88]/50 shadow-black/80 ring-1 ring-[#ff2e88]/25"
            : "border-[#34343a] border-t-[#ff2e88]/55 shadow-black/80 ring-1 ring-[#ff2e88]/15"
          : accessibility?.dimInactiveWindows
          ? "border-[#23252a] opacity-65 hover:opacity-95 shadow-black/40"
          : "border-[#23252a] opacity-95 shadow-black/40"
      } bg-[#0f1011]`}
    >
      {/* OS Title Bar */}
      <div
        onMouseDown={handleTitleBarMouseDown}
        onDoubleClick={() => toggleMaximizeWindow(instance.id)}
        className={`h-10 px-3.5 flex items-center justify-between select-none cursor-default border-b ${
          isFocused ? "bg-[#141516] border-[#23252a]" : "bg-[#0f1011] border-[#1c1d20]"
        }`}
      >
        {/* Sleek Minimal Window Controls */}
        <div className="flex items-center gap-2 group/lights w-24 sm:w-20 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              closeWindow(instance.id);
            }}
            title="Close"
            className="w-5 h-5 sm:w-3 sm:h-3 rounded-full bg-red-500/75 sm:bg-white/15 hover:bg-red-500/80 border border-white/10 hover:border-red-500/80 flex items-center justify-center text-black transition-all active:scale-90"
          >
            <X className="w-3 h-3 sm:w-2 sm:h-2 opacity-100 sm:opacity-0 sm:group-hover/lights:opacity-100 transition-opacity text-white" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              minimizeWindow(instance.id);
            }}
            title="Minimize"
            className="w-5 h-5 sm:w-3 sm:h-3 rounded-full bg-white/20 sm:bg-white/15 hover:bg-white/40 border border-white/10 hover:border-white/40 flex items-center justify-center text-black transition-all active:scale-90"
          >
            <Minus className="w-3 h-3 sm:w-2 sm:h-2 opacity-100 sm:opacity-0 sm:group-hover/lights:opacity-100 transition-opacity text-white" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleMaximizeWindow(instance.id);
            }}
            title="Zoom / Maximize"
            className="hidden sm:flex w-3 h-3 rounded-full bg-white/15 hover:bg-white/40 border border-white/10 hover:border-white/40 items-center justify-center text-black transition-all active:scale-90"
          >
            <Square className="w-2 h-2 opacity-0 group-hover/lights:opacity-100 transition-opacity text-white" />
          </button>
        </div>

        {/* Window Title & Sync Status */}
        <div className="flex items-center gap-2 text-xs font-medium tracking-tight truncate max-w-[55%] sm:max-w-[60%]">
          <span className={isFocused ? "text-[#f7f8f8] truncate" : "text-[#8a8f98] truncate"}>
            {instance.title}
          </span>
          <span className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#18191a] text-[#8a8f98] border border-[#23252a] font-mono">
            live
          </span>
        </div>

        {/* Right Action buttons */}
        <div className="flex justify-end items-center gap-1.5 shrink-0">
          {/* Side-by-Side Snapping Controls */}
          <div className="hidden md:flex items-center bg-[#18191a] border border-[#23252a] rounded p-0.5 gap-0.5">
            <button
              onClick={(e) => {
                e.stopPropagation();
                snapWindow(instance.id, "left");
              }}
              title="Snap Left 50% (Side-by-Side Multitasking)"
              className="p-1 rounded text-[#8a8f98] hover:text-white hover:bg-[#23252a] transition-colors cursor-pointer"
            >
              <PanelLeft className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                snapWindow(instance.id, "right");
              }}
              title="Snap Right 50% (Side-by-Side Multitasking)"
              className="p-1 rounded text-[#8a8f98] hover:text-white hover:bg-[#23252a] transition-colors cursor-pointer"
            >
              <PanelRight className="w-3 h-3" />
            </button>
          </div>

          {instance.appId === "webmail" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                window.open("/webmail", "_blank");
              }}
              title="Open Webmail in New Window / Standalone Tab"
              className="p-1 rounded text-[#8a8f98] hover:text-white hover:bg-[#1f2022] transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
            </button>
          )}

          {hasTour && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                startAppTour(instance.appId as any);
              }}
              title="Start App Tour"
              className="px-1.5 py-0.5 rounded text-[10px] font-mono text-[#fcfdff] hover:bg-white/[0.1] border border-white/[0.2] hover:border-white/40 transition-all flex items-center gap-1"
            >
              <HelpCircle className="w-2.5 h-2.5" />
              <span>Tour</span>
            </button>
          )}

          <button
            onClick={(e) => {
              e.stopPropagation();
              // Refresh simulation
            }}
            title="Refresh App State"
            className="p-1 rounded text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#1f2022] transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Window Body */}
      <div className="flex-1 overflow-auto bg-[#0a0a0c] relative flex flex-col text-[#f7f8f8] hawkmta-window-body">
        {children}
      </div>

      {/* 8-Way Resize Handles (Edges + Corners) */}
      {!effectiveFull && (
        <>
          <div onMouseDown={handleResizeMouseDown("n")} className="absolute top-0 left-3 right-3 h-1.5 cursor-ns-resize z-30" />
          <div onMouseDown={handleResizeMouseDown("s")} className="absolute bottom-0 left-3 right-3 h-1.5 cursor-ns-resize z-30" />
          <div onMouseDown={handleResizeMouseDown("w")} className="absolute top-3 bottom-3 left-0 w-1.5 cursor-ew-resize z-30" />
          <div onMouseDown={handleResizeMouseDown("e")} className="absolute top-3 bottom-3 right-0 w-1.5 cursor-ew-resize z-30" />
          <div onMouseDown={handleResizeMouseDown("nw")} className="absolute top-0 left-0 w-3 h-3 cursor-nwse-resize z-40" />
          <div onMouseDown={handleResizeMouseDown("ne")} className="absolute top-0 right-0 w-3 h-3 cursor-nesw-resize z-40" />
          <div onMouseDown={handleResizeMouseDown("sw")} className="absolute bottom-0 left-0 w-3 h-3 cursor-nesw-resize z-40" />
          <div
            onMouseDown={handleResizeMouseDown("se")}
            title="Drag to resize"
            className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize z-40 flex items-center justify-center group"
          >
            <div className="w-2 h-2 border-r-2 border-b-2 border-[#4a4b55] group-hover:border-[#ff2e88] transition-colors" />
          </div>
        </>
      )}
    </div>
  );
};
