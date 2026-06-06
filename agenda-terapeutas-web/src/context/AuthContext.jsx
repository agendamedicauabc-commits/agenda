// src/context/AuthContext.jsx
import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { getPermisos } from '../utils/permissions';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario,  setUsuario]  = useState(authService.getUsuario());
  const [permisos, setPermisos] = useState(getPermisos(authService.getUsuario()));

  useEffect(() => {
    const onLogin  = (e) => {
      setUsuario(e.detail);
      setPermisos(getPermisos(e.detail));
    };
    const onLogout = () => {
      setUsuario(null);
      setPermisos(getPermisos(null));
    };
    window.addEventListener('auth:login',  onLogin);
    window.addEventListener('auth:logout', onLogout);
    return () => {
      window.removeEventListener('auth:login',  onLogin);
      window.removeEventListener('auth:logout', onLogout);
    };
  }, []);

  return (
    <AuthContext.Provider value={{ usuario, permisos }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);