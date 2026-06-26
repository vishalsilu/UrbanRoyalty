import axios from 'axios';

const API_ROOT = import.meta.env.VITE_API_URL || '';

const authApi = axios.create({
  baseURL: API_ROOT,
  // CRITICAL: Tells browser to send the backend's HttpOnly cookie automatically
  withCredentials: true, 
  headers: {
    'Content-Type': 'application/json'
  }
});

// Use 'x-admin-token' to prevent collisions with the client's 'x-session-token'
const getStoredToken = () => localStorage.getItem('x-admin-token') || '';
const getStoredAdminId = () => localStorage.getItem('x-admin-id') || '';

// Interceptor to ensure Authorization header is always sent
authApi.interceptors.request.use((config) => {
  const token = getStoredToken();
  const adminId = getStoredAdminId();

  // Inject Authorization header as a fallback/primary auth 
  // (Helps bypass mobile Safari's strict cookie blocking)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  
  if (adminId) {
    config.headers['x-admin-id'] = adminId;
  }

  // Properly handle FormData for file uploads
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  
  return config;
}, (error) => Promise.reject(error));

// Persist session locally (Cookies are handled automatically by the backend response)
export const persistAdminSession = (token, adminId) => {
  if (!token) return;
  try {
    localStorage.setItem('x-admin-token', token);
    if (adminId) localStorage.setItem('x-admin-id', adminId);
  } catch (err) {
    console.error("Session persistence failed", err);
  }
};

// Clear local session (Backend /logout route handles the actual cookie deletion)
export const clearAdminSession = () => {
  try {
    localStorage.removeItem('x-admin-token');
    localStorage.removeItem('x-admin-id');
  } catch (err) {
    console.error("Failed to clear local session", err);
  }
};

export default authApi;