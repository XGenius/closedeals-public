import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * Helper to make authenticated API requests.
 */
export async function apiRequest(
  path: string,
  options?: RequestInit
): Promise<Response> {
  // Get access token from Supabase session
  let token: string | null = null;

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("sb-") && key.endsWith("-auth-token")) {
        const item = localStorage.getItem(key);
        if (item) {
          const session = JSON.parse(item);
          token = session?.access_token;
          break;
        }
      }
    }
  } catch {
    // Ignore parsing errors
  }

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...options?.headers,
  };

  if (token) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  return response;
}

/**
 * Helper for GET requests.
 */
export async function apiGet<T>(path: string): Promise<T> {
  const response = await apiRequest(path);
  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }
  return response.json();
}

/**
 * Helper for POST requests.
 */
export async function apiPost<T>(path: string, data?: unknown): Promise<T> {
  const response = await apiRequest(path, {
    method: "POST",
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }
  return response.json();
}

/**
 * Helper for PATCH requests.
 */
export async function apiPatch<T>(path: string, data: unknown): Promise<T> {
  const response = await apiRequest(path, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }
  return response.json();
}

/**
 * Helper for DELETE requests.
 */
export async function apiDelete(path: string): Promise<void> {
  const response = await apiRequest(path, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }
}
