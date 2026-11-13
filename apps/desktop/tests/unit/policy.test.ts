import { describe, expect, it } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  allowedExternalUrl,
  contentSecurityPolicy,
  isTrustedDocument,
  isTrustedSender,
  runtimeEnvironment,
  shouldAllowNetwork,
} from "../../src/main/policy";
import {
  collectAssetAllowlist,
  createAssetHandler,
  resolveAssetRequest,
} from "../../src/main/asset-protocol";

describe("document and sender boundaries", () => {
  it("only uses development URLs when unpackaged and exactly configured loopback", () => {
    expect(runtimeEnvironment(true, "http://127.0.0.1:5173")).toBe(
      "production",
    );
    expect(runtimeEnvironment(false, "")).toBe("production");
    expect(runtimeEnvironment(false, "http://127.0.0.1:5173")).toBe(
      "development",
    );
    expect(() => runtimeEnvironment(false, "https://evil.example")).toThrow();
  });
  it("trusts only a canonical document and its hash route", () => {
    for (const url of ["myrith://app/index.html", "myrith://app/index.html#/"])
      expect(isTrustedDocument(url, "")).toBe(true);
    for (const url of [
      "myrith://evil/index.html",
      "myrith://app/index.html?x",
      "myrith://app/other.html",
      "https://evil.example",
      "myrith://user@app/index.html",
      "myrith://app:42/index.html",
    ])
      expect(isTrustedDocument(url, "")).toBe(false);
    expect(
      isTrustedDocument("http://127.0.0.1:5173/#/", "http://127.0.0.1:5173"),
    ).toBe(true);
    expect(
      isTrustedDocument("http://127.0.0.1:5173/other", "http://127.0.0.1:5173"),
    ).toBe(false);
    expect(isTrustedDocument("http://127.0.0.1:5173/", "")).toBe(false);
  });
  it("binds the exact sender object and exact live top-level frame", () => {
    const frame = { url: "myrith://app/index.html#/" };
    const contents = { mainFrame: frame, isDestroyed: () => false };
    expect(
      isTrustedSender({ sender: contents, senderFrame: frame }, contents, ""),
    ).toBe(true);
    expect(
      isTrustedSender(
        { sender: { ...contents }, senderFrame: frame },
        contents,
        "",
      ),
    ).toBe(false);
    expect(
      isTrustedSender(
        { sender: contents, senderFrame: { ...frame } },
        contents,
        "",
      ),
    ).toBe(false);
    expect(
      isTrustedSender({ sender: contents, senderFrame: null }, contents, ""),
    ).toBe(false);
    frame.url = "https://evil.example";
    expect(
      isTrustedSender({ sender: contents, senderFrame: frame }, contents, ""),
    ).toBe(false);
  });
});

describe("network and external destinations", () => {
  it("resolves only named exact HTTPS destinations", () => {
    expect(allowedExternalUrl("website")).toBe("https://myrith.vercel.app/");
    expect(allowedExternalUrl("repository")).toBe(
      "https://github.com/Rachit-2216/Myrith",
    );
    for (const value of [
      "toString",
      "__proto__",
      "https://myrith.vercel.app/evil",
      "file:///a",
    ])
      expect(allowedExternalUrl(value)).toBe(null);
  });
  it("denies all production network requests and scopes dev requests to the fixed loopback origin", () => {
    for (const url of [
      "https://example.com",
      "http://127.0.0.1:5173/",
      "ws://127.0.0.1:5173/",
    ])
      expect(shouldAllowNetwork(url, "")).toBe(false);
    expect(shouldAllowNetwork("myrith://app/assets/app.js", "")).toBe(true);
    expect(
      shouldAllowNetwork(
        "http://127.0.0.1:5173/src/main.tsx",
        "http://127.0.0.1:5173",
      ),
    ).toBe(true);
    expect(
      shouldAllowNetwork("ws://127.0.0.1:5173/", "http://127.0.0.1:5173"),
    ).toBe(true);
    expect(
      shouldAllowNetwork("http://localhost:5173/", "http://127.0.0.1:5173"),
    ).toBe(false);
    expect(
      shouldAllowNetwork("https://example.com", "http://127.0.0.1:5173"),
    ).toBe(false);
  });
  it("ships no production inline/eval/remote allowances", () => {
    const csp = contentSecurityPolicy("");
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|http:|https:|ws:/);
    expect(csp).toContain("frame-src 'none'");
    expect(contentSecurityPolicy("http://127.0.0.1:5173")).toContain(
      "ws://127.0.0.1:5173",
    );
    expect(contentSecurityPolicy("http://127.0.0.1:5173")).toContain(
      "'nonce-myrith-development'",
    );
  });
});

