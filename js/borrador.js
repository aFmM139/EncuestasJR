// Borrador guardado en el teléfono (IndexedDB), incluida la foto.
const Borrador = (() => {
  let conexion;
  function abrir() {
    conexion ??= new Promise((ok, mal) => {
      const pedido = indexedDB.open('joven-rural', 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore('borradores');
      pedido.onsuccess = () => ok(pedido.result);
      pedido.onerror = () => mal(pedido.error);
    });
    return conexion;
  }
  async function operar(modo, accion) {
    const base = await abrir();
    return new Promise((ok, mal) => {
      const tx = base.transaction('borradores', modo);
      const pedido = accion(tx.objectStore('borradores'));
      tx.oncomplete = () => ok(pedido.result);
      tx.onerror = tx.onabort = () => mal(tx.error);
    });
  }
  return {
    leer: (usuario) => operar('readonly', s => s.get(usuario)),
    guardar: (usuario, datos) => operar('readwrite', s => s.put(datos, usuario)),
    borrar: (usuario) => operar('readwrite', s => s.delete(usuario)),
  };
})();