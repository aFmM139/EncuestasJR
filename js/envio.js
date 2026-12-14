// Envío seguro: primero la foto, después los datos. Repetirlo nunca duplica.
const esperar = ms => new Promise(r => setTimeout(r, ms));

function conLimite(promesa, ms) {
  return Promise.race([promesa, new Promise((_, mal) => setTimeout(() => mal(new Error('tiempo agotado')), ms))]);
}

async function subirFoto(ruta, foto) {
  const { error } = await db.storage.from('fotos').upload(ruta, foto, { contentType: 'image/jpeg', upsert: false });
  if (error && !(String(error.statusCode) === '409' || /already exists|duplicate/i.test(error.message))) throw error;
}

// Resultado: { ok } | { ok:false, rechazado, mensaje }
// rechazado = el servidor respondió que NO guardó nada, así que se puede corregir.
async function enviarFormulario(datos, foto, avisar) {
  let ultimo;
  for (let intento = 1; intento <= 3; intento++) {
    try {
      if (datos.foto_path) {
        avisar(`Subiendo la foto… (intento ${intento})`);
        await conLimite(subirFoto(datos.foto_path, foto), 90000);
      }
      avisar('Guardando la información…');
      const { data, error } = await conLimite(db.rpc('guardar_levantamiento', { p: datos }), 30000);
      if (!error && (data === 'guardado' || data === 'ya_guardado')) return { ok: true };
      if (error?.code) return { ok: false, rechazado: true, mensaje: error.message };
      ultimo = error?.message ?? 'respuesta inesperada';
    } catch (e) {
      ultimo = e.message;
    }
    if (intento < 3) await esperar(intento * 2000);
  }
  return { ok: false, rechazado: false, mensaje: ultimo };
}