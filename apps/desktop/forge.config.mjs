import { VitePlugin } from "@electron-forge/plugin-vite";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { AutoUnpackNativesPlugin } from "@electron-forge/plugin-auto-unpack-natives";
import { MakerZIP } from "@electron-forge/maker-zip";
import { FuseVersion, FuseV1Options } from "@electron/fuses";
import { resolve } from "node:path";
import {copyNativeRuntime} from "./tools/native-dependencies.mjs";
export default {
  packagerConfig: {
    name: "MYRITH",
    executableName: "MYRITH",
    appBundleId: "io.github.rachit2216.myrith",
    appCopyright: "Copyright 2026 Rachit Shrivastava",
    icon: resolve("assets/icons/myrith.ico"),
    asar: {unpack:"**/*.node"},
    afterCopy:[({buildPath,platform,arch})=>copyNativeRuntime(buildPath,platform,arch)],
    prune: false,
    ignore: (file) => {
      if (!file) return false;
      const p = file.replaceAll("\\", "/");
      return !["/package.json", "/.vite", "/assets"].some(
        (prefix) => p === prefix || p.startsWith(prefix + "/"),
      );
    },
    win32metadata: {
      CompanyName: "Rachit Shrivastava",
      ProductName: "MYRITH",
      FileDescription: "MYRITH Desktop",
      OriginalFilename: "MYRITH.exe",
    },
  },
  rebuildConfig: {},
  makers: [new MakerZIP({}, ["win32"])],
  // Forge 8.0.1 watches main in a subprocess without forwarding hotRestart.
  // Restart `npm run dev:desktop` after main/config changes; preload reloads automatically.
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: "src/main/index.ts",
          config: "vite.main.config.ts",
          target: "main",
        },
        {
          entry: "src/preload/index.ts",
          config: "vite.preload.config.ts",
          target: "preload",
        },
      ],
      renderer: [{ name: "main_window", config: "vite.renderer.config.ts" }],
      concurrent: false,
      hotRestart: false,
    }),
    new AutoUnpackNativesPlugin({}),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
      [FuseV1Options.GrantFileProtocolExtraPrivileges]: false,
    }),
  ],
};
