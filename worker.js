const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, Content-Type, Accept",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type"
};

function toProxyPath(targetUrl) {
  return "/proxy?url=" + encodeURIComponent(targetUrl);
}

function rewriteM3u8(text, baseUrl) {
  return text.split(/\r?\n/).map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    if (trimmed.startsWith("#")) {
      return line.replace(/URI="([^"]+)"/gi, (_m, uri) => {
        try { return `URI="${toProxyPath(new URL(uri, baseUrl).href)}"`; }
        catch (_e) { return _m; }
      });
    }
    try { return toProxyPath(new URL(trimmed, baseUrl).href); }
    catch (_e) { return line; }
  }).join("\n");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (p === "/api/health" || p === "/api/veer_proxy_ping") {
      return new Response(JSON.stringify({ ok: true, engine: "cloudflare-worker-v37" }), {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" }
      });
    }

    if (p === "/api/prime" || p === "/api/prime_mp4") {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" }
      });
    }

    if (p === "/veer_warm_frame" || p === "/frame_player") {
      const assetRes = await env.ASSETS.fetch(
        new Request(new URL("/veer_warm_frame.html", url.origin).toString(), { method: "GET" })
      );
      const headers = new Headers(assetRes.headers);
      headers.set("Content-Type", "text/html; charset=utf-8");
      headers.set("Cache-Control", "no-store");
      return new Response(assetRes.body, { status: assetRes.status, headers });
    }

    if (p === "/proxy") {
      const target = (url.searchParams.get("url") || "").trim();
      if (!/^https?:\/\//i.test(target)) {
        return new Response("Invalid url parameter", { status: 400, headers: CORS_HEADERS });
      }

      const reqHeaders = new Headers();
      reqHeaders.set(
        "User-Agent",
        "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
      );
      reqHeaders.set("Accept", "*/*");
      const rangeHdr = request.headers.get("Range");
      if (rangeHdr) reqHeaders.set("Range", rangeHdr);

      try {
        const upstream = await fetch(target, {
          method: request.method === "HEAD" ? "HEAD" : "GET",
          headers: reqHeaders,
          redirect: "follow"
        });
        const finalUrl = upstream.url || target;
        const ct = upstream.headers.get("Content-Type") || "";
        const isM3u8 = /\.m3u8(\?|$|#)/i.test(finalUrl) || /mpegurl/i.test(ct);

        if (isM3u8 && request.method !== "HEAD") {
          const rewritten = rewriteM3u8(await upstream.text(), finalUrl);
          return new Response(rewritten, {
            status: upstream.status,
            headers: {
              ...CORS_HEADERS,
              "Content-Type": "application/vnd.apple.mpegurl; charset=utf-8",
              "Cache-Control": "no-store"
            }
          });
        }

        const outHeaders = new Headers(CORS_HEADERS);
        const lowUrl = finalUrl.toLowerCase();
        const isMp4OrHranker = lowUrl.includes(".mp4") || lowUrl.includes("hranker.com");
        let finalCt = ct || (isMp4OrHranker ? "video/mp4" : "application/octet-stream");
        if (isMp4OrHranker && finalCt.toLowerCase().includes("octet-stream")) finalCt = "video/mp4";
        outHeaders.set("Content-Type", finalCt);
        if (isMp4OrHranker) outHeaders.set("Content-Disposition", "inline");

        for (const hName of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
          const hv = upstream.headers.get(hName);
          if (hv) outHeaders.set(hName, hv);
        }
        if (!outHeaders.has("Accept-Ranges") && isMp4OrHranker) {
          outHeaders.set("Accept-Ranges", "bytes");
        }

        return new Response(request.method === "HEAD" ? null : upstream.body, {
          status: upstream.status,
          headers: outHeaders
        });
      } catch (err) {
        return new Response("Upstream fetch error: " + String(err), {
          status: 502,
          headers: CORS_HEADERS
        });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
