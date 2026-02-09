import { Template, User } from "../types";

const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:4000";

let accessToken: string | null = null;
let refreshToken: string | null = null;

export const setTokens = (access?: string, refresh?: string) => {
  accessToken = access || null;
  if (refresh !== undefined) {
    refreshToken = refresh || null;
  }
};

const request = async <T>(path: string, options: RequestInit = {}) => {
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
  if (response.status === 401 && refreshToken) {
    const refreshResponse = await fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken })
    });
    if (refreshResponse.ok) {
      const data = (await refreshResponse.json()) as { accessToken: string };
      accessToken = data.accessToken;
      headers.set("Authorization", `Bearer ${accessToken}`);
      const retry = await fetch(`${baseUrl}${path}`, { ...options, headers });
      if (!retry.ok) {
        throw new Error(await retry.text());
      }
      return (await retry.json()) as T;
    }
  }
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return (await response.json()) as T;
};

export const api = {
  login: async (email: string, password: string) => {
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    if (!response.ok) {
      throw new Error(await response.text());
    }
    return (await response.json()) as { accessToken: string; refreshToken: string; user: User };
  },
  listTemplates: (filters: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    return request<Template[]>(`/templates?${params.toString()}`);
  },
  getTemplate: (id: string) => request<Template>(`/templates/${id}`),
  createTemplate: (payload: Partial<Template>) =>
    request<Template>("/templates", { method: "POST", body: JSON.stringify(payload) }),
  updateTemplate: (id: string, payload: Partial<Template>) =>
    request<Template>(`/templates/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  archiveTemplate: (id: string) => request(`/templates/${id}/archive`, { method: "POST" }),
  duplicateTemplate: (id: string) => request<Template>(`/templates/${id}/duplicate`, { method: "POST" })
};
