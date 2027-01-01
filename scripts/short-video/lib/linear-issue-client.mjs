/**
 * Minimal Linear MCP client for short-video automation (2027-01-01).
 *
 * The repo migrated issue tracking from GitHub Issues to Linear on 2026-12-27
 * (team `inside-china-ai`, key `ICA`); GitHub Issues is closed. Trend
 * source-degradation sync therefore talks to Linear's MCP endpoint instead of
 * shelling out to `gh issue ...`.
 *
 * Auth comes from the local mcp-remote OAuth cache
 * (`~/.mcp-auth/mcp-remote-v1/*_tokens.json` + `*_client_info.json`), which the
 * Linear MCP connector also uses. Tokens are refreshed through the issuer's
 * OAuth metadata when they are within 60s of expiry. No token is ever logged.
 */
import {
  chmodSync,
  closeSync,
  existsSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const LINEAR_TEAM_KEY = "ICA";
export const LINEAR_ISSUE_LABELS = ["Bug", "needs-triage"];

const LINEAR_ISSUER = "https://mcp.linear.app";
const DEFAULT_MCP_URL = "https://mcp.linear.app/mcp";
const DEFAULT_AUTH_DIR = join(homedir(), ".mcp-auth", "mcp-remote-v1");
const REQUEST_TIMEOUT_MS = 30_000;
const TOKEN_REFRESH_SKEW_MS = 60_000;
const TOKEN_LOCK_TIMEOUT_MS = 10_000;
const TOKEN_LOCK_STALE_MS = 30_000;
const TOKEN_LOCK_POLL_MS = 100;
const CLOSED_STATUS_TYPES = new Set(["completed", "canceled", "duplicate"]);
const persistedTokenFallback = new Map();

/** Parse a JSON-RPC response from either JSON or MCP SSE (`data: ...`). */
export function parseMcpResponseBody(raw, contentType = "") {
  const text = String(raw ?? "");
  const messages = [];
  if (contentType.includes("text/event-stream") || /^(?:event|data):/m.test(text)) {
    for (const event of text.split(/\r?\n\r?\n/)) {
      const data = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).replace(/^ /, ""));
      if (data.length === 0) continue;
      const joined = data.join("\n").trim();
      if (!joined) continue;
      try {
        messages.push(JSON.parse(joined));
        continue;
      } catch {
        // Fall back to per-line payloads for servers that omit the blank line.
      }
      if (data.length > 1) {
        for (const line of data) {
          const payload = line.trim();
          if (!payload) continue;
          try {
            messages.push(JSON.parse(payload));
          } catch {
            // Ignore non-JSON SSE keepalives.
          }
        }
      }
    }
  }
  if (messages.length === 0) {
    try {
      messages.push(JSON.parse(text));
    } catch {
      throw new Error(`Linear MCP returned non-JSON response: ${text.slice(0, 160)}`);
    }
  }
  const response = [...messages]
    .reverse()
    .find((msg) => msg && typeof msg === "object" && ("result" in msg || "error" in msg));
  if (!response) {
    throw new Error(`Linear MCP response had no JSON-RPC result: ${text.slice(0, 160)}`);
  }
  if (response.error) {
    throw new Error(
      `Linear MCP error ${response.error.code ?? ""}: ${response.error.message ?? JSON.stringify(response.error)}`,
    );
  }
  return response.result;
}

function findLinearAuth(dir) {
  if (!existsSync(dir)) {
    throw new Error(`Linear MCP auth cache not found: ${dir}`);
  }
  for (const name of readdirSync(dir).filter((n) => n.endsWith("_tokens.json"))) {
    const tokenPath = join(dir, name);
    const clientPath = join(dir, name.replace(/_tokens\.json$/, "_client_info.json"));
    try {
      const client = existsSync(clientPath) ? JSON.parse(readFileSync(clientPath, "utf8")) : null;
      if (client?.issuer !== LINEAR_ISSUER) continue;
      const tokens = JSON.parse(readFileSync(tokenPath, "utf8"));
      if (tokens?.access_token) return { tokenPath, client, tokens };
    } catch {
      // Try the next cached server entry.
    }
  }
  throw new Error(
    "No Linear MCP OAuth token found in ~/.mcp-auth/mcp-remote-v1 (issuer https://mcp.linear.app); run the Linear connector authorization first",
  );
}

function writePrivateJsonAtomic(filePath, value) {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    writeFileSync(tmpPath, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
    chmodSync(tmpPath, 0o600);
    renameSync(tmpPath, filePath);
  } catch (error) {
    try {
      unlinkSync(tmpPath);
    } catch {
      // Temp file may never have been created.
    }
    throw error;
  }
}

