// Preguntas, reglas y pantalla del formulario.
const PLAZOS = ['Inmediato', '1-5 dias de plazo', '6 - 14 dias plazo', '15 - 30 dias plazo', '31 - 90 dias plazo', 'mas de 90 dias de plazo'];
const PROVEEDORES = ['Persona natural / productor de campo', 'Centro de acopio', 'Mercado distribuidor mayorista', 'Empresa privada', 'Producción propia'];
const CATEGORIAS = ['Producto en fresco', 'Producto procesado o empaquetado', 'Al granel como arroz maiz etc.'];
const HINT_ESTANDARES = 'Mencionar si existe condiciones mínimas para la compra de la materia prima como "Certificaciones, grado de madurez, color, dulzor, empaque específico, tamaño de la caja, tiempos de entrega etc." De no tener escribir NA.';

// [campo, pregunta, tipo, extras]
function preguntasMateria(n) {
  const nombres = [
    ['¿Cuál es la materia prima que más requiere?', '¿En forma general cuál es la materia prima o insumo que su negocio requiere en mayor cantidad?'],
    ['¿Cuál es la segunda materia prima que más requiere?', 'Indique cual es el segundo producto con mayor venta. En caso de no tener escriba NA'],
    ['Cuál es la tercer materia prima que más requiere?', 'Indique cual es el tercer producto con mayor venta. En caso de no tener escriba NA'],
  ][n - 1];
  const unidades = n === 1
    ? ['Unidad o paquete', 'Kilos', 'Libras', 'Litros', 'Fundas', 'Caja', 'Balde', 'Quintal 100lb', 'Saco', 'Arroba', 'Tonelada', 'Otro']
    : ['Unidad', 'Kilos', 'Libras', 'Litros', 'Fundas', 'Caja', 'Balde', 'Quintal', 'Arroba', 'Tonelada', 'Otro'];
  return [
    [`mp${n}_nombre`, nombres[0], 'texto', { ayuda: nombres[1] }],
    [`mp${n}_categoria`, n === 1 ? 'Categoría de materia P1' : `Categoría de materia Prima ${n}`, 'lista', { opciones: CATEGORIAS }],
    [`mp${n}_unidad`, `Unidad de medida de la materia prima ${n}`, 'lista', { opciones: unidades, ayuda: '¿Normalmente en qué presentación compra esta materia prima?' }],
    [`mp${n}_precio`, `¿A qué precio compra la Materia Prima ${n}?`, 'decimal', { positivo: true }],
    [`mp${n}_volumen_semanal`, `Volumen estimado requerido de Materia Prima ${n} en cantidad semanal`, 'decimal', { ayuda: '¿Cuantos, kilos, libras, litros, quintales.... etc. requiere comprar de forma semanal?' }],
    [`mp${n}_estandares`, n === 1 ? 'Estandares exigidos para la Materia Prima1' : `Estandares exigidos para la venta P${n}`, 'texto', { ayuda: HINT_ESTANDARES }],
    [`mp${n}_plazo_pago`, n === 1 ? 'Plazo de pago MP1' : `Plazo de pago P${n}`, 'lista', { opciones: n === 1 ? PLAZOS.map(p => p === '1-5 dias de plazo' ? [p, '1- 5 dias de plazo'] : p) : PLAZOS }],
    [`mp${n}_proveedor`, n === 1 ? '¿Quien es el proveedor de esta materia Prima 1?' : `¿Quien es el proveedor de esta materia prima P${n}?`, 'lista', { opciones: n === 1 ? PROVEEDORES.map(p => p === 'Producción propia' ? [p, 'Producción propia (plantaciones de la misma empresa)'] : p) : PROVEEDORES }],
  ];
}

