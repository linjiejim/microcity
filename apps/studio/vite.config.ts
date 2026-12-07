import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Cloudflare Web Analytics：CF_WEB_ANALYTICS（"domain=token"，多个用逗号连）是仓库变量，只有部署构建读它，
// fork、本地和 PR 构建都不带 beacon。token 本来就公开在每个页面里，所以用变量不用 secret。只在那个域名和它的子域名上加载。
// apps/landing/vite.config.ts 里是同一份，改的话两边一起改。
function cfWebAnalytics(spec = process.env.CF_WEB_ANALYTICS?.trim()): Plugin {
  const sites: Record<string, string> = {}
  for (const entry of spec ? spec.split(",") : []) {
    const [domain = "", token = ""] = entry.trim().split("=")
    if (!/^[a-z0-9.-]+$/.test(domain) || !/^[0-9a-f]{32}$/.test(token)) throw new Error(`CF_WEB_ANALYTICS: bad entry "${entry}"`)
    sites[domain] = token
  }
  const loader = `(function(m,h){for(var d in m)if(h===d||h.endsWith("."+d)){var s=document.createElement("script");s.defer=true;s.src="https://static.cloudflareinsights.com/beacon.min.js";s.setAttribute("data-cf-beacon",JSON.stringify({token:m[d]}));document.head.appendChild(s);return}})(${JSON.stringify(sites)},location.hostname)`
  return {
    name: "cf-web-analytics",
    apply: "build",
    transformIndexHtml: () => (Object.keys(sites).length ? [{ tag: "script", children: loader, injectTo: "head" }] : []),
  }
}

// 纯静态应用（D69）：没有服务端，也没有代理
export default defineConfig({
  // 上线时挂在 /app/ 下（D100）：MICROCITY_STUDIO_BASE=/app/
  base: process.env.MICROCITY_STUDIO_BASE ?? '/',
  plugins: [react(), cfWebAnalytics()],
  server: {
    port: Number(process.env.MICROCITY_STUDIO_PORT ?? 5320),
    strictPort: true,
    host: '127.0.0.1',
  },
  preview: { port: Number(process.env.MICROCITY_STUDIO_PORT ?? 5320) },
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 2000 },
});