async function acquireRefreshLock(lockPath) {
  const deadline = Date.now() + TOKEN_LOCK_TIMEOUT_MS;
  for (;;) {
    try {
      return openSync(lockPath, "wx", 0o600);
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
      if (Date.now() >= deadline) {
        throw new Error("Timed out waiting for the Linear OAuth refresh lock");
      }
      try {
        if (Date.now() - statSync(lockPath).mtimeMs > TOKEN_LOCK_STALE_MS) {
          unlinkSync(lockPath);
          continue;
        }
      } catch {
        continue;
      }
      await new Promise((resolve) => setTimeout(resolve, TOKEN_LOCK_POLL_MS));
    }
  }
}

function tokenNeedsRefresh(tokens, nowMs) {
  const expiresAt = Number(tokens?.expires_at ?? 0);
  return (
    !tokens?.access_token ||
    (Number.isFinite(expiresAt) && expiresAt > 0 && expiresAt <= nowMs + TOKEN_REFRESH_SKEW_MS)
  );
}

/**
 * Load a valid Linear MCP access token, refreshing OAuth credentials if needed.
 * A lock file serializes refreshes across local processes, and a failed cache
 * write keeps the rotated token in memory for the rest of this process so the
 * old refresh token is not replayed.
 */
export async function loadLinearAccessToken({
  authDir = DEFAULT_AUTH_DIR,
  fetchImpl = fetch,
  nowMs = Date.now(),
  forceRefresh = false,
} = {}) {
  const initial = findLinearAuth(authDir);
  let { tokenPath, client, tokens } = initial;
  const fallback = persistedTokenFallback.get(tokenPath);
  if (fallback?.access_token && Number(fallback.expires_at ?? 0) > Number(tokens.expires_at ?? 0)) {
    tokens = fallback;
  }
  if (!forceRefresh && !tokenNeedsRefresh(tokens, nowMs)) return tokens.access_token;
  if (!tokens.refresh_token) {
    throw new Error("Linear MCP token expired and no refresh_token is cached");
  }

  const lockPath = `${tokenPath}.refresh.lock`;
  const lockFd = await acquireRefreshLock(lockPath);
  try {
    const latest = findLinearAuth(authDir);
    tokenPath = latest.tokenPath;
    client = latest.client;
    let current = latest.tokens;
    const latestFallback = persistedTokenFallback.get(tokenPath);
    if (
      latestFallback?.access_token &&
      Number(latestFallback.expires_at ?? 0) > Number(current.expires_at ?? 0)
    ) {
      current = latestFallback;
    }
    if (current.access_token !== initial.tokens.access_token && current.access_token) {
      return current.access_token;
    }
    if (!forceRefresh && !tokenNeedsRefresh(current, nowMs)) return current.access_token;
    if (!current.refresh_token) {
      throw new Error("Linear MCP token expired and no refresh_token is cached");
    }

    const metadataRes = await fetchImpl(`${LINEAR_ISSUER}/.well-known/oauth-authorization-server`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!metadataRes.ok) {
      throw new Error(`Linear OAuth metadata failed: HTTP ${metadataRes.status}`);
    }
    const metadata = await metadataRes.json();
    const tokenEndpoint = metadata.token_endpoint ?? `${LINEAR_ISSUER}/token`;
    const params = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: current.refresh_token,
    });
    if (client?.client_id) params.set("client_id", client.client_id);
    const res = await fetchImpl(tokenEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: params,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) {
      throw new Error(`Linear OAuth token refresh failed: HTTP ${res.status}`);
    }
    const refreshed = await res.json();
    if (!refreshed?.access_token) {
      throw new Error("Linear OAuth token refresh returned no access_token");
    }
    const updated = {
      ...current,
      ...refreshed,
      refresh_token: refreshed.refresh_token ?? current.refresh_token,
      expires_at: nowMs + Number(refreshed.expires_in ?? current.expires_in ?? 3600) * 1000,
    };
    persistedTokenFallback.set(tokenPath, updated);
    try {
      writePrivateJsonAtomic(tokenPath, updated);
      persistedTokenFallback.delete(tokenPath);
    } catch {
      // Keep the in-memory fallback; the next call must not replay the rotated
      // refresh token against the stale file.
    }
    return refreshed.access_token;
  } finally {
    try {
      closeSync(lockFd);
    } catch {
      // Already closed.
    }
    try {
      unlinkSync(lockPath);
    } catch {
      // Another process may have cleared a stale lock.
    }
  }
}

function normalizeIssue(issue) {
  if (!issue || typeof issue !== "object") return null;
  const id = issue.id ?? null;
  const identifier = issue.identifier ?? null;
  if (!id && !identifier) return null;
  return {
    id,
    identifier,
    ...(issue.url ? { url: issue.url } : {}),
    ...(issue.title ? { title: issue.title } : {}),
    ...(issue.status ? { status: issue.status } : {}),
    ...(issue.statusType ? { statusType: issue.statusType } : {}),
  };
}

