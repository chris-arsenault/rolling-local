import { UserManager, WebStorageStateStore, type User } from "oidc-client-ts";
import { apiUrl } from "./directory";

export type OperatorRoute = "/register" | "/admin";
export type TruckStatus = "pending" | "approved" | "rejected";
export type Listing = { name: string; cuisine: string };
export type Registration = Listing & { id: string; status: TruckStatus };
export type Account = { accountId: string; registration: Registration | null };

/** The shared Ahara Cognito pool and Rolling Local's client, from /public/config. */
type LoginConfig = {
  issuer: string;
  clientId: string;
  resource: string;
  authorizationEndpoint: string;
  signupEndpoint: string;
  tokenEndpoint: string;
  logoutEndpoint: string;
};

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

/** Signs an operator in on the pool's pages; tokens carry the API as their audience. */
export class OperatorClient {
  constructor(
    private config: LoginConfig,
    private route: OperatorRoute,
  ) {}

  private users(authorizationEndpoint = this.config.authorizationEndpoint) {
    return new UserManager({
      authority: this.config.issuer,
      client_id: this.config.clientId,
      redirect_uri: new URL(this.route, window.location.origin).href,
      response_type: "code",
      scope: "openid email profile",
      // The resource, sent on both requests, makes the API the token's audience.
      extraQueryParams: { resource: this.config.resource },
      extraTokenParams: { resource: this.config.resource },
      metadata: {
        issuer: this.config.issuer,
        authorization_endpoint: authorizationEndpoint,
        token_endpoint: this.config.tokenEndpoint,
        jwks_uri: `${this.config.issuer}/.well-known/jwks.json`,
      },
      userStore: new WebStorageStateStore({ store: localStorage }),
      automaticSilentRenew: false,
      loadUserInfo: false,
    });
  }

  async completeSignIn() {
    await this.users().signinRedirectCallback();
  }

  async isAuthenticated() {
    return (await this.current()) !== null;
  }

  private async current(): Promise<User | null> {
    const users = this.users();
    const user = await users.getUser();
    if (!user) return null;
    if (!user.expired) return user;
    try {
      return await users.signinSilent();
    } catch {
      await users.removeUser();
      return null;
    }
  }

  async getTokenSilently() {
    return (await this.current())?.access_token;
  }

  /** Sign-up uses the pool's sign-up page with the same request, so either returns here signed in. */
  async loginWithRedirect(signup: boolean) {
    const endpoint = signup ? this.config.signupEndpoint : this.config.authorizationEndpoint;
    await this.users(endpoint).signinRedirect();
  }

  async logout() {
    await this.users().removeUser();
    const logout = new URL(this.config.logoutEndpoint);
    logout.searchParams.set("client_id", this.config.clientId);
    logout.searchParams.set("logout_uri", new URL(this.route, window.location.origin).href);
    window.location.assign(logout.href);
  }
}

export async function operatorClient(route: OperatorRoute) {
  const response = await fetch(apiUrl("/public/config"), { credentials: "omit", cache: "no-store" });
  if (!response.ok) throw new Error("Sign-in is unavailable. Try again shortly.");
  const config: LoginConfig = await response.json();
  const required: (keyof LoginConfig)[] = [
    "issuer",
    "clientId",
    "resource",
    "authorizationEndpoint",
    "signupEndpoint",
    "tokenEndpoint",
    "logoutEndpoint",
  ];
  if (!required.every((key) => config[key])) {
    throw new Error("Sign-in is unavailable. Try again shortly.");
  }
  const client = new OperatorClient(config, route);
  let callbackError: string | undefined;
  const query = new URLSearchParams(window.location.search);
  if (query.has("state") && (query.has("code") || query.has("error"))) {
    try {
      await client.completeSignIn();
    } catch {
      callbackError = "Sign-in did not finish. Sign in again to continue.";
    } finally {
      window.history.replaceState(null, "", route);
    }
  }
  return { client, signedIn: await client.isAuthenticated(), callbackError };
}

export async function request<T>(client: OperatorClient, path: string, method = "GET", body?: object): Promise<T> {
  let token: string | undefined;
  try {
    token = await client.getTokenSilently();
  } catch {
    throw new ApiError(401, "Your session ended. Sign in again to continue.");
  }
  if (!token) throw new ApiError(401, "Your session ended. Sign in again to continue.");
  const headers = new Headers({ Authorization: `Bearer ${token}` });
  if (body) headers.set("Content-Type", "application/json");
  const response = await fetch(apiUrl(path), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials: "omit",
    cache: "no-store",
  });
  if (!response.ok) {
    const result: { error?: string } = await response.json().catch(() => ({}));
    throw new ApiError(response.status, result.error ?? "The request could not be completed.");
  }
  return response.json();
}

export const statusLabel: Record<TruckStatus, string> = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
};

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed.";
}
