// Panel de administración: ver, filtrar y descargar las respuestas.
(async function () {
  if (!await protegerPagina('admin')) return;

  const $ = id => document.getElementById(id);
  const filtros = ['f-texto', 'f-provincia', 'f-tecnico', 'f-tipo', 'f-desde', 'f-hasta'].map($);
  let registros = [], visibles = [], provincias = {}, cantones = {}, encuadrar = true, cargando = false;

  const mapa = window.L ? L.map('mapa').setView([-1.6, -78.6], 6) : null;
  let capa;
  if (mapa) {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(mapa);
    capa = L.layerGroup().addTo(mapa);
  }

  function crear(etiqueta, props = {}, ...hijos) {
    const e = Object.assign(document.createElement(etiqueta), props);
    e.append(...hijos);
    return e;
  }
  const fecha = v => new Date(v).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', dateStyle: 'short', timeStyle: 'short' });
  const dia = v => new Date(v).toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });
  const materias = r => [...r.materias_primas].sort((a, b) => a.orden - b.orden);

  // Supabase entrega máximo 1000 filas por consulta: se pide por partes
  async function traerTodo() {
    const todo = [];
    for (let desde = 0; ; desde += 500) {
      const { data, error } = await db.from('levantamientos')
        .select('*, materias_primas(*), perfiles(nombre)')
        .order('recibido_en', { ascending: false }).order('id')
        .range(desde, desde + 499);
      if (error) throw error;
      todo.push(...data);
      if (data.length < 500) return todo;
    }
  }

  function opciones(control, pares) {
    const actual = control.value;
    control.replaceChildren(crear('option', { value: '', textContent: 'Todos' }),
      ...pares.sort((a, b) => a[1].localeCompare(b[1])).map(([v, t]) => crear('option', { value: v, textContent: t })));
    control.value = actual;
  }

  async function cargar() {
    if (cargando) return;
    cargando = true;
    try {
      const [p, c, lista] = await Promise.all([
        db.from('provincias').select('codigo, nombre'),
        db.from('cantones').select('codigo, nombre'),
        traerTodo(),
      ]);
      if (p.error || c.error) throw p.error || c.error;
      provincias = Object.fromEntries(p.data.map(x => [x.codigo, x.nombre]));
      cantones = Object.fromEntries(c.data.map(x => [x.codigo, x.nombre]));
      registros = lista;
      const unicos = (valor, texto) => [...new Map(registros.filter(valor).map(r => [valor(r), texto(r)]))];
      opciones($('f-provincia'), unicos(r => r.provincia, r => provincias[r.provincia]));
      opciones($('f-tecnico'), unicos(r => r.tecnico_id, r => r.perfiles.nombre));
      opciones($('f-tipo'), unicos(r => r.tipo_espacio, r => r.tipo_espacio));
      pintar();
    } catch (e) {
      $('resumen').textContent = 'No se pudieron cargar las respuestas. Revisa tu internet y pulsa "Actualizar". (' + e.message + ')';
    } finally {
      cargando = false;
    }
  }

  function filtrar() {
    const [texto, provincia, tecnico, tipo, desde, hasta] = filtros.map(f => f.value.trim());
    const normal = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    return registros.filter(r => (!provincia || r.provincia === provincia)
      && (!tecnico || r.tecnico_id === tecnico)
      && (!tipo || r.tipo_espacio === tipo)
      && (!desde || dia(r.recibido_en) >= desde)
      && (!hasta || dia(r.recibido_en) <= hasta)
      && (!texto || normal([r.nombre_negocio, r.nombre_contacto, r.telefono, r.direccion, r.producto_mas_vendido,
        ...r.materias_primas.map(m => m.nombre)].join(' ')).includes(normal(texto))));
  }

  function pintar() {
    visibles = filtrar();
    const aceptaron = visibles.filter(r => r.consentimiento).length;
    const interesados = visibles.filter(r => r.interes_rueda === 'Si').length;
    $('resumen').textContent = `${visibles.length} de ${registros.length} respuestas · Aceptaron: ${aceptaron} · Interesados en rueda de negocios: ${interesados} · Actualizado ${new Date().toLocaleTimeString('es-EC')}`;

    $('filas').replaceChildren(...visibles.map(r => {
      const ver = crear('button', { type: 'button', className: 'enlace', textContent: r.nombre_negocio ?? '(No aceptó participar)' });
      ver.addEventListener('click', () => abrir(r));
      return crear('tr', {}, ...[fecha(r.recibido_en), ver, cantones[r.canton] ?? '', r.tipo_espacio ?? '', r.perfiles.nombre, r.interes_rueda ?? '']
        .map(x => crear('td', {}, x)));
    }));

    if (!mapa) return;
    capa.clearLayers();
    const puntos = visibles.filter(r => r.latitud != null && r.longitud != null);
    for (const r of puntos) {
      L.circleMarker([r.latitud, r.longitud], { radius: 8, color: '#fff', weight: 2, fillColor: '#1f5c3d', fillOpacity: 1 })
        .bindTooltip(crear('span', { textContent: r.nombre_negocio }))
        .on('click', () => abrir(r))
        .addTo(capa);
    }
    if (encuadrar && puntos.length) {
      mapa.fitBounds(puntos.map(r => [r.latitud, r.longitud]), { padding: [30, 30], maxZoom: 15 });
      encuadrar = false;
    }
  }

  function datos(pares) {
    return crear('dl', {}, ...pares.filter(([, v]) => v !== null && v !== undefined && v !== '')
      .flatMap(([k, v]) => [crear('dt', { textContent: k }), crear('dd', {}, v instanceof Node ? v : String(v))]));
  }

  async function abrir(r) {
    const ventana = $('detalle');
    const cerrar = crear('button', { type: 'button', textContent: 'Cerrar', className: 'secundario' });
    cerrar.addEventListener('click', () => ventana.close());
    const foto = crear('div');
    const enlace = r.latitud == null ? null : crear('a', { target: '_blank', rel: 'noopener',
      href: `https://www.google.com/maps?q=${r.latitud},${r.longitud}`, textContent: 'Abrir en Google Maps' });

    ventana.replaceChildren(cerrar,
      crear('h2', { textContent: r.nombre_negocio ?? 'No aceptó participar' }),
      datos([['Fecha', fecha(r.recibido_en)], ['Técnico', r.perfiles.nombre], ['Consentimiento', r.consentimiento ? 'Si' : 'No'],
        ['Provincia', provincias[r.provincia]], ['Cantón', cantones[r.canton]], ['Tipo de espacio', r.tipo_espacio],
        ['Dirección', r.direccion], ['Contacto', r.nombre_contacto], ['Teléfono', r.telefono], ['Frecuencia', r.frecuencia],
        ['Producto que más vende', r.producto_mas_vendido], ['Jóvenes que proveen', r.jovenes],
        ['Rueda de negocios', r.interes_rueda], ['Observaciones', r.observaciones], ['Ubicación', enlace]]),
      ...materias(r).flatMap(m => [crear('h3', { textContent: `Materia prima ${m.orden}: ${m.nombre}` }),
        datos([['Categoría', m.categoria], ['Unidad', m.unidad], ['Precio de compra', m.precio], ['Volumen semanal', m.volumen_semanal],
          ['Estándares', m.estandares], ['Plazo de pago', m.plazo_pago], ['Proveedor', m.proveedor]])]),
      foto);
    ventana.showModal();
    ventana.scrollTop = 0;

    if (r.foto_path) {
      foto.textContent = 'Cargando foto…';
      const { data, error } = await db.storage.from('fotos').createSignedUrl(r.foto_path, 3600);
      if (error) { foto.textContent = 'No se pudo cargar la foto.'; return; }
      foto.replaceChildren(crear('a', { href: data.signedUrl, target: '_blank', rel: 'noopener' },
        crear('img', { src: data.signedUrl, alt: 'Fotografía del espacio', className: 'vista' })));
    }
  }

  function descargar() {
    const columnas = [
      ['Código', r => r.id], ['Fecha', r => fecha(r.recibido_en)], ['Técnico', r => r.perfiles.nombre],
      ['Consentimiento', r => r.consentimiento ? 'Si' : 'No'], ['Provincia', r => provincias[r.provincia]], ['Cantón', r => cantones[r.canton]],
      ...['nombre_negocio', 'tipo_espacio', 'direccion', 'nombre_contacto', 'telefono', 'frecuencia', 'producto_mas_vendido',
        'jovenes', 'interes_rueda', 'observaciones', 'latitud', 'longitud', 'precision_m', 'foto_path'].map(c => [c, r => r[c]]),
      ...[1, 2, 3].flatMap(n => ['nombre', 'categoria', 'unidad', 'precio', 'volumen_semanal', 'estandares', 'plazo_pago', 'proveedor']
        .map(c => [`mp${n}_${c}`, r => r.materias_primas.find(m => m.orden === n)?.[c]])),
    ];
    // El apóstrofo evita que Excel ejecute como fórmula un texto escrito en el formulario
    const celda = v => {
      let s = String(v ?? '');
      if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    const csv = [columnas.map(c => celda(c[0])), ...visibles.map(r => columnas.map(c => celda(c[1](r))))].map(f => f.join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    crear('a', { href: url, download: `respuestas_${dia(Date.now())}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  filtros.forEach(f => f.addEventListener('input', () => { encuadrar = true; pintar(); }));
  $('limpiar').addEventListener('click', () => { filtros.forEach(f => f.value = ''); encuadrar = true; pintar(); });
  $('actualizar').addEventListener('click', cargar);
  $('descargar').addEventListener('click', descargar);
  setInterval(() => { if (!document.hidden) cargar(); }, 60000);   // se actualiza solo cada minuto
  cargar();
})();