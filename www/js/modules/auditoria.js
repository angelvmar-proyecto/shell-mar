// ===== MÓDULO DE AUDITORÍA =====
// Detecta problemas comunes en los datos cargados

let indicesAuditoria = null;

function auditarDatos() {
  if (!datosOriginales.length) { alertSeguro('Carga datos primero'); return; }

  const findCol = (...patterns) => columnas.find(c => patterns.some(p => c.toLowerCase().includes(p)));
  const colNom = columnaNombre || findCol('nombre', 'name', 'hotel');
  const colLat = findCol('lat');
  const colLng = columnas.find(c => c.toLowerCase() === 'lng' || c.toLowerCase() === 'lon' || c.toLowerCase().includes('longitud'));
  const colZona = findCol('zona');
  const colDir = findCol('direcc', 'address');
  const colEst = findCol('estrella', 'star');
  const colGrupo = findCol('grupo', 'complejo', 'cadena', 'chain');

  if (!colNom) { alertSeguro('No se detectó la columna de nombre. Asigna una "Columna Nombre" antes de auditar.'); return; }

  const coordMap = new Map();
  if (colLat && colLng) {
    datosOriginales.forEach((row, i) => {
      const lat = String(row[colLat] || '').trim();
      const lng = String(row[colLng] || '').trim();
      if (!lat || !lng || lat === '0' || lng === '0') return;
      const key = `${lat}|${lng}`;
      if (!coordMap.has(key)) coordMap.set(key, []);
      coordMap.get(key).push(i);
    });
  }

  const abrevAmbiguas = /\b(PM|RM|CUN|PDC|PA|P\.M\.|R\.M\.|P\.A\.)\b/;
  const abreviaturasMap = {
    'PM': 'Playa Mujeres / Puerto Morelos',
    'RM': 'Riviera Maya',
    'CUN': 'Cancún',
    'PDC': 'Playa del Carmen',
    'PA': 'Puerto Aventuras',
    'P.M.': 'Playa Mujeres / Puerto Morelos',
    'R.M.': 'Riviera Maya',
    'P.A.': 'Puerto Aventuras'
  };

  const hallazgos = [];

  datosOriginales.forEach((row, i) => {
    const flags = [];
    const nombre = String(row[colNom] || '').trim();
    const zona = colZona ? String(row[colZona] || '').trim() : '';
    const dir = colDir ? String(row[colDir] || '').trim() : '';
    const lat = colLat ? String(row[colLat] || '').trim() : '';
    const lng = colLng ? String(row[colLng] || '').trim() : '';
    const est = colEst ? parseFloat(String(row[colEst]).replace(',', '.')) : null;
    const grupo = colGrupo ? String(row[colGrupo] || '').trim() : '';

    // R1: Conflicto geográfico (zona vs dirección)
    if (zona && dir) {
      const zonaL = zona.toLowerCase();
      const dirL = dir.toLowerCase();
      if (zonaL.includes('costa mujeres') && (dirL.includes('isla mujeres') || dirL.includes('la gloria'))) {
        flags.push({ tipo: 'error', regla: 'Geografía', msg: 'Dirección dice Isla Mujeres/La Gloria pero zona es Costa Mujeres' });
      }
      if (zonaL.includes('costa mujeres') && dirL.includes('puerto morelos')) {
        flags.push({ tipo: 'error', regla: 'Geografía', msg: 'Dirección dice Puerto Morelos pero zona es Costa Mujeres' });
      }
      if (zonaL.includes('riviera maya') && dirL.includes('costa mujeres')) {
        flags.push({ tipo: 'error', regla: 'Geografía', msg: 'Dirección dice Costa Mujeres pero zona es Riviera Maya' });
      }
      if (zonaL.includes('playa mujeres') && dirL.includes('puerto morelos')) {
        flags.push({ tipo: 'error', regla: 'Geografía', msg: 'Dirección dice Puerto Morelos pero zona es Playa Mujeres' });
      }
    }

    // R2: Abreviatura ambigua
    if (nombre && nombre.length < 30) {
      const match = nombre.toUpperCase().match(abrevAmbiguas);
      if (match && abreviaturasMap[match[0]]) {
        flags.push({ tipo: 'warning', regla: 'Abreviatura', msg: `Nombre contiene "${match[0]}" = ${abreviaturasMap[match[0]]}. Verificar hotel exacto.` });
      }
    }

    // R3: Nombre inválido
    if (!nombre) {
      flags.push({ tipo: 'error', regla: 'Nombre', msg: 'Sin nombre' });
    } else if (nombre.length < 5) {
      flags.push({ tipo: 'warning', regla: 'Nombre', msg: `Nombre muy corto: "${nombre}"` });
    }

    // R4: Coordenadas
    if (!lat || !lng) {
      flags.push({ tipo: 'warning', regla: 'Coordenadas', msg: 'Sin Lat/Lng' });
    } else {
      const latN = parseFloat(lat.replace(',', '.'));
      const lngN = parseFloat(lng.replace(',', '.'));
      if (isNaN(latN) || isNaN(lngN)) {
        flags.push({ tipo: 'error', regla: 'Coordenadas', msg: 'Lat/Lng no numéricas' });
      } else if (latN < 17 || latN > 23 || lngN < -91 || lngN > -85) {
        flags.push({ tipo: 'warning', regla: 'Coordenadas', msg: `Fuera del rango del Caribe Mexicano (${latN}, ${lngN})` });
      }
    }

    // R5: Duplicado por coordenadas idénticas
    if (lat && lng && colLat && colLng) {
      const key = `${lat}|${lng}`;
      const grupoCoord = coordMap.get(key);
      if (grupoCoord && grupoCoord.length > 1) {
        const otros = grupoCoord
          .filter(x => x !== i)
          .map(x => datosOriginales[x][colNom])
          .filter(Boolean)
          .slice(0, 3);
        if (otros.length) {
          flags.push({ tipo: 'error', regla: 'Duplicado', msg: `Coordenadas idénticas a: ${otros.join(' · ')}` });
        }
      }
    }

    // R6: Estrellas
    if (est !== null && !isNaN(est) && (est === 0 || est > 5)) {
      flags.push({ tipo: 'error', regla: 'Estrellas', msg: `Valor inválido: ${est}` });
    }

    // R7: Cadena faltante
    if (nombre && grupo) {
      const nombreL = nombre.toLowerCase();
      const grupoL = grupo.toLowerCase();
      const marcasConocidas = ['riu', 'marriott', 'hilton', 'hyatt', 'palace', 'barceló', 'iberostar', 'melia', 'secrets', 'dreams', 'sunwing', 'royalton', 'planet hollywood', 'hard rock'];
      for (const marca of marcasConocidas) {
        if (nombreL.includes(marca) && !grupoL.includes(marca) && grupoL !== 'independiente') {
          flags.push({ tipo: 'warning', regla: 'Cadena', msg: `Nombre contiene "${marca}" pero grupo es "${grupo}"` });
          break;
        }
      }
    }

    if (flags.length > 0) {
      hallazgos.push({ idx: i, nombre: nombre || `(fila ${i + 1})`, zona, flags });
    }
  });

  if (!hallazgos.length) {
    alertSeguro('✅ Auditoría completa: no se encontraron problemas en los ' + datosOriginales.length + ' registros');
    return;
  }

  indicesAuditoria = new Set(hallazgos.map(h => h.idx));
  mostrarReporteAuditoria(hallazgos);
}

