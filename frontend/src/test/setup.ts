import "fake-indexeddb/auto";
import "@testing-library/jest-dom/vitest";

import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { useSession } from "@/store/session";

// Screens load on demand, which can take over a second on a busy machine
configure({ asyncUtilTimeout: 4000 });

beforeEach(() => {
  // Things jsdom does not provide
  window.scrollTo = () => {};
  URL.createObjectURL = () => "blob:preview";
  URL.revokeObjectURL = () => {};
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  // Like current Chrome, which returns a promise: catches effects that leak the value
  Element.prototype.scrollIntoView = (() => Promise.resolve()) as () => void;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  useSession.getState().reset();
});