const SECCIONES = [
  ['Provincia del levantamiento', [
    ['provincia', 'Provincia', 'lista', { opciones: [] }],
    ['canton', 'Cantón', 'lista', { opciones: [] }],
  ]],
  ['Datos del espacio comercial', [
    ['nombre_negocio', 'Nombre de la empresa o negocio', 'texto'],
    ['tipo_espacio', 'Tipo de espacio', 'lista', { opciones: ['Empresa procesadora de materia prima', 'Servicios de hospedaje y hoteles', 'Comedor y Restaurantes', 'Cafeterías', 'Bares y discotecas', 'Otros'] }],
    ['direccion', 'Dirección', 'texto', { ayuda: 'Calle principal, calle secundaria y referencia' }],
    ['nombre_contacto', 'Nombre del dueño, gerente o punto focal', 'texto'],
    ['telefono', 'Teléfono del dueño, gerente o punto focal', 'telefono'],
    ['frecuencia', 'Frecuencia de operación de la empresa', 'lista', { ayuda: 'Indique con qué frecuencia opera el espacio comercial', opciones: ['Todos los días', 'Solo de lunes a viernes', 'Solo fines de semana', 'Una vez por semana', 'Cada quince días u ocasionalmente'] }],
    ['producto_mas_vendido', '¿Cual es el producto que más vende su negocio en general?', 'texto', { ayuda: 'En un restaurante puede ser "almuerzos" en una dulcería puede ser "chocolate con almendras" o el Giro de negocio como Empresa de Snacks como papas fritas y chifles, destilería, industria láctea etc' }],
  ]],
  ['Materia prima 1', preguntasMateria(1)],
  ['Materia prima 2', preguntasMateria(2)],
  ['Materia prima 3', preguntasMateria(3)],
  ['Participación de Jóvenes e interés de colaborar', [
    ['jovenes', '¿Cuántos jóvenes (18-29 años) estan proveyendo a este espacio?', 'entero'],
    ['interes_rueda', '¿El espacio tiene interés en participar como comprador en una rueda de negocios?', 'lista', { opciones: ['Si', 'No', 'No lo sabe'] }],
    ['observaciones', 'Observaciones', 'area', { opcional: true }],
  ]],
];

const esNA = v => /^\s*n\.?\s*a\.?\s*$/i.test(v ?? '');

function crear(etiqueta, props = {}, ...hijos) {
  const e = Object.assign(document.createElement(etiqueta), props);
  e.append(...hijos);
  return e;
}