function mostrarReporteAuditoria(hallazgos) {
  const modalId = 'modalAuditoria';
  const prev = document.getElementById(modalId);
  if (prev) prev.remove();

  const conError = hallazgos.filter(h => h.flags.some(f => f.tipo === 'error'));
  const soloWarning = hallazgos.filter(h => !h.flags.some(f => f.tipo === 'error'));

  let html = `<p><strong>${hallazgos.length}</strong> hoteles con hallazgos de <strong>${datosOriginales.length}</strong> totales.</p>`;
  html += `<p style="font-size:0.9em;">🔴 <strong>${conError.length}</strong> con errores críticos · 🟡 <strong>${soloWarning.length}</strong> con advertencias</p>`;
  
  // Botón para cargar en la tabla principal
  html += `<div style="margin: 10px 0; text-align: right;">
    <button onclick="cargarAuditoriaEnTabla()" style="background:#28a745; color:white; padding:8px 16px; border:none; border-radius:4px; cursor:pointer; font-weight:bold; font-size:0.95em;">
      📋 Ver estos ${hallazgos.length} registros en la tabla para modificarlos
    </button>
  </div>`;

  html += `<div style="max-height:55vh; overflow-y:auto; margin-top:10px; padding-right:8px;">`;

  hallazgos.forEach((h) => {
    const tieneError = h.flags.some(f => f.tipo === 'error');
    const color = tieneError ? '#dc3545' : '#ffc107';
    const icono = tieneError ? '🔴' : '🟡';
    html += `<div style="border-left:4px solid ${color}; padding:8px 10px; margin-bottom:6px; background:#f8f9fa; border-radius:4px;">
      <div style="font-weight:bold; cursor:pointer; color:#0056b3;" onclick="irAHotel(${h.idx})">
        ${icono} ${escapeHtml(h.nombre)}${h.zona ? ` <span style="color:#666; font-weight:normal;">· ${escapeHtml(h.zona)}</span>` : ''}
      </div>`;
    h.flags.forEach(f => {
      html += `<div style="font-size:0.85em; color:#555; margin-top:3px; padding-left:18px;">${f.tipo === 'error' ? '❌' : '⚠️'} <strong>${escapeHtml(f.regla)}:</strong> ${escapeHtml(f.msg)}</div>`;
    });
    html += `</div>`;
  });

  html += `</div>`;

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.id = modalId;
  modal.style.display = 'block';
  modal.innerHTML = `<div class="modal-content" style="max-width:820px;">
    <span class="close" onclick="cerrarAuditoria()">&times;</span>
    <h3>🔎 Reporte de Auditoría</h3>
    ${html}
  </div>`;
  document.body.appendChild(modal);
}

