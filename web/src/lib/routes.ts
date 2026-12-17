import { AppId } from "../types/os";

export type ViewId =
  | AppId
  | "overview"
  | "drip_sequences"
  | "mb_senders"
  | "mb_warmup"
  | "mb_ai"
  | "mb_sim";

const VIEW_TO_PATH: Record<string, string> = {
  overview: "/overview",
  campaigns: "/campaigns",
  templates: "/templates",
  drip_sequences: "/drip-sequences",
  workflows: "/workflows",
  contacts: "/contacts",
  suppressions: "/suppressions",
  mailboxes: "/mailboxes",
  mb_pools: "/mailboxes/pools",
  mb_senders: "/mailboxes/senders",
  mb_warmup: "/mailboxes/warmup",
  mb_ai: "/mailboxes/ai-network",
  mb_sim: "/mailboxes/simulator",
  dns: "/domains",
  ippools: "/ip-pools",
  sandbox: "/sandbox",
  kumomta: "/system/kumomta",
  analytics: "/system/analytics",
  smtp_connect: "/system/smtp_connect",
  webhooks: "/system/webhooks",
  subaccounts: "/system/subaccounts",
  infrastructure: "/system/infrastructure",
  settings: "/system/settings",
  terminal: "/system/terminal",
  docs: "/docs",
};

const PATH_TO_VIEW: Record<string, ViewId> = Object.entries(VIEW_TO_PATH).reduce(
  (acc, [view, path]) => {
    acc[path] = view as ViewId;
    return acc;
  },
  {} as Record<string, ViewId>
);

const SAFE_ID_REGEX = /^[a-zA-Z0-9_.-]{2,96}$/;

export function getPathForView(view: ViewId): string {
  return VIEW_TO_PATH[view] || "/overview";
}

export function resolveRouteFromPath(pathname: string): {
  view: ViewId;
  campaignId?: string;
} {
  const clean = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  if (clean === "/") {
    return { view: "overview" };
  }

  // Handle parameterized /campaigns/[id] safely
  if (clean.startsWith("/campaigns/")) {
    const rawId = decodeURIComponent(clean.slice("/campaigns/".length));
    if (SAFE_ID_REGEX.test(rawId)) {
      return { view: "campaigns", campaignId: rawId };
    }
    return { view: "campaigns" };
  }

  const matched = PATH_TO_VIEW[clean];
  if (matched) {
    return { view: matched };
  }

  return { view: "overview" };
}
