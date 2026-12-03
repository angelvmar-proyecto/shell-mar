// ===== AGREGAR NUEVO REGISTRO =====
function abrirModalAgregar() {
  if (!columnas.length) { alertSeguro('Carga un Excel primero'); return; }
  
  const prev = document.getElementById('modalAgregar');
  if (prev) prev.remove();

  let inputsHtml = '';
  columnas.forEach(col => {
    if (col === '_hoja_origen') return;
    inputsHtml += `
      <div style="margin-bottom:8px;">
        <label style="display:block; font-size:0.85em; color:#555; margin-bottom:2px;">${escapeHtml(col)}</label>
        <input type="text" id="new_${escapeAttr(col)}" style="width:100%; padding:4px; border:1px solid #ccc; border-radius:4px; font-size:0.9em;">
      </div>`;
  });

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.id = 'modalAgregar';
  modal.style.display = 'block';
  modal.innerHTML = `
    <div class="modal-content" style="max-width:600px;">
      <span class="close" onclick="cerrarModalAgregar()">&times;</span>
      <h3>➕ Agregar Nuevo Hotel</h3>
      <div style="max-height:60vh; overflow-y:auto; padding-right:10px; margin-bottom:15px;">
        ${inputsHtml}
      </div>
      <div style="display:flex; gap:10px; justify-content:flex-end;">
        <button onclick="cerrarModalAgregar()" style="background:#ccc; padding:8px 15px; border:none; border-radius:4px; cursor:pointer;">Cancelar</button>
        <button onclick="guardarNuevoRegistro()" style="background:#28a745; color:white; padding:8px 15px; border:none; border-radius:4px; cursor:pointer;">Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

function cerrarModalAgregar() {
  const m = document.getElementById('modalAgregar');
  if (m) m.remove();
}

function guardarNuevoRegistro() {
  const nuevo = {};
  columnas.forEach(col => {
    if (col === '_hoja_origen') return;
    const input = document.getElementById('new_' + col);
    if (input) nuevo[col] = input.value.trim();
  });

  // Validar que al menos el nombre no esté vacío
  const nombreVal = nuevo[columnaNombre] || '';
  if (!nombreVal) { alertSeguro('El campo de nombre no puede estar vacío'); return; }

  guardarParaDeshacer('agregar registro');
  
  nuevo['_hoja_origen'] = 'MANUAL';
  const idx = datosOriginales.length;
  datosOriginales.push(nuevo);

  // Asignar a la carpeta activa (si hay una seleccionada), si no queda sin asignar
  if (carpetaActivaFiltro && carpetaActivaFiltro !== '__SIN_ASIGNAR__') {
    asignaciones.set(idx, carpetaActivaFiltro);
  }

  cerrarModalAgregar();
  filtrarDatos();
  renderizarTabla();
  actualizarEstadisticas();
  renderizarCarpetas();
  programarAutoguardado();
  mostrarToast('✅ Registro agregado', 2500);
}

// ===== BUSCAR EN WEB (DuckDuckGo Lite = solo texto) =====
function buscarEnWeb() {
  let termino = '';
  
  // Si hay exactamente 1 seleccionado, usar su nombre
  if (seleccionados.size === 1) {
    const idx = Array.from(seleccionados)[0];
    const row = datosFiltrados[idx];
    if (row) termino = row[columnaNombre] || '';
  } else if (seleccionados.size > 1) {
    alertSeguro('Selecciona solo un hotel para buscar en la web');
    return;
  } else {
    // Si no hay selección, pedir el término
    termino = prompt('¿Qué deseas buscar en la web?');
  }

  if (!termino || !termino.trim()) return;

  // Añadir "hotel" para contextualizar la búsqueda
  const query = encodeURIComponent(termino.trim() + ' hotel');
  
  // Abrir DuckDuckGo Lite (versión de solo texto, sin anuncios ni imágenes)
  window.open(`https://lite.duckduckgo.com/lite/?q=${query}`, '_blank');
  mostrarToast('🌐 Abriendo búsqueda web...', 2000);
}

window.abrirModalAgregar = abrirModalAgregar;
window.cerrarModalAgregar = cerrarModalAgregar;
window.guardarNuevoRegistro = guardarNuevoRegistro;
window.buscarEnWeb = buscarEnWeb;
