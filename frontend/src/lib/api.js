import axios from 'axios';
import { supabase } from './supabase';

const api = axios.create({ baseURL: '/api' });

// Attach Supabase JWT to every request
api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

// Preferences
export const getPreferences = () => api.get('/preferences').then(r => r.data.preferences);
export const savePreferences = (prefs) => api.put('/preferences', prefs).then(r => r.data.preferences);
export const setMonitoring = (active) => api.post('/preferences/monitoring', { active }).then(r => r.data);

// Appointments
export const getCurrentAppointment = () => api.get('/appointments/current').then(r => r.data.appointment);
export const createAppointment = (appt) => api.post('/appointments', appt).then(r => r.data.appointment);
export const cancelAppointment = () => api.delete('/appointments/current').then(r => r.data);

// History
export const getHistory = (params) => api.get('/history', { params }).then(r => r.data);
export const getMonitorLog = () => api.get('/history/monitor-log').then(r => r.data.log);

// Locations
export const getLocations = () => api.get('/locations').then(r => r.data.locations);
export const getServiceTypes = () => api.get('/locations/service-types').then(r => r.data.serviceTypes);
