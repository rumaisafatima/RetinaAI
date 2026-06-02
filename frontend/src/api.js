/* ── Centralised API helper ─────────────────────────────────────────────── */

export const API = import.meta.env.VITE_API_URL || "http://localhost:8000"

export const api = {
  token: () => localStorage.getItem("ra_token"),

  headers() {
    const t = this.token()
    return {
      "Content-Type": "application/json",
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
    }
  },

  async get(path) {
    try {
      const r = await fetch(`${API}${path}`, { headers: this.headers() })
      if (!r.ok) return null
      return r.json()
    } catch { return null }
  },

  async post(path, body) {
    try {
      const r = await fetch(`${API}${path}`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify(body),
      })
      if (!r.ok) {
        const e = await r.json().catch(() => ({}))
        return { _error: e.detail || "Request failed", _status: r.status }
      }
      return r.json()
    } catch { return null }
  },

  async patch(path, body) {
    try {
      const r = await fetch(`${API}${path}`, {
        method: "PATCH",
        headers: this.headers(),
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      })
      if (!r.ok) {
        const e = await r.json().catch(() => ({}))
        return { _error: e.detail || "Request failed" }
      }
      return r.json()
    } catch { return null }
  },

  async del(path) {
    try {
      const r = await fetch(`${API}${path}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${this.token()}` },
      })
      return r.ok
    } catch { return false }
  },

  /** Fetch a binary resource (image) with auth and return a blob URL usable in <img src> */
  async getBlobUrl(url) {
    try {
      const targetUrl = (url.startsWith("http") || url.startsWith("blob:")) ? url : `${API}${url}`
      const r = await fetch(targetUrl, {
        headers: { Authorization: `Bearer ${this.token()}` },
      })
      if (!r.ok) return null
      const blob = await r.blob()
      return URL.createObjectURL(blob)
    } catch { return null }
  },

  async postForm(path, formData) {
    try {
      const r = await fetch(`${API}${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.token()}` },
        body: formData,
      })
      if (!r.ok) {
        const e = await r.json().catch(() => ({}))
        return { _error: e.detail || "Request failed" }
      }
      return r.json()
    } catch { return null }
  },
}

export function decodeJWT(token) {
  try {
    return JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
    )
  } catch { return null }
}
