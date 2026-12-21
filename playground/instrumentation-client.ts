import posthog from "posthog-js";

const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
const hasRadioTicket = typeof window !== "undefined" &&
    new URLSearchParams(window.location.hash.slice(1)).has("radio_ticket");

if (process.env.NODE_ENV === "production" && projectToken && apiHost && !hasRadioTicket) {
  posthog.init(projectToken, {
    api_host: apiHost,
    defaults: "2026-08-30",
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: false,
    loaded(client) {
      client.capture("replay_client_initialized", { app: "playground" });
    },
  });
}