(async function iniciar() {
  const perfil = await protegerPagina();
  if (!perfil) return;

  const form = document.getElementById('formulario');
  const estadoBorrador = document.getElementById('estado-borrador');
  const estadoEnvio = document.getElementById('estado-envio');
  const campos = {};   // nombre -> { caja, control, error }
  let borrador, mapa, enviando = false, cantones = [];

  const nuevoBorrador = () => ({ id: crypto.randomUUID(), iniciado_en: new Date().toISOString(), valores: {}, punto: null, foto: null, fotoId: null, pendiente: null });

  // ---------- Construcción de la pantalla ----------
  const cuerpo = crear('fieldset', { className: 'cuerpo' });
  form.append(cuerpo);

  function envolver(nombre, pregunta, ayuda, control) {
    const error = crear('p', { className: 'error' });
    const caja = crear('div', { className: 'campo' }, crear('label', { htmlFor: nombre, textContent: pregunta }));
    if (ayuda) caja.append(crear('p', { className: 'ayuda', textContent: ayuda }));
    caja.append(control, error);
    campos[nombre] = { caja, control, error };
    return caja;
  }

  function llenarLista(control, opciones) {
    control.replaceChildren(crear('option', { value: '', textContent: 'Elige una opción' }),
      ...opciones.map(o => Array.isArray(o) ? crear('option', { value: o[0], textContent: o[1] }) : crear('option', { value: o, textContent: o })));
  }

  function pregunta([nombre, texto, tipo, extra = {}]) {
    let control;
    if (tipo === 'lista') { control = crear('select'); llenarLista(control, extra.opciones); }
    else if (tipo === 'area') control = crear('textarea', { rows: 3 });
    else control = crear('input', { type: tipo === 'telefono' ? 'tel' : 'text', inputMode: { decimal: 'decimal', entero: 'numeric', telefono: 'numeric' }[tipo] ?? 'text', autocomplete: 'off' });
    control.id = control.name = nombre;
    return envolver(nombre, texto, extra.ayuda, control);
  }

  cuerpo.append(crear('p', { className: 'lectura', textContent: 'LEER AL ENTREVISTADO: Buenos días/tardes. Soy técnico del Proyecto Jóven Rural. Estamos levantando información sobre espacios comerciales para generar oportunidades de mercado. ¿Nos autoriza a hacerle unas preguntas y registrar su nombre y teléfono de contacto para futuras ruedas de negocios? Sus datos serán confidenciales.' }));
  cuerpo.append(pregunta(['consentimiento', '¿El entrevistado aceptó proporcionar la información?', 'lista', { opciones: ['Si', 'No'] }]));
  const sinPermiso = crear('p', { className: 'lectura', hidden: true, textContent: 'El entrevistado no aceptó participar. Agradezca por su tiempo y envíe el formulario.' });
  cuerpo.append(sinPermiso);

  const resto = crear('div', { hidden: true });
  cuerpo.append(resto);
  for (const [titulo, lista] of SECCIONES) {
    resto.append(crear('section', {}, crear('h2', { textContent: titulo }), ...lista.map(pregunta)));
  }

  const cajaMapa = crear('div');
  resto.append(crear('section', {}, crear('h2', { textContent: 'Ubicación del espacio' }), envolver('punto', 'Ubicación del espacio', '', cajaMapa)));

  const archivo = crear('input', { id: 'foto', type: 'file', accept: 'image/*' });
  archivo.setAttribute('capture', 'environment');
  const vista = crear('img', { className: 'vista', alt: 'Foto elegida', hidden: true });
  resto.append(crear('section', {}, crear('h2', { textContent: 'Fotografía del espacio' }), envolver('foto', 'Fotografía del espacio', '', crear('div', {}, archivo, vista))));

  const enviar = crear('button', { type: 'submit', textContent: 'Enviar formulario' });
  form.append(enviar);

  // ---------- Borrador ----------
  let cola = Promise.resolve();
  function guardar() {
    cola = cola.then(() => Borrador.guardar(perfil.id, borrador))
      .then(() => { estadoBorrador.textContent = 'Borrador guardado en este dispositivo.'; estadoBorrador.classList.remove('mal'); })
      .catch(() => { estadoBorrador.textContent = '⚠️ No se puede guardar el borrador en este dispositivo. No cierres la página y usa el navegador normal (no privado).'; estadoBorrador.classList.add('mal'); });
    return cola;
  }

  function actualizarCantones() {
    const actual = borrador.valores.canton ?? '';
    llenarLista(campos.canton.control, cantones.filter(c => c.provincia === borrador.valores.provincia).map(c => [c.codigo, c.nombre]));
    campos.canton.control.value = actual;
  }

  function actualizarVisibles() {
    const v = borrador.valores;
    resto.hidden = v.consentimiento !== 'Si';
    sinPermiso.hidden = v.consentimiento !== 'No';
    for (const n of [2, 3]) {
      const oculto = !v[`mp${n}_nombre`]?.trim() || esNA(v[`mp${n}_nombre`]);
      for (const [nombre] of preguntasMateria(n).slice(1)) campos[nombre].caja.hidden = oculto;
    }
    mapa?.redibujar();
  }

  let urlVista;
  function mostrarFoto() {
    if (urlVista) URL.revokeObjectURL(urlVista);
    vista.hidden = !borrador.foto;
    if (borrador.foto) vista.src = urlVista = URL.createObjectURL(borrador.foto);
  }

  function pintar() {
    for (const [nombre, c] of Object.entries(campos)) {
      if (c.control.matches('input, select, textarea')) c.control.value = borrador.valores[nombre] ?? '';
      c.error.textContent = '';
    }
    archivo.value = '';
    actualizarCantones();
    actualizarVisibles();
    mapa.mostrar(borrador.punto);
    mostrarFoto();
    cuerpo.disabled = Boolean(borrador.pendiente);
    enviar.textContent = borrador.pendiente ? 'Reintentar envío' : 'Enviar formulario';
  }

  form.addEventListener('input', (e) => {
    const { name, value } = e.target;
    if (!name || borrador.pendiente) return;
    borrador.valores[name] = value;
    if (name === 'provincia') { borrador.valores.canton = ''; actualizarCantones(); }
    campos[name].error.textContent = '';
    actualizarVisibles();
    guardar();
  });

  // Reduce la foto a 2048 px como máximo, igual que en Kobo
  async function reducir(file) {
    const imagen = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const escala = Math.min(1, 2048 / Math.max(imagen.width, imagen.height));
    const lienzo = crear('canvas', { width: Math.round(imagen.width * escala), height: Math.round(imagen.height * escala) });
    lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    return new Promise((ok, mal) => lienzo.toBlob(b => b ? ok(b) : mal(new Error('foto')), 'image/jpeg', 0.82));
  }

  archivo.addEventListener('change', async () => {
    if (!archivo.files[0]) return;
    enviar.disabled = true;
    try {
      borrador.foto = await reducir(archivo.files[0]);
      borrador.fotoId = crypto.randomUUID();
      campos.foto.error.textContent = '';
      mostrarFoto();
      await guardar();
    } catch {
      campos.foto.error.textContent = 'No se pudo leer esa imagen. Toma la foto otra vez.';
    } finally {
      enviar.disabled = false;
    }
  });

  // ---------- Validación ----------
  function validar() {
    const v = borrador.valores;
    const errores = {};
    const texto = n => (v[n] ?? '').trim();
    const revisar = ([nombre, , tipo, extra = {}]) => {
      const valor = texto(nombre);
      if (!valor) { if (!extra.opcional) errores[nombre] = 'Este campo es obligatorio.'; return; }
      if (tipo === 'telefono' && !/^\d{9,10}$/.test(valor)) errores[nombre] = 'Escribe 9 o 10 números, sin espacios.';
      if (tipo === 'entero' && !/^\d{1,6}$/.test(valor)) errores[nombre] = 'Escribe un número entero (0 o más).';
      if (tipo === 'decimal') {
        if (!/^\d+([.,]\d+)?$/.test(valor) || /^[1-9]\d{0,2}[.,]\d{3}$/.test(valor)) errores[nombre] = 'Escribe solo el número, sin separador de miles. Ejemplo: 1500 o 2,5';
        else if (extra.positivo && !(Number(valor.replace(',', '.')) > 0)) errores[nombre] = 'El precio debe ser mayor a 0.';
      }
    };
    revisar(['consentimiento', '', 'lista']);
    if (v.consentimiento === 'Si') {
      for (const [titulo, lista] of SECCIONES) {
        const n = Number(titulo.match(/^Materia prima (\d)/)?.[1] ?? 0);
        if (n > 1 && esNA(v[`mp${n}_nombre`])) continue;
        lista.forEach(revisar);
      }
      if (!borrador.punto) errores.punto = 'Marca el negocio en el mapa.';
      if (!borrador.foto) errores.foto = 'Toma la fotografía del espacio.';
    }
    for (const [nombre, c] of Object.entries(campos)) c.error.textContent = errores[nombre] ?? '';
    const primero = Object.keys(campos).find(n => errores[n]);
    if (primero) campos[primero].caja.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return !primero;
  }

  function armarEnvio() {
    const v = borrador.valores;
    const base = { id: borrador.id, iniciado_en: borrador.iniciado_en, consentimiento: v.consentimiento === 'Si' };
    if (!base.consentimiento) return base;
    const t = n => (v[n] ?? '').trim();
    const num = n => Number(t(n).replace(',', '.'));
    const materias = [1, 2, 3].filter(n => !esNA(t(`mp${n}_nombre`))).map(n => ({
      orden: n, nombre: t(`mp${n}_nombre`), categoria: t(`mp${n}_categoria`), unidad: t(`mp${n}_unidad`),
      precio: num(`mp${n}_precio`), volumen_semanal: num(`mp${n}_volumen_semanal`),
      estandares: t(`mp${n}_estandares`), plazo_pago: t(`mp${n}_plazo_pago`), proveedor: t(`mp${n}_proveedor`),
    }));
    for (const n of ['provincia', 'canton', 'nombre_negocio', 'tipo_espacio', 'direccion', 'nombre_contacto', 'telefono', 'frecuencia', 'producto_mas_vendido', 'interes_rueda']) base[n] = t(n);
    return { ...base, ...borrador.punto, jovenes: num('jovenes'), observaciones: t('observaciones') || null,
      foto_path: `${perfil.id}/${borrador.id}/${borrador.fotoId}.jpg`, materias };
  }

  // ---------- Envío ----------
  async function procesar() {
    if (enviando) return;
    if (!borrador.pendiente) {
      if (!validar()) { estadoEnvio.textContent = 'Revisa los campos marcados en rojo.'; return; }
      borrador.pendiente = armarEnvio();   // se congela para que los reintentos sean idénticos
    }
    enviando = true;
    enviar.disabled = true;
    cuerpo.disabled = true;
    await guardar();
    const r = await enviarFormulario(borrador.pendiente, borrador.foto, m => { estadoEnvio.textContent = m + ' No cierres la página.'; });
    enviando = false;
    enviar.disabled = false;

    if (r.ok) {
      await cola;
      await Borrador.borrar(perfil.id).catch(() => {});
      borrador = null;
      form.hidden = true;
      estadoEnvio.textContent = estadoBorrador.textContent = '';
      document.getElementById('exito').hidden = false;
      scrollTo(0, 0);
      return;
    }
    if (r.rechazado) {
      borrador.pendiente = null;
      // Ya existe otra versión con este código: se enviará como registro nuevo para no perderla
      if (r.mensaje.startsWith('CONFLICTO')) borrador.id = crypto.randomUUID();
      estadoEnvio.textContent = `No se guardó: ${r.mensaje}. Tus datos siguen aquí; revisa y vuelve a enviar.`;
    } else {
      estadoEnvio.textContent = 'No se pudo confirmar el envío. Tus datos siguen guardados. Busca señal y pulsa "Reintentar envío".';
    }
    await guardar();
    cuerpo.disabled = Boolean(borrador.pendiente);
    enviar.textContent = borrador.pendiente ? 'Reintentar envío' : 'Enviar formulario';
  }

  form.addEventListener('submit', e => { e.preventDefault(); procesar(); });
  addEventListener('online', () => { if (borrador?.pendiente) procesar(); });
  addEventListener('beforeunload', e => { if (enviando) e.preventDefault(); });

  document.getElementById('nuevo').addEventListener('click', () => {
    borrador = nuevoBorrador();
    document.getElementById('exito').hidden = true;
    form.hidden = false;
    pintar();
    scrollTo(0, 0);
  });

  // ---------- Arranque ----------
  mapa = crearMapa(cajaMapa, punto => { borrador.punto = punto; campos.punto.error.textContent = ''; guardar(); });

  try {
    const [p, c] = await Promise.all([
      db.from('provincias').select('codigo, nombre').order('nombre'),
      db.from('cantones').select('codigo, provincia, nombre').order('nombre'),
    ]);
    if (p.error || c.error || !p.data.length || !c.data.length) throw new Error('catálogos');
    llenarLista(campos.provincia.control, p.data.map(x => [x.codigo, x.nombre]));
    cantones = c.data;
  } catch {
    estadoEnvio.textContent = 'No se pudieron cargar las provincias. Revisa tu internet y recarga la página.';
    form.hidden = true;
    return;
  }

  try { borrador = await Borrador.leer(perfil.id); } catch { /* guardar() mostrará el aviso */ }
  const recuperado = Boolean(borrador);
  borrador ??= nuevoBorrador();
  navigator.storage?.persist?.();
  pintar();
  if (recuperado) estadoBorrador.textContent = 'Recuperamos el formulario que estabas llenando.';
})();