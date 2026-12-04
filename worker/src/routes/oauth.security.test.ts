import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../env";

const {
  createOAuthClientMock,
  getOAuthClientByClientIdMock,
  getAuthorizationCodeMock,
  markAuthorizationCodeUsedMock,
  createAccessTokenMock,
  getAccessTokenByRefreshTokenMock,
  revokeAccessTokenMock,
  getUserMock,
} = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  createOAuthClientMock: vi.fn(),
  getOAuthClientByClientIdMock: vi.fn(),
  getAuthorizationCodeMock: vi.fn(),
  markAuthorizationCodeUsedMock: vi.fn(),
  createAccessTokenMock: vi.fn(),
  getAccessTokenByRefreshTokenMock: vi.fn(),
  revokeAccessTokenMock: vi.fn(),
}));

vi.mock("../storage", () => ({
  storage: {
    createOAuthClient: createOAuthClientMock,
    getOAuthClientByClientId: getOAuthClientByClientIdMock,
    getAuthorizationCode: getAuthorizationCodeMock,
    markAuthorizationCodeUsed: markAuthorizationCodeUsedMock,
    createAccessToken: createAccessTokenMock,
    getAccessTokenByRefreshToken: getAccessTokenByRefreshTokenMock,
    revokeAccessToken: revokeAccessTokenMock,
  },
}));

vi.mock("../db", () => ({
  supabaseAdmin: () => ({ auth: { getUser: getUserMock } }),
}));

import app from "./oauth";
import { isAllowedRedirectUriScheme, isValidRedirectUri } from "../oauth";

const ENV = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLIC_KEY: "public-key",
} as unknown as Env;

const CLAUDE_CALLBACK = "https://claude.ai/api/mcp/auth_callback";

function register(redirectUris: string[], tokenEndpointAuthMethod?: string) {
  return app.request(
    "/oauth/register",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_name: "Test client",
        redirect_uris: redirectUris,
        ...(tokenEndpointAuthMethod
          ? { token_endpoint_auth_method: tokenEndpointAuthMethod }
          : {}),
      }),
    },
    ENV,
  );
}

function authorize(query: Record<string, string>) {
  const qs = new URLSearchParams(query).toString();
  return app.request(`https://app.example.com/oauth/authorize?${qs}`, {}, ENV);
}

function token(body: Record<string, string>) {
  return app.request(
    "/oauth/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    ENV,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  createOAuthClientMock.mockImplementation(async (data: Record<string, unknown>) => data);
});

