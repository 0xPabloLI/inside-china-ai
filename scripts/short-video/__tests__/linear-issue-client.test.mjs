import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  LINEAR_ISSUE_LABELS,
  LINEAR_TEAM_KEY,
  createLinearIssueClient,
  loadLinearAccessToken,
  parseMcpResponseBody,
} from "../lib/linear-issue-client.mjs";

const tempDirs = [];
function tempAuthDir({ tokens, clientInfo } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "linear-auth-"));
  tempDirs.push(dir);
  writeFileSync(
    join(dir, "test_client_info.json"),
    JSON.stringify(clientInfo ?? { issuer: "https://mcp.linear.app", client_id: "client-123" }),
  );
  writeFileSync(
    join(dir, "test_tokens.json"),
    JSON.stringify(
      tokens ?? {
        access_token: "valid-token",
        refresh_token: "refresh-1",
        expires_at: Date.now() + 3_600_000,
      },
    ),
  );
  return dir;
}
afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop(), { recursive: true, force: true });
});

function sse(result, id = 1) {
  return new Response(
    `event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id, result })}\n\n`,
    { status: 200, headers: { "content-type": "text/event-stream" } },
  );
}

describe("parseMcpResponseBody", () => {
  it("extracts the JSON-RPC result from an MCP SSE response", () => {
    const result = parseMcpResponseBody(
      'event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"structuredContent":{"issues":[]}}}\n\n',
      "text/event-stream",
    );
    expect(result).toEqual({ structuredContent: { issues: [] } });
  });

  it("parses plain JSON responses and surfaces JSON-RPC errors", () => {
    expect(parseMcpResponseBody('{"jsonrpc":"2.0","id":1,"result":{"ok":true}}')).toEqual({
      ok: true,
    });
    expect(() =>
      parseMcpResponseBody('{"jsonrpc":"2.0","id":1,"error":{"message":"boom"}}'),
    ).toThrow("boom");
  });

  it("joins multi-line SSE data fields into one JSON-RPC message", () => {
    const raw = [
      "event: message",
      'data: {"jsonrpc":"2.0","id":7,',
      'data: "result":{"structuredContent":{"ok":true}}}',
      "",
      "",
    ].join("\n");
    expect(parseMcpResponseBody(raw, "text/event-stream")).toEqual({
      structuredContent: { ok: true },
    });
  });
});

