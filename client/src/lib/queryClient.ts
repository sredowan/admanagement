import { QueryClient, QueryFunction } from "@tanstack/react-query";

function isProductionPhpBackend() {
  if (!import.meta.env.PROD) return false;
  const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  return !isLocalhost;
}

function toPhpApiUrl(url: string) {
  if (!isProductionPhpBackend() || !url.startsWith("/api/") || url.includes(".php")) {
    return url;
  }

  const [path, query = ""] = url.split("?");
  const segments = path.split("/").filter(Boolean);
  const endpoint = segments[1];
  const id = segments.slice(2).join("/");
  const params = new URLSearchParams(query);

  if (id) {
    params.set("id", id);
  }

  const queryString = params.toString();
  return `/api/${endpoint}.php${queryString ? `?${queryString}` : ""}`;
}

function toPhpMethod(method: string) {
  return isProductionPhpBackend() && method === "PATCH" ? "PUT" : method;
}

function snakeToCamel(key: string) {
  return key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function normalizeApiData(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normalizeApiData);
  }

  if (value && typeof value === "object" && value.constructor === Object) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entryValue]) => [
        snakeToCamel(key),
        normalizeApiData(entryValue),
      ]),
    );
  }

  return value;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const finalUrl = toPhpApiUrl(url);

  const res = await fetch(finalUrl, {
    method: toPhpMethod(method),
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn = <T>(options: {
  on401: UnauthorizedBehavior;
}): QueryFunction<T> => {
  const { on401: unauthorizedBehavior } = options;

  return async ({ queryKey }) => {
      const res = await fetch(toPhpApiUrl(queryKey.join("/") as string), {
        credentials: "include",
      });

      if (unauthorizedBehavior === "returnNull" && res.status === 401) {
        return null as T;
      }

      await throwIfResNotOk(res);
      return normalizeApiData(await res.json()) as T;
  };
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
