const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Access token solo en memoria — nunca en localStorage
let _accessToken = null;
let _refreshToken = null; 
let _refreshPromise = null; // evita múltiples refreshes simultáneos

export const authService = {

  // ── Register ────────────────────────────────────────────────────
  async register(email, password, rol = 'terapeuta') {
    const res = await fetch(`${API_URL}/auth/register`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password, rol }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Error en el registro');
    }
    return res.json();
  },

  // ── Login ────────────────────────────────────────────────────────
  async login(email, password) {
    const res = await fetch(`${API_URL}/auth/login`, {
      method:      'POST',
      headers:     { 'Content-Type': 'application/json' },
      credentials: 'include',
      body:        JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Credenciales incorrectas');
    }
    const data = await res.json();
    _accessToken = data.accessToken;
    let usuario = data.usuario;
    if (!usuario) {
      const meData = await this.me();
      usuario = meData.usuario;
    }
    localStorage.setItem('usuario', JSON.stringify(usuario));
    try {
      window.dispatchEvent(new CustomEvent('auth:login', { detail: usuario }));
    } catch (e) { /* no-op en entornos sin window */ }
    return data;
  },

  // ── Logout ───────────────────────────────────────────────────────
  async logout() {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method:      'POST',
        headers:     this._authHeaders(),
        credentials: 'include',
        body:        JSON.stringify({}),
      });
    } catch { /* si falla el servidor, igual limpiamos */ }
    _accessToken = null;
    localStorage.removeItem('usuario');
    try {
      window.dispatchEvent(new CustomEvent('auth:logout'));
    } catch (e) { }
  },

  // ── Refresh ──────────────────────────────────────────────────────
 async refresh() {
  if (_refreshPromise) return _refreshPromise;

  _refreshPromise = fetch(`${API_URL}/auth/refresh`, {
    method:      'POST',
    headers:     { 'Content-Type': 'application/json' },
    credentials: 'include',
    body:        JSON.stringify(
      _refreshToken ? { refreshToken: _refreshToken } : {}
    ),
  })
    .then(async res => {
      if (!res.ok) throw new Error('Sesión expirada');
      const data = await res.json();
      _accessToken  = data.accessToken;
      _refreshToken = data.refreshToken ?? _refreshToken;
      window.__token = data.accessToken;
      if (data.usuario) {
        localStorage.setItem('usuario', JSON.stringify(data.usuario));
      }
      return data.accessToken;
    })
    .finally(() => { _refreshPromise = null; });

  return _refreshPromise;
},

  // ── Fetch con refresh automático ─────────────────────────────────
  async fetchWithAuth(url, options = {}) {
    if (!_accessToken) {
      // Intentar recuperar sesión con el refresh token en cookie
      try { await this.refresh(); } catch {
        throw new Error('No autenticado');
      }
    }

    let res = await fetch(url, {
      ...options,
      headers: { ...options.headers, ...this._authHeaders() },
      credentials: 'include',
    });

    // Si el token expiró, refrescar y reintentar una vez
    if (res.status === 401) {
      try {
        await this.refresh();
        res = await fetch(url, {
          ...options,
          headers: { ...options.headers, ...this._authHeaders() },
          credentials: 'include',
        });
      } catch {
        this.logout();
        window.location.href = '/login';
        throw new Error('Sesión expirada');
      }
    }

    return res;
  },

  // ── Auth info helper ─────────────────────────────────────────────
  async me() {
    const res = await fetch(`${API_URL}/auth/me`, {
      method:      'GET',
      headers:     this._authHeaders(),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'No autenticado');
    }
    return res.json();
  },

  // ── Helpers ──────────────────────────────────────────────────────
  _authHeaders() {
    return _accessToken
      ? { 'Authorization': `Bearer ${_accessToken}`, 'Content-Type': 'application/json' }
      : { 'Content-Type': 'application/json' };
  },

  getUsuario() {
  try {
    const u = localStorage.getItem('usuario');
    if (!u || u === 'undefined') return null;
    return JSON.parse(u);
  } catch {
    localStorage.removeItem('usuario');
    return null;
  }
},

  isAuthenticated() {
    return !!_accessToken || !!localStorage.getItem('usuario');
  },

  getAccessToken() {
    return _accessToken;
  },
};