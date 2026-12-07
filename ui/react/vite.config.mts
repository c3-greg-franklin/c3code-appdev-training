/*
 * Copyright 2009-2025 C3 AI (www.c3.ai). All Rights Reserved.
 * Confidential and Proprietary C3 Materials.
 * This material, including without limitation any software, is the confidential trade secret and proprietary
 * information of C3 and its licensors. Reproduction, use and/or distribution of this material in any form is
 * strictly prohibited except as set forth in a written license agreement with C3 and/or its authorized distributors.
 * This material may be covered by one or more patents or pending patent applications.
 */

import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import * as path from "path";
import eslint from "vite-plugin-eslint2";
import tailwindcss from "@tailwindcss/vite";
import * as fs from "fs";
import { makeAtAliasFallback, makeForeignBareDepResolver, makePinSingletons, SINGLETON_LIBS } from "./viteShared";

// Embedded Agentix chat (`@c3/agentix-client-ui`, vendored at ../agentix-chat-ui). Wiring copied from the
// embed-agentix-chat kit's vite.config.mts: `@/…` resolves [this app's src, then the chat library's src];
// SINGLETON_LIBS (react, react-router, react-query, i18next, …) are pinned to this app's single physical copy;
// bare deps imported from the library tree resolve through this app's node_modules.
const APP_SRC = path.resolve(__dirname, "./src");
const CLIENT_SRC = path.resolve(__dirname, "../agentix-chat-ui/src");
const PKG_NM = path.resolve(__dirname, "node_modules");
const CLIENT_NM = path.resolve(__dirname, "../agentix-chat-ui/node_modules");

// If another dep out-hoists react-router@7's cookie@1.x, npm nests react-router's own copy; alias the bare
// `cookie` specifier onto it and optimize that instead (see the kit's vite.config.mts).
const RR_NESTED_COOKIE = path.resolve(PKG_NM, "react-router/node_modules/cookie");
const cookieHoistCollision = fs.existsSync(RR_NESTED_COOKIE);

// Browsers send a more-specific same-name cookie before its parent-path cookie.
// Forward only the parent c3auth value so an invalid uiservice cookie cannot
// shadow the refreshed environment cookie.
function preferParentC3AuthCookie(cookieHeader: string): string {
  const cookies = cookieHeader.split(";").map((cookie) => cookie.trim());
  const c3authCookies = cookies.filter((cookie) => cookie.startsWith("c3auth="));
  if (c3authCookies.length <= 1) {
    return cookieHeader;
  }

  return [
    ...cookies.filter((cookie) => cookie && !cookie.startsWith("c3auth=")),
    c3authCookies[c3authCookies.length - 1],
  ].join("; ");
}

// Helper to create proxy config that forwards per-user auth from the incoming request.
// Falls back to a static token (VITE_C3_AUTH_TOKEN) for local development outside the container.
function createProxyConfig(target: string, fallbackToken?: string) {
  return {
    target,
    changeOrigin: true,
    configure: (proxy: any, _options: any) => {
      proxy.on("proxyReq", (proxyReq: any, req: any, _res: any) => {
        const incomingAuth = req.headers['authorization'];
        const incomingCookie = req.headers['cookie'];
        if (incomingAuth) {
          proxyReq.setHeader("Authorization", incomingAuth);
        } else if (incomingCookie) {
          proxyReq.setHeader("Cookie", preferParentC3AuthCookie(incomingCookie));
        } else if (fallbackToken) {
          proxyReq.setHeader("Authorization", `c3auth=${fallbackToken}`);
        }
      });
    },
  };
}

// ===== Vite Config =====
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const port = parseInt(env.VITE_DEV_SERVER_PORT || '9000', 10);
  const pkgName = env.VITE_C3_PKG;
  const authAuth = env.VITE_C3_AUTH_TOKEN;
  const appUrl = `${env.VITE_C3_BASE_URL}/${env.VITE_C3_ENV}/${env.VITE_C3_APP}/`;
  const base = command === 'serve' ? `/${env.VITE_C3_ENV}/${env.VITE_C3_APP}/uiservice/` : './';

  if (!pkgName) {
    throw new Error('VITE_C3_PKG is not set');
  }

  if (command === 'build' && mode === 'production' && env.VITE_C3_AUTH_TOKEN) {
    throw new Error('❌ BUILD FAILED: VITE_C3_AUTH_TOKEN must not be set in production builds.');
  }

  return {
    plugins: [
      makeAtAliasFallback('nexuspkg-at-alias-fallback', [APP_SRC, CLIENT_SRC]),
      makePinSingletons('nexuspkg-pin-singletons', PKG_NM, [CLIENT_NM]),
      makeForeignBareDepResolver('nexuspkg-foreign-bare-deps', [CLIENT_SRC], [path.join(APP_SRC, 'main.tsx')]),
      tailwindcss(),
      react(),
      // Single eslint2 instance with valid options
      eslint({
        lintOnStart: true,
        cache: false,
        include: ["src/**/*.{ts,tsx,js,jsx}"],
        // Exclude tests and build artifacts from dev-time linting to prevent Vite startup failures
        exclude: [
          "node_modules/**",
          "dist/**",
          "build/**",
          "coverage/**",
          "assets/**",
          "src/**/__tests__/**",
          "src/**/*.test.{ts,tsx,js,jsx}",
        ]
      }),
    ],
    resolve: {
      // `@/…` is resolved by makeAtAliasFallback above (app src first, then the chat library's src).
      alias: [
        { find: /^@c3\/agentix-client-ui$/, replacement: path.join(CLIENT_SRC, 'index.ts') },
        { find: /^@c3\/agentix-client-ui\/(.*)$/, replacement: `${CLIENT_SRC}/$1` },
        ...(cookieHoistCollision ? [{ find: /^cookie$/, replacement: RR_NESTED_COOKIE }] : []),
        ...SINGLETON_LIBS.map((lib) => ({ find: lib, replacement: path.join(PKG_NM, lib) })),
      ],
      dedupe: SINGLETON_LIBS,
    },
    // Dep-optimizer escapes from the embed kit: react-router is exports-only and sonner's inlined CSS breaks
    // esbuild, so both are excluded; react-router's CJS deps cookie / set-cookie-parser are force-optimized.
    optimizeDeps: {
      exclude: ['react-router', 'sonner'],
      include: cookieHoistCollision
        ? ['cookie', 'react-router > set-cookie-parser']
        : ['react-router > cookie', 'react-router > set-cookie-parser'],
    },
    server: {
      host: true,
      allowedHosts: true,
      port: port,
      strictPort: true,
      fs: {
        // The vendored chat library is a sibling of this Vite root; allow serving its source and fonts.
        allow: ['.', path.resolve(__dirname, '../agentix-chat-ui')],
      },
      proxy: {
        "^/api": createProxyConfig(appUrl, authAuth),
        "^/remote": createProxyConfig(appUrl, authAuth),
        "^/thirdparty": createProxyConfig(appUrl, authAuth),
        "^/typesys": createProxyConfig(appUrl, authAuth)
      },
    },
    base: base,
    build: {
      outDir: `../content/${pkgName}`,
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          assetFileNames: "assets/[name][extname]",
          chunkFileNames: "assets/[name].js",
          entryFileNames: "assets/[name].js",
        },
        onwarn: (warning, warn) => {
          if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
          warn(warning);
        },
      },
    },
  };
});
