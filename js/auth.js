// Inicio de sesión, protección de páginas y cierre de sesión.

function paginaSegunRol(perfil) {
  return perfil.rol === 'admin' ? 'admin.html' : 'formulario.html';
}

// Devuelve el perfil del usuario con sesión, o null si no hay sesión.
async function obtenerPerfil() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return null;
  const { data, error } = await db.from('perfiles')
    .select('id, nombre, rol, activo')
    .eq('id', session.user.id)
    .maybeSingle();
  if (error) throw error;
  if (!data || !data.activo) {
    await db.auth.signOut({ scope: 'local' });
    return null;
  }
  return data;
}

// Para las páginas privadas. rolRequerido es opcional.
async function protegerPagina(rolRequerido) {
  const aviso = document.getElementById('aviso');
  try {
    const perfil = await obtenerPerfil();
    if (!perfil) { location.replace('index.html'); return null; }
    if (rolRequerido && perfil.rol !== rolRequerido) {
      location.replace(paginaSegunRol(perfil));
      return null;
    }
    document.getElementById('nombre-usuario').textContent = perfil.nombre;
    document.getElementById('salir').addEventListener('click', async () => {
      await db.auth.signOut({ scope: 'local' });
      location.replace('index.html');
    });
    document.body.classList.remove('cargando');
    return perfil;
  } catch (e) {
    document.body.classList.remove('cargando');
    aviso.textContent = 'No se pudo conectar. Revisa tu internet y recarga la página.';
    return null;
  }
}

function prepararLogin() {
  const form = document.getElementById('form-login');
  const aviso = document.getElementById('aviso');
  const boton = form.querySelector('button');

  // Si ya hay sesión, entra directamente
  obtenerPerfil()
    .then(p => { if (p) location.replace(paginaSegunRol(p)); })
    .catch(() => {});

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    aviso.textContent = '';
    boton.disabled = true;
    boton.textContent = 'Entrando…';
    try {
      const { error } = await db.auth.signInWithPassword({
        email: form.correo.value.trim(),
        password: form.clave.value,
      });
      if (error) {
        aviso.textContent = error.code === 'invalid_credentials'
          ? 'Correo o contraseña incorrectos.'
          : 'No se pudo iniciar sesión: ' + error.message;
        return;
      }
      const perfil = await obtenerPerfil();
      if (perfil) location.replace(paginaSegunRol(perfil));
      else aviso.textContent = 'Tu usuario no está activo. Habla con la administración.';
    } catch (e) {
      aviso.textContent = 'No se pudo conectar. Revisa tu internet e inténtalo otra vez.';
    } finally {
      boton.disabled = false;
      boton.textContent = 'Entrar';
    }
  });
}