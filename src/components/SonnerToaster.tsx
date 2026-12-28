"use client";

import { useEffect } from "react";
import {CheckIcon,WarningCircleIcon,WarningIcon,InfoIcon,CircleNotchIcon} from "@phosphor-icons/react";
import { Toaster } from "sonner";

export function SonnerToaster() {
  useEffect(() => {
    if (typeof HTMLElement === "undefined" || !("popover" in HTMLElement.prototype)) return;
    let toaster: HTMLElement | null = null;
    let toasterObserver: MutationObserver | null = null;

    const sync = () => {
      if (!toaster || !document.contains(toaster)) {
        toasterObserver?.disconnect();
        toaster = document.querySelector<HTMLElement>("[data-sonner-toaster]");
        if (!toaster) return;
        toaster.setAttribute("popover", "manual");
        toasterObserver = new MutationObserver(sync);
        toasterObserver.observe(toaster, { childList: true });
      }
      const hasToast = Boolean(toaster.querySelector("[data-sonner-toast]"));
      const isOpen = toaster.matches(":popover-open");
      try {
        if (hasToast && !isOpen) toaster.showPopover();
        if (!hasToast && isOpen) toaster.hidePopover();
      } catch {
        // Popover support can be unavailable in embedded WebViews.
      }
    };

    const raise = () => {
      if (!toaster) {
        sync();
        return;
      }
      if (!toaster.matches(":popover-open")) {
        sync();
        return;
      }
      try {
        toaster.hidePopover();
        toaster.showPopover();
      } catch {}
    };

    const bodyObserver = new MutationObserver(sync);
    bodyObserver.observe(document.body, { childList: true });
    window.addEventListener("vector-modal", raise);
    sync();

    return () => {
      bodyObserver.disconnect();
      toasterObserver?.disconnect();
      window.removeEventListener("vector-modal", raise);
    };
  }, []);

  return (
    <Toaster
      theme="dark"
      icons={{success:<CheckIcon weight="bold"/>,error:<WarningCircleIcon weight="bold"/>,warning:<WarningIcon weight="bold"/>,info:<InfoIcon weight="bold"/>,loading:<CircleNotchIcon weight="bold"/>}}
      position="bottom-center"
      duration={2600}
      expand={false}
      visibleToasts={3}
      gap={8}
      offset={22}
      mobileOffset={{ bottom: "calc(16px + var(--safe-bottom))" }}
      toastOptions={{ className: "vector-toast" }}
    />
  );
}
