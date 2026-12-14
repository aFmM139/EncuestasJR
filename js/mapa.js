// Mapa para marcar el negocio. Devuelve funciones para mostrar y redibujar.
function crearMapa(contenedor, alCambiar) {
  const info = document.createElement('p');
  info.className = 'ayuda';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'secundario';
  boton.textContent = '📍 Usar mi ubicación';
  const caja = document.createElement('div');
  caja.className = 'mapa';
  contenedor.append(boton, caja, info);

  const mapa = window.L ? L.map(caja).setView([-1.6, -78.6], 6) : null;
  let pin = null;
  if (mapa) {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap',
    }).addTo(mapa);
    mapa.on('click', e => elegir(e.latlng.lat, e.latlng.lng, null));
  } else {
    caja.textContent = 'El mapa no cargó. Puedes usar el botón de ubicación.';
  }

  function mostrar(punto) {
    if (!punto) {
      if (pin) { pin.remove(); pin = null; }
      info.textContent = 'Pulsa el botón o toca el mapa sobre el negocio.';
      return;
    }
    if (mapa) {
      if (!pin) {
        pin = L.marker([punto.latitud, punto.longitud], { draggable: true }).addTo(mapa);
        pin.on('dragend', () => { const p = pin.getLatLng(); elegir(p.lat, p.lng, null); });
      }
      pin.setLatLng([punto.latitud, punto.longitud]);
      mapa.setView([punto.latitud, punto.longitud], Math.max(mapa.getZoom(), 16));
    }
    info.textContent = `Marcado: ${punto.latitud.toFixed(6)}, ${punto.longitud.toFixed(6)}`
      + (punto.precision_m ? ` (precisión ±${Math.round(punto.precision_m)} m)` : '')
      + '. Puedes mover el pin.';
  }

  function elegir(latitud, longitud, precision_m) {
    if (contenedor.closest('fieldset:disabled')) return;
    const punto = { latitud, longitud: ((longitud + 540) % 360) - 180, precision_m };
    mostrar(punto);
    alCambiar(punto);
  }

  boton.addEventListener('click', () => {
    info.textContent = 'Buscando tu ubicación…';
    navigator.geolocation.getCurrentPosition(
      p => elegir(p.coords.latitude, p.coords.longitude, p.coords.accuracy),
      () => { info.textContent = 'No se pudo obtener la ubicación. Activa el GPS y el permiso, o toca el mapa.'; },
      { enableHighAccuracy: true, timeout: 20000 });
  });

  return { mostrar, redibujar: () => mapa && mapa.invalidateSize() };
}