import { QueryClient, QueryFunction } from "@tanstack/react-query";

function isProductionPhpBackend() {
  if (!import.meta.env.PROD) return false;
  const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  return !isLocalhost;
}

function toPhpApiUrl(url: string, method = "GET") {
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

  // Tunnel PUT / PATCH / DELETE over POST on shared PHP hosts so WAFs / FastCGI
  // never block the HTTP verb or strip php://input.
  const upperMethod = method.toUpperCase();
  if (upperMethod === "PATCH" || upperMethod === "PUT") {
    params.set("_method", "PUT");
  } else if (upperMethod === "DELETE") {
    params.set("_method", "DELETE");
  }

  const queryString = params.toString();
  return `/api/${endpoint}.php${queryString ? `?${queryString}` : ""}`;
}

function toPhpWireMethod(method: string) {
  const upper = method.toUpperCase();
  if (!isProductionPhpBackend()) return upper;
  if (upper === "PATCH" || upper === "PUT" || upper === "DELETE") {
    return "POST";
  }
  return upper;
}

function snakeToCamel(key: string) {
  return key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

const BOOLEAN_API_KEYS = new Set([
  "invoiced",
  "includeBkashFee",
  "isDefault",
]);

const NUMERIC_API_KEYS = new Set([
  "spendBdt",
  "subtotal",
  "vatAmount",
  "totalAmount",
  "paidAmount",
  "dueAmount",
  "fbDollarRate",
  "supplierDollarRate",
  "bkashFeePercent",
  "markupPercent",
  "vatPercent",
  "actualCost",
  "amount",
  "balance",
  "defaultMarkupPercent",
  "defaultVatPercent",
]);

function coerceApiField(camelKey: string, value: unknown): unknown {
  if (value === null || value === undefined) return value;

  if (BOOLEAN_API_KEYS.has(camelKey)) {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "string") {
      const lower = value.trim().toLowerCase();
      return lower === "1" || lower === "true";
    }
  }

  if (NUMERIC_API_KEYS.has(camelKey)) {
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }

  return normalizeApiData(value);
}

function normalizeApiData(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normalizeApiData);
  }

  if (value && typeof value === "object" && value.constructor === Object) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entryValue]) => {
        const camelKey = snakeToCamel(key);
        return [camelKey, coerceApiField(camelKey, entryValue)];
      }),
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
  const upper = method.toUpperCase();
  const finalUrl = toPhpApiUrl(url, upper);
  const wireMethod = toPhpWireMethod(upper);

  const headers: Record<string, string> = {};
  if (data !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (isProductionPhpBackend() && (upper === "PATCH" || upper === "PUT")) {
    headers["X-HTTP-Method-Override"] = "PUT";
  } else if (isProductionPhpBackend() && upper === "DELETE") {
    headers["X-HTTP-Method-Override"] = "DELETE";
  }

  const res = await fetch(finalUrl, {
    method: wireMethod,
    headers,
    body: data !== undefined ? JSON.stringify(data) : undefined,
    credentials: "include",
    cache: "no-store",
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
    const res = await fetch(toPhpApiUrl(queryKey.join("/") as string, "GET"), {
      credentials: "include",
      cache: "no-store",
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
      refetchOnWindowFocus: true,
      staleTime: 0,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