function cargarAuditoriaEnTabla() {
  cerrarAuditoria();
  if (!indicesAuditoria || !indicesAuditoria.size) return;

  // Limpiar filtros existentes para que no interfieran
  terminoBusqueda = '';
  document.getElementById('searchInput').value = '';
  filtrosColumna.clear();
  carpetaActivaFiltro = null;
  filtrosActivos = [];

  // Aplicar filtro de auditoría
  datosFiltrados = Array.from(indicesAuditoria).map(i => datosOriginales[i]).filter(Boolean);
  
  renderizarTabla();
  actualizarEstadisticas();
  renderizarCarpetas();
  renderizarFiltrosActivos();

  mostrarBannerAuditoria();
}

function mostrarBannerAuditoria() {
  let banner = document.getElementById('bannerAuditoria');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'bannerAuditoria';
    banner.className = 'info-banner';
    banner.style.cssText = 'background:#fff3cd; border-left:4px solid #ffc107; padding:6px 12px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center; font-size:0.9em; border-radius:4px;';
    const bannerInfo = document.getElementById('bannerInfo');
    if (bannerInfo && bannerInfo.parentNode) {
      bannerInfo.parentNode.insertBefore(banner, bannerInfo.nextSibling);
    } else {
      document.querySelector('.container').prepend(banner);
    }
  }
  banner.innerHTML = `<span>🔎 <strong>Modo Auditoría:</strong> mostrando ${datosFiltrados.length} hoteles con problemas. Modifícalos en la tabla y luego sal.</span>
    <button onclick="salirModoAuditoria()" style="background:#dc3545; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.9em; white-space:nowrap;">Salir</button>`;
  banner.style.display = 'flex';
}

function salirModoAuditoria() {
  indicesAuditoria = null;
  const banner = document.getElementById('bannerAuditoria');
  if (banner) banner.style.display = 'none';
  filtrarDatos();
  renderizarTabla();
  actualizarEstadisticas();
  renderizarCarpetas();
  renderizarFiltrosActivos();
}

function cerrarAuditoria() {
  const m = document.getElementById('modalAuditoria');
  if (m) m.remove();
}

function irAHotel(idx) {
  // Cierra el modal de auditoría y carga la tabla completa, luego busca el hotel
  cerrarAuditoria();
  if (indicesAuditoria) {
    // Si estábamos en modo auditoría, salimos para poder buscar en toda la base
    salirModoAuditoria();
  }
  const row = datosOriginales[idx];
  if (!row) return;
  const nombre = String(row[columnaNombre] || '');
  if (nombre) {
    terminoBusqueda = nombre;
    document.getElementById('searchInput').value = nombre;
    filtrarDatos();
    renderizarTabla();
    actualizarEstadisticas();
  }
}

window.auditarDatos = auditarDatos;
window.cerrarAuditoria = cerrarAuditoria;
window.irAHotel = irAHotel;
window.cargarAuditoriaEnTabla = cargarAuditoriaEnTabla;
window.salirModoAuditoria = salirModoAuditoria;
