import { authService } from './authService';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function json(res) {
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Error ${res.status}`);
  }
  return res.json();
}

export const citasService = {

  async listar({ terapeuta_id, paciente_id, fecha_inicio, fecha_fin, estado } = {}) {
    const params = new URLSearchParams();
    if (terapeuta_id)  params.set('terapeuta_id',  terapeuta_id);
    if (paciente_id)   params.set('paciente_id',   paciente_id);
    if (fecha_inicio)  params.set('fecha_inicio',  fecha_inicio);
    if (fecha_fin)     params.set('fecha_fin',      fecha_fin);
    if (estado)        params.set('estado',         estado);

    const res = await authService.fetchWithAuth(`${API_URL}/citas?${params}`);
    return json(res); // { citas: [...] }
  },

  async obtener(id) {
    const res = await authService.fetchWithAuth(`${API_URL}/citas/${id}`);
    return json(res); // { cita: {...} }
  },

  async crear(datos) {
    const res = await authService.fetchWithAuth(`${API_URL}/citas`, {
      method: 'POST',
      body:   JSON.stringify(datos),
    });
    return json(res); // { cita: {...} }
  },

  async actualizar(id, datos) {
    const res = await authService.fetchWithAuth(`${API_URL}/citas/${id}`, {
      method: 'PATCH',
      body:   JSON.stringify(datos),
    });
    return json(res); // { cita: {...} }
  },

  async eliminar(id) {
    const res = await authService.fetchWithAuth(`${API_URL}/citas/${id}`, {
      method: 'DELETE',
    });
    return json(res); // { ok: true }
  },

  async cancelar(id) {
    const res = await authService.fetchWithAuth(`${API_URL}/citas/${id}/cancelar`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return json(res); // { cita: {...} }
  },

  async completar(id, { motivo = '', observaciones = '' } = {}) {
    const res = await authService.fetchWithAuth(`${API_URL}/citas/${id}/completar`, {
      method: 'POST',
      body:   JSON.stringify({ motivo, observaciones }),
    });
    return json(res); // { cita, visita }
  },
};