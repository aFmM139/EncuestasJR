const PROPIEDADES = PropertiesService.getScriptProperties();
const URL_SUPABASE = PROPIEDADES.getProperty('URL_SUPABASE');
const CLAVE_PUBLICA = PROPIEDADES.getProperty('CLAVE_PUBLICA');
const HOJA = 'Respuestas';

// ---------- Ejecutar UNA vez ----------
function instalar() {
  const props = PropertiesService.getScriptProperties();
  const faltan = ['URL_SUPABASE', 'CLAVE_PUBLICA', 'CORREO', 'CLAVE'].filter(n => !props.getProperty(n));
  if (faltan.length) throw new Error('Agrega estas propiedades en Configuración del proyecto: ' + faltan.join(', '));
  if (!props.getProperty('HOJA_ID')) {
    props.setProperty('HOJA_ID', SpreadsheetApp.create('Joven Rural - Respuestas').getId());
  }
  if (!props.getProperty('CARPETA_ID')) {
    props.setProperty('CARPETA_ID', DriveApp.createFolder('Joven Rural - Respaldos').getId());
  }
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('copiarAHoja').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('respaldar').timeBased().everyHours(1).create();
  copiarAHoja();
  respaldar();
  console.log('Hoja: https://docs.google.com/spreadsheets/d/' + props.getProperty('HOJA_ID'));
  console.log('Respaldos: https://drive.google.com/drive/folders/' + props.getProperty('CARPETA_ID'));
}

// ---------- Conexión ----------
function iniciarSesion() {
  const props = PropertiesService.getScriptProperties();
  const r = UrlFetchApp.fetch(URL_SUPABASE + '/auth/v1/token?grant_type=password', {
    method: 'post', contentType: 'application/json', headers: { apikey: CLAVE_PUBLICA },
    payload: JSON.stringify({ email: props.getProperty('CORREO'), password: props.getProperty('CLAVE') }),
  });
  const datos = JSON.parse(r.getContentText());
  const sesion = { apikey: CLAVE_PUBLICA, Authorization: 'Bearer ' + datos.access_token };
  // Si la cuenta no es "lector", vería datos incompletos: mejor detenerse con un error
  const yo = JSON.parse(UrlFetchApp.fetch(`${URL_SUPABASE}/rest/v1/perfiles?select=rol,activo&id=eq.${datos.user.id}`,
    { headers: sesion }).getContentText())[0];
  if (!yo || !yo.activo || yo.rol !== 'lector') {
    throw new Error(`La cuenta ${props.getProperty('CORREO')} no tiene el rol "lector" (rol actual: ${yo ? yo.rol : 'ninguno'}). Corrígelo en Supabase.`);
  }
  return sesion;
}

// Trae una tabla completa, de 500 en 500
function traer(sesion, consulta) {
  const todo = [];
  for (let desde = 0; ; desde += 500) {
    const r = UrlFetchApp.fetch(`${URL_SUPABASE}/rest/v1/${consulta}&limit=500&offset=${desde}`, { headers: sesion });
    const parte = JSON.parse(r.getContentText());
    todo.push(...parte);
    if (parte.length < 500) return todo;
  }
}

function traerRespuestas(sesion) {
  return traer(sesion, 'levantamientos?select=*,materias_primas(*),perfiles(nombre)&order=recibido_en.asc,id.asc');
}