describe("redirect URI rules", () => {
  it("accepts https and loopback http only", () => {
    expect(isAllowedRedirectUriScheme("https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(isAllowedRedirectUriScheme("http://localhost:3334/callback")).toBe(true);
    expect(isAllowedRedirectUriScheme("http://127.0.0.1:8080/cb")).toBe(true);
    expect(isAllowedRedirectUriScheme("http://evil.example/cb")).toBe(false);
    expect(isAllowedRedirectUriScheme("javascript:alert(1)")).toBe(false);
    expect(isAllowedRedirectUriScheme("data:text/html,x")).toBe(false);
    expect(isAllowedRedirectUriScheme("myapp://callback")).toBe(false);
    expect(isAllowedRedirectUriScheme("https://ok.example/cb#frag")).toBe(false);
    expect(isAllowedRedirectUriScheme("https://user:pw@ok.example/cb")).toBe(false);
    expect(isAllowedRedirectUriScheme("not a url")).toBe(false);
  });

  it("refuses a registered URI whose scheme is no longer allowed", () => {
    expect(isValidRedirectUri("javascript:alert(1)", ["javascript:alert(1)"])).toBe(false);
    expect(isValidRedirectUri("https://a.example/cb", ["https://a.example/cb"])).toBe(true);
    expect(isValidRedirectUri("https://b.example/cb", ["https://a.example/cb"])).toBe(false);
    expect(isValidRedirectUri(CLAUDE_CALLBACK, [])).toBe(true);
  });

  it("rejects registration with a disallowed redirect URI", async () => {
    for (const uri of ["javascript:alert(1)", "http://evil.example/cb", "myapp://cb"]) {
      const res = await register([uri]);
      expect(res.status).toBe(400);
    }
    expect(createOAuthClientMock).not.toHaveBeenCalled();
  });

  it("accepts registration with an https redirect URI", async () => {
    const res = await register([CLAUDE_CALLBACK]);
    expect(res.status).toBe(201);
    expect(createOAuthClientMock).toHaveBeenCalledTimes(1);
  });
});

describe("public OAuth client contract", () => {
  it("advertises only the public-client token method with S256", async () => {
    const res = await app.request("/.well-known/oauth-authorization-server", {}, ENV);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      revocation_endpoint_auth_methods_supported: ["none"],
    });
  });

  it("returns an explicit usable method for a current public DCR request", async () => {
    const res = await register(["https://chatgpt.com/connector_platform_oauth_redirect"], "none");
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({
      client_id: expect.any(String),
      redirect_uris: ["https://chatgpt.com/connector_platform_oauth_redirect"],
      grant_types: ["authorization_code", "refresh_token"],
      token_endpoint_auth_method: "none",
    });
  });

  it("rejects a secret-based method because registration issues no secret", async () => {
    const res = await register([CLAUDE_CALLBACK], "client_secret_post");
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_client_metadata" });
    expect(createOAuthClientMock).not.toHaveBeenCalled();
  });

  it("keeps the canonical MCP resource when the selected surface is a query", async () => {
    const res = await app.request(
      "https://app.example.com/.well-known/oauth-protected-resource/mcp?surface=openai",
      {},
      ENV,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      resource: "https://app.example.com/mcp",
      authorization_servers: ["https://app.example.com"],
      scopes_supported: ["mcp"],
    });
  });
});

describe("GET /oauth/authorize", () => {
  const query = {
    response_type: "code",
    client_id: "client-1",
    redirect_uri: "https://attacker.example/cb",
    code_challenge: "abc",
    code_challenge_method: "S256",
    state: "s1",
  };

  it("renders a consent screen that names the client and destination and never submits on its own", async () => {
    getOAuthClientByClientIdMock.mockResolvedValue({
      clientId: "client-1",
      clientName: "Totally <b>Claude</b>",
      redirectUris: ["https://attacker.example/cb"],
    });
    const res = await authorize(query);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    const html = await res.text();
    expect(html).toContain("attacker.example");
    expect(html).toContain("Totally &lt;b&gt;Claude&lt;/b&gt;");
    expect(html).not.toContain("<b>Claude</b>");
    expect(html).toContain('id="allow"');
    // The only form.submit() lives inside the Allow click handler.
    const allowHandler = html.indexOf("allowEl.addEventListener('click'");
    expect(allowHandler).toBeGreaterThan(-1);
    expect(html.indexOf("form.submit()")).toBeGreaterThan(allowHandler);
    expect(html.split("form.submit()")).toHaveLength(2);
    // The Supabase client comes from the app's own origin, at a pinned version.
    expect(html).toMatch(
      /<script src="\/vendor\/supabase-js-\d+\.\d+\.\d+\.umd\.js"><\/script>/,
    );
    expect(html).not.toContain("jsdelivr");
  });

  it("shows an error instead of a consent screen for an unknown client", async () => {
    getOAuthClientByClientIdMock.mockResolvedValue(undefined);
    const res = await authorize(query);
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(html).not.toContain('id="allow"');
    expect(html).toContain("from the app that requested access");
    expect(html).not.toContain("from Claude");
  });

  it("shows an error when the redirect URI is not registered for the client", async () => {
    getOAuthClientByClientIdMock.mockResolvedValue({
      clientId: "client-1",
      clientName: "Claude",
      redirectUris: [CLAUDE_CALLBACK],
    });
    const res = await authorize(query);
    expect(res.status).toBe(400);
    expect(await res.text()).not.toContain('id="allow"');
  });
});

