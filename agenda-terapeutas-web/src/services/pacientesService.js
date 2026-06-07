import { authService } from './authService';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function json(res) {
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Error ${res.status}`);
  }
  return res.json();
}

export const pacientesService = {

  async listar({ busqueda = '', limit = 100, offset = 0 } = {}) {
    const params = new URLSearchParams({ limit, offset });
    if (busqueda) params.set('busqueda', busqueda);
    const res = await authService.fetchWithAuth(
      `${API_URL}/pacientes?${params}`
    );
    return json(res); // { pacientes: [...] }
  },

  async obtener(id) {
    const res = await authService.fetchWithAuth(`${API_URL}/pacientes/${id}`);
    return json(res); // { paciente: {...} }
  },

  async crear(datos) {
    const res = await authService.fetchWithAuth(`${API_URL}/pacientes`, {
      method: 'POST',
      body: JSON.stringify(datos),
    });
    return json(res); // { paciente: {...} }
  },

  async actualizar(id, datos) {
    const res = await authService.fetchWithAuth(`${API_URL}/pacientes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(datos),
    });
    return json(res);
  },

  async eliminar(id) {
    const res = await authService.fetchWithAuth(`${API_URL}/pacientes/${id}`, {
      method: 'DELETE',
    });
    return json(res); // { ok: true }
  },

  async citas(id) {
    const res = await authService.fetchWithAuth(
      `${API_URL}/pacientes/${id}/citas`
    );
    return json(res); // { citas: [...] }
  },

  async notas(id) {
    const res = await authService.fetchWithAuth(
      `${API_URL}/pacientes/${id}/notas`
    );
    return json(res); // { notas: [...] }
  },
  async porTerapeuta(terapeutaId) {
  const res = await authService.fetchWithAuth(
    `${API_URL}/terapeutas/${terapeutaId}/pacientes`
  );
  return json(res); // { pacientes: [...] }
},

async citasPorTerapeuta(terapeutaId) {
  const res = await authService.fetchWithAuth(
    `${API_URL}/terapeutas/${terapeutaId}/citas`
  );
  return json(res); // { citas: [...] }
},
};