// ---------- Copia a Sheets ----------
function copiarAHoja() {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(1000)) return;
  try {
    const sesion = iniciarSesion();
    const registros = traerRespuestas(sesion);
    const provincias = porCodigo(traer(sesion, 'provincias?select=codigo,nombre&order=codigo'));
    const cantones = porCodigo(traer(sesion, 'cantones?select=codigo,nombre&order=codigo'));

    const columnas = [
      ['Código', r => r.id],
      ['Fecha', r => Utilities.formatDate(new Date(r.recibido_en), 'America/Guayaquil', 'yyyy-MM-dd HH:mm')],
      ['Técnico', r => r.perfiles.nombre],
      ['Consentimiento', r => r.consentimiento ? 'Si' : 'No'],
      ['Provincia', r => provincias[r.provincia]],
      ['Cantón', r => cantones[r.canton]],
      ...['nombre_negocio', 'tipo_espacio', 'direccion', 'nombre_contacto', 'telefono', 'frecuencia', 'producto_mas_vendido',
        'jovenes', 'interes_rueda', 'observaciones', 'latitud', 'longitud', 'precision_m', 'foto_path'].map(c => [c, r => r[c]]),
      ...[1, 2, 3].flatMap(n => ['nombre', 'categoria', 'unidad', 'precio', 'volumen_semanal', 'estandares', 'plazo_pago', 'proveedor']
        .map(c => [`mp${n}_${c}`, r => (r.materias_primas.find(m => m.orden === n) || {})[c]])),
    ];
    // El apóstrofo guarda el texto tal cual: conserva el 0 de los teléfonos y evita fórmulas
    const celda = v => v === null || v === undefined ? '' : typeof v === 'string' ? "'" + v : v;
    const filas = [columnas.map(c => c[0]), ...registros.map(r => columnas.map(c => celda(c[1](r))))];

    const libro = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('HOJA_ID'));
    const hoja = libro.getSheetByName(HOJA) || libro.insertSheet(HOJA);

    // Protección: si faltan respuestas que ya estaban en la hoja, no se sobrescribe
    if (hoja.getLastRow() > 1) {
      const nuevos = new Set(registros.map(r => r.id));
      const faltan = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues().filter(f => f[0] && !nuevos.has(f[0]));
      if (faltan.length) throw new Error(`Faltan ${faltan.length} respuestas en Supabase que sí están en la hoja. No se modificó la hoja.`);
    }
    hoja.getRange(1, 1, filas.length, columnas.length).setValues(filas);
    hoja.setFrozenRows(1);
  } finally {
    candado.releaseLock();
  }
}

function porCodigo(lista) {
  return Object.fromEntries(lista.map(x => [x.codigo, x.nombre]));
}

// ---------- Respaldo en Drive (nunca borra nada) ----------
function respaldar() {
  const inicio = Date.now();
  const sesion = iniciarSesion();
  const carpeta = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('CARPETA_ID'));
  const registros = traerRespuestas(sesion);

  // Un archivo de datos por día; se actualiza durante el día, pero nunca con menos respuestas
  const nombre = 'datos_' + Utilities.formatDate(new Date(), 'America/Guayaquil', 'yyyy-MM-dd') + '.json';
  const contenido = JSON.stringify({
    levantamientos: registros,
    perfiles: traer(sesion, 'perfiles?select=*&order=id'),
    historial: traer(sesion, 'historial?select=*&order=id'),
  });
  const previos = carpeta.getFilesByName(nombre);
  if (!previos.hasNext()) {
    carpeta.createFile(nombre, contenido, 'application/json');
  } else {
    const previo = previos.next();
    const antes = JSON.parse(previo.getBlob().getDataAsString()).levantamientos.length;
    if (registros.length >= antes) previo.setContent(contenido);
    else throw new Error('Hay menos respuestas que en el respaldo de hoy. No se sobrescribió.');
  }

  // Fotos que todavía no estén en Drive
  const existentes = new Set();
  const archivos = carpeta.getFiles();
  while (archivos.hasNext()) existentes.add(archivos.next().getName());

  let fallidas = 0;
  for (const r of registros) {
    if (!r.foto_path) continue;
    const archivo = 'foto_' + r.id + '.jpg';
    if (existentes.has(archivo)) continue;
    if (Date.now() - inicio > 4.5 * 60 * 1000) break;   // lo que falte se copia en la siguiente hora
    const res = UrlFetchApp.fetch(`${URL_SUPABASE}/storage/v1/object/authenticated/fotos/${r.foto_path}`,
      { headers: sesion, muteHttpExceptions: true });
    if (res.getResponseCode() === 200) carpeta.createFile(res.getBlob().setName(archivo));
    else fallidas++;
  }
  if (fallidas) throw new Error(`No se pudieron respaldar ${fallidas} fotos.`);
}