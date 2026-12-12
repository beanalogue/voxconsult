/* voxconsult — invite / response codec
   Everything that has to survive a copy-paste between two devices lives here:
   the invite payload carried in the URL fragment, and the response package the
   responder hands back to the requester.

   Format:  <flag>.<base64url>
     z.  deflate-raw (CompressionStream) → smallest URL
     r.  raw UTF-8 (no compression available) → same payload, longer URL

   The hash never leaves the browser (fragments are not sent to the server), so
   the whole session travels inside the link itself — no backend, no storage.

   Loaded before app.js. Also exposes a CommonJS export so the codec can be
   exercised from a test runner. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.VOX_CODEC = api;
}(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

  function bytesToB64url(bytes) {
    let out = "";
    const len = bytes.length;
    for (let i = 0; i < len; i += 3) {
      const a = bytes[i];
      const b = i + 1 < len ? bytes[i + 1] : -1;
      const c = i + 2 < len ? bytes[i + 2] : -1;
      out += B64[a >> 2];
      out += B64[((a & 3) << 4) | (b >= 0 ? b >> 4 : 0)];
      out += b >= 0 ? B64[((b & 15) << 2) | (c >= 0 ? c >> 6 : 0)] : "";
      out += c >= 0 ? B64[c & 63] : "";
    }
    return out;
  }

  function b64urlToBytes(text) {
    const s = String(text || "").replace(/=+$/, "");
    const out = new Uint8Array(Math.floor((s.length * 3) / 4));
    let p = 0;
    let buf = 0;
    let bits = 0;
    for (let i = 0; i < s.length; i += 1) {
      const v = B64.indexOf(s[i]);
      if (v < 0) throw new Error("codec:char");
      buf = (buf << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out[p++] = (buf >> bits) & 0xff;
      }
    }
    return out.subarray(0, p);
  }

  function hasCompression() {
    return typeof CompressionStream === "function" && typeof DecompressionStream === "function"
      && typeof Response === "function" && typeof Blob === "function";
  }

  async function deflate(bytes) {
    if (!hasCompression()) return null;
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function inflate(bytes) {
    if (!hasCompression()) return null;
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /* pack an object into a URL-safe token. Long documents stay well inside the
     practical fragment limit (a 6-question briefing lands around 1.5–3 KB). */
  async function pack(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    const z = await deflate(bytes);
    if (z && z.length) return "z." + bytesToB64url(z);
    return "r." + bytesToB64url(bytes);
  }

  async function unpack(token) {
    const s = String(token == null ? "" : token).trim();
    const m = /^([zr])\.([A-Za-z0-9_-]+)$/.exec(s);
    if (!m) throw new Error("codec:format");
    const bytes = b64urlToBytes(m[2]);
    if (m[1] === "z") {
      const raw = await inflate(bytes);
      if (!raw) throw new Error("codec:unsupported");
      return JSON.parse(new TextDecoder().decode(raw));
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  /* PIN verification: only a salted hash travels inside the invite link, so a
     forwarded link does not spell out the PIN in plain text. */
  async function sha256Hex(text) {
    const s = String(text == null ? "" : text);
    if (!(root.crypto && root.crypto.subtle)) throw new Error("codec:nocrypto");
    const buf = await root.crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  }

  function randomHex(bytes) {
    const b = new Uint8Array(bytes || 8);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(b);
    else for (let i = 0; i < b.length; i += 1) b[i] = Math.floor(Math.random() * 256);
    return Array.from(b).map(x => x.toString(16).padStart(2, "0")).join("");
  }

  return { pack, unpack, sha256Hex, randomHex, bytesToB64url, b64urlToBytes, hasCompression };
}));
