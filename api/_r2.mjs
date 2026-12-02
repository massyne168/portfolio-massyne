/* MASSYNE — Cloudflare R2 helpers for the maintenance state object.

   The Studio toggle has to survive redeploys and take effect without a new
   build, so the state lives in the project's existing R2 bucket instead of an
   environment variable. The middleware reads it from the public bucket URL;
   this module is the only writer, and it is reachable solely through the
   admin-authenticated /api/maintenance-state endpoint.

   Signing mirrors the presigned PUT used by api/studio-r2-upload.mjs so both
   writers follow exactly the same, already working path. */

import { createHash, createHmac } from "node:crypto";
import { STATE_KEY } from "../maintenance.js";

export const STATE_OBJECT_KEY = STATE_KEY;
export const STATE_PUBLIC_CACHE_SECONDS = 0;

function awsEncode(value) {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, char =>
    "%" + char.charCodeAt(0).toString(16).toUpperCase()
  );
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key, value, encoding) {
  return createHmac("sha256", key).update(value).digest(encoding);
}

function signingKey(secret, date) {
  const dateKey = hmac("AWS4" + secret, date);
  const regionKey = hmac(dateKey, "auto");
  const serviceKey = hmac(regionKey, "s3");
  return hmac(serviceKey, "aws4_request");
}

export function r2Config(env) {
  const source = env || process.env || {};
  const accountId = String(source.MASSYNE_R2_ACCOUNT_ID || "").trim();
  const accessKeyId = String(source.MASSYNE_R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(source.MASSYNE_R2_SECRET_ACCESS_KEY || "").trim();
  const bucket = String(source.MASSYNE_R2_BUCKET || "").trim();
  const publicUrl = String(source.MASSYNE_R2_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    publicUrl,
    configured: Boolean(accountId && accessKeyId && secretAccessKey && bucket && publicUrl)
  };
}

/* Short-lived signed PUT URL — the payload itself stays unsigned, which keeps
   the request verifiable for any JSON body size we write. */
export function presignedStatePutUrl(config, contentType, expiresSeconds = 120) {
  const host = config.accountId + ".r2.cloudflarestorage.com";
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const scope = date + "/auto/s3/aws4_request";
  const credential = config.accessKeyId + "/" + scope;
  const canonicalUri = "/" + awsEncode(config.bucket) + "/" + STATE_OBJECT_KEY.split("/").map(awsEncode).join("/");
  const query = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", credential],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expiresSeconds)],
    ["X-Amz-SignedHeaders", "content-type;host"]
  ]
    .map(([name, value]) => [awsEncode(name), awsEncode(value)])
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, value]) => name + "=" + value)
    .join("&");
  const canonicalHeaders = "content-type:" + contentType.trim() + "\nhost:" + host + "\n";
  const canonicalRequest = ["PUT", canonicalUri, query, canonicalHeaders, "content-type;host", "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const signature = hmac(signingKey(config.secretAccessKey, date), stringToSign, "hex");
  return "https://" + host + canonicalUri + "?" + query + "&X-Amz-Signature=" + signature;
}

export function stateObjectUrl(config, stamp) {
  if (!config.publicUrl) return "";
  return config.publicUrl + "/" + STATE_OBJECT_KEY + (stamp ? "?ts=" + stamp : "");
}

/* Reads the published state. Returns { valid:false } when the object is absent
   or unreadable so callers can fall back to the environment default. */
export async function readStateObject(config, fetchImpl) {
  const doFetch = fetchImpl || fetch;
  const url = stateObjectUrl(config, Date.now());
  if (!url) return { valid: false, reason: "not-configured" };
  try {
    const response = await doFetch(url, {
      headers: { "cache-control": "no-cache", pragma: "no-cache" },
      cache: "no-store"
    });
    if (response.status === 404) return { valid: false, reason: "missing" };
    if (!response.ok) return { valid: false, reason: "http-" + response.status };
    const text = await response.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (_) {
      return { valid: false, reason: "invalid-json" };
    }
    if (!parsed || typeof parsed !== "object" || typeof parsed.maintenance !== "boolean") {
      return { valid: false, reason: "invalid-shape" };
    }
    return { valid: true, state: parsed };
  } catch (error) {
    return { valid: false, reason: "network", error: String(error && error.message ? error.message : error) };
  }
}

export async function writeStateObject(config, state, fetchImpl) {
  const doFetch = fetchImpl || fetch;
  if (!config.configured) {
    const error = new Error("Cloudflare R2 is not configured, so the maintenance state cannot be stored.");
    error.code = "NOT_CONFIGURED";
    throw error;
  }
  const contentType = "application/json";
  const url = presignedStatePutUrl(config, contentType);
  const response = await doFetch(url, {
    method: "PUT",
    headers: { "content-type": contentType, "cache-control": "no-store" },
    body: JSON.stringify(state)
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    const error = new Error("R2 rejected the maintenance state write (" + response.status + ").");
    error.code = "WRITE_FAILED";
    error.detail = detail.slice(0, 300);
    throw error;
  }
  return state;
}