function isOpenIssue(issue) {
  const statusType = String(issue?.statusType ?? "").toLowerCase();
  return !CLOSED_STATUS_TYPES.has(statusType);
}

/**
 * Build a Linear issue client backed by the Linear MCP Streamable HTTP endpoint.
 *
 * @param {object} [options]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {string} [options.mcpUrl]
 * @param {string} [options.authDir]
 * @param {() => number} [options.now]
 */
export function createLinearIssueClient({
  fetchImpl = fetch,
  mcpUrl = DEFAULT_MCP_URL,
  authDir = DEFAULT_AUTH_DIR,
  now = Date.now,
} = {}) {
  let nextId = 1;
  let cachedTeamId = null;

  async function callTool(name, args) {
    const send = async (token) =>
      fetchImpl(mcpUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          "MCP-Protocol-Version": "2025-03-26",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: nextId++,
          method: "tools/call",
          params: { name, arguments: args },
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    let token = await loadLinearAccessToken({ authDir, fetchImpl, nowMs: now() });
    let res = await send(token);
    if (res.status === 401) {
      token = await loadLinearAccessToken({
        authDir,
        fetchImpl,
        nowMs: now(),
        forceRefresh: true,
      });
      res = await send(token);
    }
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 160);
      throw new Error(`Linear MCP HTTP ${res.status}${detail ? `: ${detail}` : ""}`);
    }
    const raw = await res.text();
    const result = parseMcpResponseBody(raw, res.headers.get("content-type") ?? "");
    if (result?.isError) {
      const text = (result.content ?? [])
        .filter((item) => item?.type === "text" && item.text)
        .map((item) => item.text)
        .join("\n");
      throw new Error(`Linear MCP ${name} failed: ${text || "unknown error"}`);
    }
    if (result?.structuredContent !== undefined) return result.structuredContent;
    const text = (result?.content ?? [])
      .filter((item) => item?.type === "text" && item.text)
      .map((item) => item.text)
      .join("\n");
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      return { text };
    }
  }

  async function resolveTeamId() {
    if (cachedTeamId) return cachedTeamId;
    const sc = await callTool("ListTeams", {
      query: LINEAR_TEAM_KEY,
      limit: 10,
      select: { id: true, key: true, name: true },
    });
    const teams = Array.isArray(sc?.teams) ? sc.teams : [];
    const team = teams.find(
      (candidate) => String(candidate?.key ?? "").toUpperCase() === LINEAR_TEAM_KEY,
    );
    if (!team?.id) throw new Error(`Linear team ${LINEAR_TEAM_KEY} not found`);
    cachedTeamId = team.id;
    return cachedTeamId;
  }

  return {
    async findOpenIssue(token) {
      const teamId = await resolveTeamId();
      const sc = await callTool("ListIssues", {
        view: { type: "Team", teamId, facet: "all" },
        filter: { title: { $contains: `[trend] ${token}` } },
        limit: 10,
        select: {
          id: true,
          identifier: true,
          title: true,
          url: true,
          status: true,
          statusType: true,
        },
      });
      const issues = Array.isArray(sc?.issues) ? sc.issues : [];
      const prefix = `[trend] ${token}`;
      const match = issues.find(
        (issue) => String(issue.title ?? "").startsWith(prefix) && isOpenIssue(issue),
      );
      return normalizeIssue(match);
    },

    async createIssue({ title, description }) {
      const sc = await callTool("CreateIssue", {
        title,
        description,
        team: { key: LINEAR_TEAM_KEY },
        labels: LINEAR_ISSUE_LABELS.map((name) => ({ name })),
      });
      const issue = normalizeIssue(sc?.issue ?? sc);
      if (!issue?.id || !issue.identifier) {
        throw new Error("Linear CreateIssue returned no issue id/identifier");
      }
      if (!issue.url && issue.identifier) {
        const meta = await callTool("RetrieveEntities", {
          entities: [{ type: "Issue", id: issue.id }],
          selectByType: { Issue: { identifier: true, url: true, title: true } },
        });
        const entity = meta?.entities?.[0];
        if (entity?.url) issue.url = entity.url;
      }
      return issue;
    },

    async postComment(issueId, body) {
      await callTool("PostComment", {
        body,
        target: { type: "Issue", id: issueId },
      });
    },

    async isIssueOpen(issueId) {
      const sc = await callTool("RetrieveEntities", {
        entities: [{ type: "Issue", id: issueId }],
        selectByType: { Issue: { status: true, statusType: true, identifier: true } },
      });
      const issue = sc?.entities?.[0];
      if (!issue) return false;
      return isOpenIssue(issue);
    },
  };
}