describe("bounded static asset protocol", () => {
  const allowlist = new Set([
    "index.html",
    "assets/main-a.js",
    "assets/plex.woff2",
    "brand.svg",
  ]);
  it("serves only allowlisted files under the fixed app origin", () => {
    expect(
      resolveAssetRequest("myrith://app/index.html", "GET", allowlist),
    ).toEqual({ relativePath: "index.html", mime: "text/html; charset=utf-8" });
    expect(
      resolveAssetRequest("myrith://app/index.html#/", "GET", allowlist),
    ).toEqual({ relativePath: "index.html", mime: "text/html; charset=utf-8" });
    expect(
      resolveAssetRequest("myrith://app/assets/plex.woff2", "GET", allowlist)
        ?.mime,
    ).toBe("font/woff2");
    expect(
      resolveAssetRequest("myrith://app/assets/missing.js", "GET", allowlist),
    ).toBe(null);
    expect(
      resolveAssetRequest("myrith://app/index.html", "POST", allowlist),
    ).toBe(null);
  });
  it("rejects ambiguous and encoded traversal before URL normalization", () => {
    for (const path of [
      "/../index.html",
      "/%2e%2e/index.html",
      "/assets/%2e%2e/index.html",
      "/assets/%252e%252e/index.html",
      "/assets%2fmain-a.js",
      "/assets\\main-a.js",
      "//index.html",
      "/index.html?x",
      "/index.html%00",
      "/%69ndex.html",
    ]) {
      expect(
        resolveAssetRequest(`myrith://app${path}`, "GET", allowlist),
        path,
      ).toBe(null);
      expect(
        resolveAssetRequest(`myrith://app${path}#/`, "GET", allowlist),
        `${path} with a hash route`,
      ).toBe(null);
    }
    expect(
      resolveAssetRequest("myrith://evil/index.html", "GET", allowlist),
    ).toBe(null);
    expect(
      resolveAssetRequest("myrith://evil/index.html#/", "GET", allowlist),
    ).toBe(null);
    expect(
      resolveAssetRequest("myrith://user@app/index.html", "GET", allowlist),
    ).toBe(null);
  });
  it("reads offline assets with browser-enforced headers, excludes source maps and does not fall back to HTML", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "myrith-protocol-"));
    try {
      await mkdir(path.join(root, "assets"));
      await writeFile(path.join(root, "index.html"), "<main>MYRITH</main>");
      await writeFile(
        path.join(root, "assets", "main-a.js"),
        "export const ready = true;",
      );
      await writeFile(
        path.join(root, "assets", "main-a.js.map"),
        "SOURCE_CONTENT",
      );
      await writeFile(path.join(root, "other.html"), "UNTRUSTED_DOCUMENT");
      const assets = await collectAssetAllowlist(root);
      const codes: string[] = [];
      const serve = createAssetHandler(root, assets, (code) =>
        codes.push(code),
      );
      const document = await serve(new Request("myrith://app/index.html"));
      expect(await document.text()).toBe("<main>MYRITH</main>");
      const hashRouteRequest = new Request("myrith://app/index.html#/");
      expect(hashRouteRequest.url).toBe("myrith://app/index.html#/");
      const hashRouteDocument = await serve(hashRouteRequest);
      expect(hashRouteDocument.status).toBe(200);
      expect(await hashRouteDocument.text()).toBe("<main>MYRITH</main>");
      expect(document.headers.get("Content-Security-Policy")).toBe(
        contentSecurityPolicy(""),
      );
      expect(document.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(document.headers.get("Content-Type")).toBe(
        "text/html; charset=utf-8",
      );
      const script = await serve(new Request("myrith://app/assets/main-a.js"));
      expect(await script.text()).toContain("ready");
      expect(script.headers.get("Content-Type")).toContain("text/javascript");
      for (const relative of [
        "assets/main-a.js.map",
        "missing.js",
        "other.html",
      ])
        expect(
          (await serve(new Request(`myrith://app/${relative}`))).status,
        ).toBe(404);
      await rm(path.join(root, "assets", "main-a.js"));
      expect(
        (await serve(new Request("myrith://app/assets/main-a.js"))).status,
      ).toBe(404);
      expect(codes).toEqual(["ASSET_READ_FAILED"]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
