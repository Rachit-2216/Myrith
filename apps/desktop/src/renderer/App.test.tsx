/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { RuntimeProvider, RuntimePanel } from "./Runtime";
function App() {
  return (
    <RuntimeProvider>
      <RuntimePanel />
    </RuntimeProvider>
  );
}
import { ErrorBoundary } from "./ErrorBoundary";
import type { MyrithApi } from "../shared/ipc-contracts";

const info = {
  productName: "MYRITH",
  version: "0.1.0-alpha.1",
  platform: "win32",
  arch: "x64",
  environment: "production",
  runtime: { electron: "45.3.1", chromium: "155.0.0", node: "24.0.0" },
} as const;
const health = {
  component: "desktopRuntime",
  status: "ready",
  checkedAt: "2026-11-12T20:00:00.000Z",
} as const;
function bridge(): MyrithApi {
  return {
    app: {
      getInfo: vi.fn(async () => ({ ok: true as const, data: info })),
      getHealth: vi.fn(async () => ({ ok: true as const, data: health })),
    },
    links: { open: vi.fn(async () => ({ ok: true as const, data: null })) },
  };
}
function expose(value: MyrithApi | undefined) {
  Object.defineProperty(window, "myrith", { configurable: true, value });
}
afterEach(() => {
  cleanup();
  expose(undefined);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("desktop foundation", () => {
  it("shows an honest connection check until both runtime replies arrive", async () => {
    const api = bridge();
    let finish!: (
      value: Awaited<ReturnType<MyrithApi["app"]["getHealth"]>>,
    ) => void;
    vi.mocked(api.app.getHealth).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    expose(api);
    render(<App />);
    expect(screen.getByText("Checking runtime connection")).toBeTruthy();
    expect(screen.queryByText("Runtime connected")).toBeNull();
    finish({ ok: true, data: health });
    expect(await screen.findByText("Runtime connected")).toBeTruthy();
    expect(screen.getByText("0.1.0-alpha.1")).toBeTruthy();
    expect(screen.getByText("Windows · x64")).toBeTruthy();
  });

  it("explains missing preload and allows recovery when the bridge becomes available", async () => {
    expose(undefined);
    render(<App />);
    expect(
      await screen.findByText("Desktop connection unavailable"),
    ).toBeTruthy();
    expect(screen.queryByText("0.1.0-alpha.1")).toBeNull();
    expose(bridge());
    fireEvent.click(screen.getByRole("button", { name: "Retry connection" }));
    expect(await screen.findByText("Runtime connected")).toBeTruthy();
  });

  it("normalizes rejected IPC without displaying internal errors, then retries", async () => {
    const api = bridge();
    vi.mocked(api.app.getInfo).mockRejectedValueOnce(
      new Error("C:\\private\\secret-token"),
    );
    expose(api);
    render(<App />);
    expect(await screen.findByText("Runtime check interrupted")).toBeTruthy();
    expect(screen.queryByText(/secret-token/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry connection" }));
    expect(await screen.findByText("Runtime connected")).toBeTruthy();
  });

  it.each([
    { ok: true, data: { ...info, version: 123 } },
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "sensitive implementation detail",
        retryable: true,
      },
    },
  ])(
    "does not claim a healthy connection for an invalid or failed reply",
    async (reply) => {
      const api = bridge();
      vi.mocked(api.app.getInfo).mockResolvedValue(reply as never);
      expose(api);
      render(<App />);
      expect(await screen.findByText("Runtime check interrupted")).toBeTruthy();
      expect(screen.queryByText("Runtime connected")).toBeNull();
      expect(screen.queryByText("sensitive implementation detail")).toBeNull();
    },
  );

  it("rechecks the live runtime and opens only named external destinations", async () => {
    const api = bridge();
    expose(api);
    render(<App />);
    await screen.findByText("Runtime connected");
    fireEvent.click(screen.getByRole("button", { name: "Recheck runtime" }));
    await screen.findByText("Runtime connected");
    expect(api.app.getHealth).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "MYRITH website" }));
    await waitFor(() => expect(api.links.open).toHaveBeenCalledWith("website"));
    vi.mocked(api.links.open).mockRejectedValueOnce(
      new Error("private detail"),
    );
    fireEvent.click(screen.getByRole("button", { name: "GitHub repository" }));
    expect(
      await screen.findByText(
        "The link could not be opened. Please try again.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("private detail")).toBeNull();
  });

  it("makes a stalled connection recoverable instead of leaving loading forever", async () => {
    vi.useFakeTimers();
    const api = bridge();
    vi.mocked(api.app.getHealth).mockImplementationOnce(
      () => new Promise(() => undefined),
    );
    expose(api);
    render(<App />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    expect(screen.getByText("Runtime check interrupted")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry connection" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText("Runtime connected")).toBeTruthy();
  });

  it("rejects malformed health rather than implying the runtime is connected", async () => {
    const api = bridge();
    vi.mocked(api.app.getHealth).mockResolvedValue({
      ok: true,
      data: { ...health, checkedAt: "yesterday" },
    });
    expose(api);
    render(<App />);
    expect(await screen.findByText("Runtime check interrupted")).toBeTruthy();
    expect(screen.queryByText("Runtime connected")).toBeNull();
  });
});

describe("renderer recovery", () => {
  it("catches a real rendering failure and retries its children without leaking the error", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let shouldThrow = true;
    function Unstable() {
      if (shouldThrow) throw new Error("private renderer stack");
      return <p>Recovered workspace</p>;
    }
    render(
      <ErrorBoundary>
        <Unstable />
      </ErrorBoundary>,
    );
    expect(screen.getByText("Let’s get you back.")).toBeTruthy();
    expect(screen.queryByText("private renderer stack")).toBeNull();
    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("Recovered workspace")).toBeTruthy();
  });
});
