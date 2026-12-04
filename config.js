// Configuración pública de 3678%.
// La clave "anon" (o "publishable") de Supabase es pública por diseño: la seguridad la ponen las
// políticas RLS y las funciones del servidor. NUNCA pongas aquí la service_role ni la clave de Gemini.
// Si supabaseUrl está vacío, la app arranca en MODO DEMO (datos solo en este navegador, IA simulada).
window.APP_CONFIG = {
  supabaseUrl: 'https://hbbohenhfndohjtkdsyf.supabase.co',
  supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhiYm9oZW5oZm5kb2hqdGtkc3lmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMzM5NjcsImV4cCI6MjExMTcwOTk2N30.svslN425W6IVbzNDkVIhttgmDvqlR0AMAmy0b1IdRI4',
  // Correo público de soporte (aparece en Privacidad, Términos y en la página de borrar cuenta).
  // Google Play y Stripe exigen uno. Usa uno de soporte, no tu correo personal.
  contactEmail: ''
};
