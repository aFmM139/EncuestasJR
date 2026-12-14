if (!window.CONFIG) {
  document.getElementById('aviso').textContent = 'Falta la configuración. Ejecuta: python scripts/generar_config.py';
  document.body.classList.remove('cargando');
  throw new Error('Falta js/config.js');
}

const db = window.supabase.createClient(window.CONFIG.SUPABASE_URL, window.CONFIG.SUPABASE_PUBLISHABLE_KEY);