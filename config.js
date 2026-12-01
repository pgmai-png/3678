// Configuración pública de 3678%.
// La clave "anon" (o "publishable") de Supabase es pública por diseño: la seguridad la ponen las
// políticas RLS y las funciones del servidor. NUNCA pongas aquí la service_role ni la clave de Gemini.
// Si supabaseUrl está vacío, la app arranca en MODO DEMO (datos solo en este navegador, IA simulada).
window.APP_CONFIG = {
  supabaseUrl: '',
  supabaseKey: ''
};