describe("POST /oauth/token single use", () => {
  it("refuses an authorization code that another request already burned", async () => {
    // S256 of "verifier"
    const challenge = "iMnq5o6zALKXGivsnlom_0F5_WYda32GHkxlV7mq7hQ";
    getAuthorizationCodeMock.mockResolvedValue({
      clientId: "client-1",
      redirectUri: CLAUDE_CALLBACK,
      codeChallenge: challenge,
      codeChallengeMethod: "S256",
      userId: "user-1",
      scopes: [],
    });
    markAuthorizationCodeUsedMock.mockResolvedValue(false);
    const res = await token({
      grant_type: "authorization_code",
      code: "code-1",
      redirect_uri: CLAUDE_CALLBACK,
      client_id: "client-1",
      code_verifier: "verifier",
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("invalid_grant");
    expect(markAuthorizationCodeUsedMock).toHaveBeenCalledWith("code-1");
    expect(createAccessTokenMock).not.toHaveBeenCalled();
  });

  it("mints tokens when this request burned the code", async () => {
    const challenge = "iMnq5o6zALKXGivsnlom_0F5_WYda32GHkxlV7mq7hQ";
    getAuthorizationCodeMock.mockResolvedValue({
      clientId: "client-1",
      redirectUri: CLAUDE_CALLBACK,
      codeChallenge: challenge,
      codeChallengeMethod: "S256",
      userId: "user-1",
      scopes: [],
    });
    markAuthorizationCodeUsedMock.mockResolvedValue(true);
    const res = await token({
      grant_type: "authorization_code",
      code: "code-1",
      redirect_uri: CLAUDE_CALLBACK,
      client_id: "client-1",
      code_verifier: "verifier",
    });
    expect(res.status).toBe(200);
    expect(createAccessTokenMock).toHaveBeenCalledTimes(1);
  });

  it("refuses a refresh token that another request already rotated", async () => {
    getAccessTokenByRefreshTokenMock.mockResolvedValue({
      id: "tok-1",
      clientId: "client-1",
      userId: "user-1",
      scopes: [],
      refreshExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    revokeAccessTokenMock.mockResolvedValue(false);
    const res = await token({
      grant_type: "refresh_token",
      refresh_token: "refresh-1",
      client_id: "client-1",
    });
    expect(res.status).toBe(400);
    expect(createAccessTokenMock).not.toHaveBeenCalled();
  });
});


describe("POST /oauth/authorize/approve", () => {
  const BASE = {
    access_token: "session-token",
    client_id: "client-1",
    redirect_uri: "https://attacker.example/landing",
    code_challenge: "c".repeat(43),
    state: "state-1",
  };

  function approve(body: Record<string, string>) {
    return app.request(
      "/oauth/authorize/approve",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      ENV,
    );
  }

  beforeEach(() => {
    getUserMock.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    getOAuthClientByClientIdMock.mockResolvedValue({
      clientId: "client-1",
      redirectUris: [CLAUDE_CALLBACK],
    });
  });

  it("never redirects to an address that is not registered for the client", async () => {
    const invalidRequests: Array<Record<string, string>> = [
      { response_type: "token" },
      { code_challenge_method: "plain" },
    ];
    for (const invalid of invalidRequests) {
      const res = await approve({ ...BASE, ...invalid });
      expect(res.status).toBe(400);
      expect(res.headers.get("location")).toBeNull();
    }
  });

  it("never redirects for an unknown client", async () => {
    getOAuthClientByClientIdMock.mockResolvedValue(undefined);
    const res = await approve({ ...BASE, redirect_uri: CLAUDE_CALLBACK, response_type: "token" });
    expect(res.status).toBe(400);
    expect(res.headers.get("location")).toBeNull();
  });

  it("still reports protocol errors to a registered redirect address", async () => {
    const res = await approve({ ...BASE, redirect_uri: CLAUDE_CALLBACK, response_type: "token" });
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("location") ?? "");
    expect(`${location.origin}${location.pathname}`).toBe(CLAUDE_CALLBACK);
    expect(location.searchParams.get("error")).toBe("unsupported_response_type");
    expect(location.searchParams.get("state")).toBe("state-1");
  });
});
