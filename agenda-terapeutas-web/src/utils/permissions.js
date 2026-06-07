// src/utils/permissions.js

export function getPermisos(usuario) {
  const rol = usuario?.rol;

  return {
    // Pacientes
    verPacientes:       true,
    crearPacientes:     rol === 'admin',
    editarPacientes:    rol === 'admin',
    eliminarPacientes:  rol === 'admin',

    // Citas
    verCitas:           true,
    crearCitas:         true,
    editarCitas:        true,
    cancelarCitas:      rol === 'admin',

    // Terapeutas
    verTerapeutas:      true,
    crearTerapeutas:    rol === 'admin',
    editarTerapeutas:   rol === 'admin',

    // Dashboard / reportes
    verDashboard:       rol === 'admin' || rol === 'terapeuta',

    // Solo el propio perfil para terapeuta
    esTerapeuta:        rol === 'terapeuta',
    esAdmin:            rol === 'admin',
  };
}