describe("loadLinearAccessToken", () => {
  it("returns a cached token without refreshing when it is still valid", async () => {
    const authDir = tempAuthDir({
      tokens: { access_token: "still-valid", expires_at: 200_000 },
    });
    const fetchImpl = async () => {
      throw new Error("should not fetch");
    };
    await expect(loadLinearAccessToken({ authDir, fetchImpl, nowMs: 100_000 })).resolves.toBe(
      "still-valid",
    );
  });

  it("refreshes an expired token and persists the rotated credentials", async () => {
    const authDir = tempAuthDir({
      tokens: {
        access_token: "old-token",
        refresh_token: "refresh-1",
        expires_in: 3600,
        expires_at: 1_000,
      },
    });
    const calls = [];
    const fetchImpl = async (url, options = {}) => {
      calls.push({ url: String(url), options });
      if (String(url).endsWith("/.well-known/oauth-authorization-server")) {
        return new Response(JSON.stringify({ token_endpoint: "https://mcp.linear.app/token" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (String(url) === "https://mcp.linear.app/token") {
        const params = new URLSearchParams(String(options.body));
        expect(params.get("grant_type")).toBe("refresh_token");
        expect(params.get("refresh_token")).toBe("refresh-1");
        expect(params.get("client_id")).toBe("client-123");
        return new Response(
          JSON.stringify({
            access_token: "new-token",
            refresh_token: "refresh-2",
            expires_in: 3600,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      throw new Error(`unexpected url ${url}`);
    };

    await expect(loadLinearAccessToken({ authDir, fetchImpl, nowMs: 1_000 })).resolves.toBe(
      "new-token",
    );
    const persisted = JSON.parse(readFileSync(join(authDir, "test_tokens.json"), "utf8"));
    expect(persisted).toMatchObject({
      access_token: "new-token",
      refresh_token: "refresh-2",
      expires_at: 3_601_000,
    });
    expect(statSync(join(authDir, "test_tokens.json")).mode & 0o777).toBe(0o600);
    expect(calls).toHaveLength(2);
  });

  it("force-refreshes a still-valid token when requested", async () => {
    const authDir = tempAuthDir({
      tokens: {
        access_token: "still-valid",
        refresh_token: "refresh-1",
        expires_in: 3600,
        expires_at: 10_000_000,
      },
    });
    let tokenCalls = 0;
    const fetchImpl = async (url) => {
      if (String(url).endsWith("/.well-known/oauth-authorization-server")) {
        return new Response(JSON.stringify({ token_endpoint: "https://mcp.linear.app/token" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      tokenCalls += 1;
      expect(String(url)).toBe("https://mcp.linear.app/token");
      return new Response(
        JSON.stringify({
          access_token: "forced-new",
          refresh_token: "refresh-2",
          expires_in: 3600,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    await expect(
      loadLinearAccessToken({ authDir, fetchImpl, nowMs: 1_000, forceRefresh: true }),
    ).resolves.toBe("forced-new");
    expect(tokenCalls).toBe(1);
  });
});

describe("createLinearIssueClient", () => {
  it("talks to Linear MCP ListIssues/CreateIssue/PostComment/RetrieveEntities with ICA conventions", async () => {
    const authDir = tempAuthDir({
      tokens: { access_token: "valid-token", expires_at: 999_999_999_999 },
    });
    const toolCalls = [];
    const fetchImpl = async (url, options) => {
      expect(String(url)).toBe("https://mcp.linear.app/mcp");
      expect(options.headers.Authorization).toBe("Bearer valid-token");
      const body = JSON.parse(options.body);
      const { name, arguments: args } = body.params;
      toolCalls.push({ name, args });
      if (name === "ListTeams") {
        return sse({
          structuredContent: {
            teams: [{ id: "team-uuid-ica", key: "ICA", name: "inside-china-ai" }],
          },
        });
      }
      if (name === "ListIssues") {
        return sse({
          structuredContent: {
            issues: [
              {
                id: "closed-uuid",
                identifier: "ICA-1",
                title: "[trend] reddit_search old closed issue",
                statusType: "completed",
              },
              {
                id: "u45",
                identifier: "ICA-45",
                title: "[trend] reddit_search 连续 6 轮零结果，已隔离：zero-results",
                statusType: "backlog",
                url: "https://linear.app/aaveapy/issue/ICA-45/trend",
              },
            ],
          },
        });
      }
      if (name === "CreateIssue") {
        return sse({
          structuredContent: {
            issue: { id: "u99", identifier: "ICA-99", title: args.title },
          },
        });
      }
      if (name === "RetrieveEntities") {
        const id = args.entities[0].id;
        if (id === "u99") {
          return sse({
            structuredContent: {
              entities: [
                { id, identifier: "ICA-99", url: "https://linear.app/aaveapy/issue/ICA-99/x" },
              ],
            },
          });
        }
        return sse({
          structuredContent: {
            entities: [
              {
                id,
                identifier: `ICA-${id}`,
                status: id === "open-uuid" ? "Backlog" : "Done",
                statusType: id === "open-uuid" ? "backlog" : "completed",
              },
            ],
          },
        });
      }
      if (name === "PostComment") return sse({ structuredContent: { ok: true } });
      throw new Error(`unexpected tool ${name}`);
    };

    const client = createLinearIssueClient({ authDir, fetchImpl, now: () => 1_000 });
    const found = await client.findOpenIssue("reddit_search");
    expect(found).toMatchObject({
      id: "u45",
      identifier: "ICA-45",
      url: "https://linear.app/aaveapy/issue/ICA-45/trend",
    });
    const listTeams = toolCalls.find((c) => c.name === "ListTeams");
    expect(listTeams.args).toMatchObject({ query: LINEAR_TEAM_KEY });
    const listIssues = toolCalls.find((c) => c.name === "ListIssues");
    expect(listIssues.args).toMatchObject({
      view: { type: "Team", teamId: "team-uuid-ica", facet: "all" },
      filter: { title: { $contains: "[trend] reddit_search" } },
    });
    expect(listIssues.args.select.statusType).toBe(true);

    const created = await client.createIssue({ title: "[trend] new", description: "body" });
    expect(created).toMatchObject({
      id: "u99",
      identifier: "ICA-99",
      url: "https://linear.app/aaveapy/issue/ICA-99/x",
    });
    const createArgs = toolCalls.find((c) => c.name === "CreateIssue").args;
    expect(createArgs.team).toEqual({ key: "ICA" });
    expect(createArgs.labels).toEqual(LINEAR_ISSUE_LABELS.map((name) => ({ name })));
    expect(createArgs.description).toBe("body");

    await client.postComment("u45", "comment body");
    const commentArgs = toolCalls.find((c) => c.name === "PostComment").args;
    expect(commentArgs).toEqual({
      body: "comment body",
      target: { type: "Issue", id: "u45" },
    });

    await expect(client.isIssueOpen("open-uuid")).resolves.toBe(true);
    await expect(client.isIssueOpen("closed-uuid")).resolves.toBe(false);
  });

  it("refreshes once and retries when MCP returns 401", async () => {
    const authDir = tempAuthDir({
      tokens: {
        access_token: "revoked-token",
        refresh_token: "refresh-1",
        expires_in: 3600,
        expires_at: Date.now() + 3_600_000,
      },
    });
    const authHeaders = [];
    const fetchImpl = async (url, options = {}) => {
      const href = String(url);
      if (href.endsWith("/.well-known/oauth-authorization-server")) {
        return new Response(JSON.stringify({ token_endpoint: "https://mcp.linear.app/token" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (href === "https://mcp.linear.app/token") {
        return new Response(
          JSON.stringify({
            access_token: "refreshed-token",
            refresh_token: "refresh-2",
            expires_in: 3600,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      authHeaders.push(options.headers.Authorization);
      if (options.headers.Authorization === "Bearer revoked-token") {
        return new Response("expired", { status: 401 });
      }
      const { name } = JSON.parse(options.body).params;
      if (name === "ListTeams") {
        return sse({ structuredContent: { teams: [{ id: "team-uuid", key: "ICA" }] } });
      }
      return sse({
        structuredContent: {
          issues: [{ id: "u1", identifier: "ICA-1", title: "[trend] x", statusType: "backlog" }],
        },
      });
    };
    const client = createLinearIssueClient({ authDir, fetchImpl, now: () => 1_000 });
    await expect(client.findOpenIssue("x")).resolves.toMatchObject({ identifier: "ICA-1" });
    expect(authHeaders).toEqual([
      "Bearer revoked-token",
      "Bearer refreshed-token",
      "Bearer refreshed-token",
    ]);
  });

  it("reports isError tool failures and supports content-only JSON results", async () => {
    const authDir = tempAuthDir({
      tokens: { access_token: "valid-token", expires_at: 999_999_999_999 },
    });
    const errorClient = createLinearIssueClient({
      authDir,
      now: () => 1_000,
      fetchImpl: async () =>
        sse({ isError: true, content: [{ type: "text", text: "permission denied" }] }),
    });
    await expect(errorClient.findOpenIssue("x")).rejects.toThrow("permission denied");

    const contentClient = createLinearIssueClient({
      authDir,
      now: () => 1_000,
      fetchImpl: async (_url, options) => {
        const { name } = JSON.parse(options.body).params;
        const payload =
          name === "ListTeams"
            ? { teams: [{ id: "team-uuid", key: "ICA" }] }
            : {
                issues: [
                  { id: "u2", identifier: "ICA-2", title: "[trend] x", statusType: "backlog" },
                ],
              };
        return sse({ content: [{ type: "text", text: JSON.stringify(payload) }] });
      },
    });
    await expect(contentClient.findOpenIssue("x")).resolves.toMatchObject({ identifier: "ICA-2" });
  });

  it("throws when MCP still returns 401 after the forced refresh", async () => {
    const authDir = tempAuthDir({
      tokens: {
        access_token: "revoked-token",
        refresh_token: "refresh-1",
        expires_in: 3600,
        expires_at: Date.now() + 3_600_000,
      },
    });
    const fetchImpl = async (url) => {
      const href = String(url);
      if (href.endsWith("/.well-known/oauth-authorization-server")) {
        return new Response(JSON.stringify({ token_endpoint: "https://mcp.linear.app/token" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (href === "https://mcp.linear.app/token") {
        return new Response(
          JSON.stringify({
            access_token: "refreshed-token",
            refresh_token: "refresh-2",
            expires_in: 3600,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("still unauthorized", { status: 401 });
    };
    const client = createLinearIssueClient({ authDir, fetchImpl, now: () => 1_000 });
    await expect(client.findOpenIssue("x")).rejects.toThrow("Linear MCP HTTP 401");
  });
});
