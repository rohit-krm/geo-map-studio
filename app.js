const canvas = document.getElementById('mapCanvas');
const ctx = canvas.getContext('2d');

const PALETTE = [
  '#FF6B6B', '#4ECDC4', '#FFD166', '#6A4C93', '#1982C4',
  '#8AC926', '#FF9F1C', '#E76F51', '#2A9D8F', '#F4A261',
  '#B56576', '#52B788', '#48CAE4', '#F72585', '#7209B7',
  '#3A86FF', '#FB5607', '#FFBE0B', '#06D6A0', '#9B5DE5'
];

let activeTab = 'regions';
let stateGroups = {};
let currentGroup = '';
let currentLayerType = 'जिले';
let stateDistricts = [];
let activeZoomIndex = -1;
let playTimer = null;
let isPlaying = false;
let isRecording = false;
let animFrameId = null;

async function initApp() {
  renderRouteStopsUI();
  try {
    const res = await fetch('./india_districts.json');
    if (!res.ok) throw new Error('File not found');
    const data = await res.json();
    processGeoData(data);
  } catch (e) {
    document.getElementById('stateSelect').innerHTML = '<option value="">📂 Upload Base JSON</option>';
    startRenderLoop();
  }
}

// ================= 4-TAB SWITCHER =================
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    stopPlayback();
    window.StudioRenderer.resetCamera();

    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeTab = btn.dataset.tab;

    const regionsPanel = document.getElementById('panel-regions');
    const routePanel = document.getElementById('panel-route');

    if (activeTab === 'regions') {
      regionsPanel.classList.add('active');
      routePanel.classList.remove('active');
      document.getElementById('mainTitleInput').value = `${getHindiStateName(currentGroup)} के ${currentLayerType}`;
      renderRegionsUI();
    } else {
      regionsPanel.classList.remove('active');
      routePanel.classList.add('active');

      const titleMap = {
        railway: '🚆 रेलवे ट्रैक और सैटेलाइट सेटिंग्स',
        river: '🌊 नदी प्रवाह और सैटेलाइट सेटिंग्स',
        highway: '🛣️ नेशनल हाईवे और सैटेलाइट सेटिंग्स'
      };
      const fileLblMap = {
        railway: '1. असली रेलवे ट्रैक अपलोड करें (Overpass GeoJSON)',
        river: '1. असली नदी मार्ग अपलोड करें (Overpass GeoJSON)',
        highway: '1. असली हाईवे मार्ग अपलोड करें (Overpass GeoJSON)'
      };
      document.getElementById('routePanelTitle').textContent = titleMap[activeTab];
      document.getElementById('routeFileLabel').textContent = fileLblMap[activeTab];

      const defaultTitle = window.routeEngine.loadPreset(activeTab);
      document.getElementById('mainTitleInput').value = defaultTitle;
      document.getElementById('routeFileName').textContent = 'Upload Route .geojson';
      renderRouteStopsUI();
    }
  });
});

// ================= REGIONS MAP DATA & HIERARCHY =================
document.getElementById('jsonUpload').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      processGeoData(JSON.parse(ev.target.result), file.name);
    } catch {
      alert('सही JSON या TopoJSON फाइल चुनें!');
    }
  };
  reader.readAsText(file);
});

function detectHierarchy(properties, idx, fileName = '') {
  const p = properties || {};
  const keys = Object.keys(p);
  const findVal = (candidates) => {
    for (const c of candidates) {
      const exact = keys.find(k => k.toLowerCase() === c.toLowerCase());
      if (exact && p[exact] !== null && String(p[exact]).trim() !== '') return String(p[exact]).trim();
    }
    return null;
  };

  const villageName = findVal(['VILLAGE', 'VILL_NAME', 'V_NAME', 'GP_NAME', 'NAME_4', 'TV_NAME']);
  const acName = findVal(['AC_NAME', 'CONSTITUENCY', 'ASSEMBLY', 'PC_NAME']);
  const tehsilName = findVal(['SUB_DIST', 'SUBDIST', 'TEHSIL', 'TALUK', 'TALUKA', 'MANDAL', 'BLOCK', 'NAME_3', 'SDT_NAME']);
  const distName = findVal(['DISTRICT', 'DIST_NAME', 'DT_NAME', 'DTNAME', 'NAME_2', 'DIST']);
  const stateName = findVal(['ST_NM', 'STATE', 'STATENAME', 'NAME_1', 'ST_NAME']);
  const genericName = findVal(['NAME', 'TITLE', 'LABEL', 'ID']);

  if (villageName) return { parentGroup: tehsilName || distName || stateName || fileName || 'Villages', itemName: villageName, layerType: 'गाँव' };
  if (acName) return { parentGroup: distName || stateName || fileName || 'Assembly', itemName: acName, layerType: 'विधानसभा क्षेत्र' };
  if (tehsilName) return { parentGroup: distName || stateName || fileName || 'Tehsils', itemName: tehsilName, layerType: 'तहसीलें' };
  if (distName && stateName && distName.toLowerCase() !== stateName.toLowerCase()) {
    return { parentGroup: stateName, itemName: distName, layerType: 'जिले' };
  }
  return {
    parentGroup: stateName || fileName.replace(/\.(json|geojson|topojson)$/i, '') || 'Custom Map',
    itemName: distName || genericName || `Area ${idx + 1}`,
    layerType: 'क्षेत्र'
  };
}

function processGeoData(data, fileName = '') {
  let geojson = data;
  if (data.type === 'Topology') {
    const firstKey = Object.keys(data.objects)[0];
    geojson = topojson.feature(data, data.objects[firstKey]);
  }
  const features = geojson.features || [];
  stateGroups = {};

  features.forEach((f, idx) => {
    const { parentGroup, itemName, layerType } = detectHierarchy(f.properties, idx, fileName);
    const centroid = d3.geoCentroid(f);
    if (!stateGroups[parentGroup]) stateGroups[parentGroup] = { layerType, items: [] };
    stateGroups[parentGroup].items.push({ feature: f, origName: itemName, lon: centroid[0], lat: centroid[1] });
  });

  const stateSelect = document.getElementById('stateSelect');
  const groups = Object.keys(stateGroups).sort();
  stateSelect.innerHTML = groups.map(g => {
    const hiName = getHindiStateName(g);
    const display = hiName && hiName.toLowerCase() !== g.toLowerCase() ? `${g} (${hiName})` : g;
    return `<option value="${g}">${display}</option>`;
  }).join('');

  const defaultGrp =
    groups.find(g => /jaunpur/i.test(g)) ||
    groups.find(g => /uttar pradesh/i.test(g)) ||
    groups[0];

  if (defaultGrp) {
    stateSelect.value = defaultGrp;
    selectGroup(defaultGrp);
  }
}

function selectGroup(groupName) {
  stopPlayback();
  currentGroup = groupName;
  const grpObj = stateGroups[groupName] || { layerType: 'जिले', items: [] };
  currentLayerType = grpObj.layerType;

  if (activeTab === 'regions') {
    document.getElementById('mainTitleInput').value = `${getHindiStateName(groupName)} के ${currentLayerType}`;
  }

  stateDistricts = grpObj.items.map((item, i) => ({
    uid: `dist-${i}-${Math.random().toString(36).slice(2, 6)}`,
    feature: item.feature,
    origName: item.origName,
    label: transliterateToHindi(item.origName),
    details: '',
    photoImg: null,
    lon: item.lon,
    lat: item.lat,
    color: PALETTE[i % PALETTE.length],
    revealed: false,
    uplift: 0
  }));

  sortDistricts('smart-west', false);
  activeZoomIndex = -1;
  window.StudioRenderer.resetCamera();
  renderRegionsUI();
  startRenderLoop();
}

function buildNearestNeighborOrder(items, startMode) {
  if (items.length <= 1) return items;
  const pool = [...items];
  pool.sort((a, b) => {
    if (startMode === 'smart-west') return (a.lon - b.lon) * 2.5 + (b.lat - a.lat);
    if (startMode === 'smart-east') return (b.lon - a.lon) * 2.5 + (b.lat - a.lat);
    return (b.lat - a.lat) * 2.5 + (a.lon - b.lon);
  });

  const ordered = [pool.shift()];
  while (pool.length > 0) {
    const curr = ordered[ordered.length - 1];
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const cand = pool[i];
      const dist = Math.hypot(cand.lon - curr.lon, cand.lat - curr.lat);
      const dirBias = startMode === 'smart-west' ? -cand.lon * 0.18 : (startMode === 'smart-east' ? cand.lon * 0.18 : cand.lat * 0.18);
      if (dist + dirBias < bestScore) { bestScore = dist + dirBias; bestIdx = i; }
    }
    ordered.push(pool.splice(bestIdx, 1)[0]);
  }
  return ordered;
}

function sortDistricts(mode, rerender = true) {
  if (mode.startsWith('smart-')) stateDistricts = buildNearestNeighborOrder(stateDistricts, mode);
  else if (mode === 'west-east') stateDistricts.sort((a, b) => a.lon - b.lon);
  else if (mode === 'alpha') stateDistricts.sort((a, b) => a.label.localeCompare(b.label, 'hi'));
  stateDistricts.forEach((d, idx) => { d.color = PALETTE[idx % PALETTE.length]; });
  if (rerender) renderRegionsUI();
}

function moveDistrict(fromIdx, toIdx) {
  if (toIdx < 0 || toIdx >= stateDistricts.length || fromIdx === toIdx) return;
  const [moved] = stateDistricts.splice(fromIdx, 1);
  stateDistricts.splice(toIdx, 0, moved);
  renderRegionsUI();
}

function renderRegionsUI() {
  const listEl = document.getElementById('districtList');
  const chipsEl = document.getElementById('chipsBar');
  document.getElementById('distCount').textContent = `${stateDistricts.length} ${currentLayerType}`;
  listEl.innerHTML = '';
  chipsEl.innerHTML = '';

  stateDistricts.forEach((d, idx) => {
    const row = document.createElement('div');
    row.className = `dist-row ${d.revealed ? 'revealed' : ''}`;
    row.style.flexDirection = 'column';
    row.style.alignItems = 'stretch';
    row.draggable = true;
    row.id = `row-${d.uid}`;

    const hasPhoto = Boolean(d.photoImg);
    row.innerHTML = `
      <div style="display:flex; align-items:center; gap:5px;">
        <span class="drag-handle">☰</span>
        <span class="dist-num">${idx + 1}.</span>
        <input type="color" class="dist-color" value="${d.color}">
        <input type="text" class="name-in" value="${d.label}" placeholder="क्षेत्र का नाम" style="flex:1; padding:4px 6px; font-size:12px; background:#0d1320;">
        <label class="mini-btn" title="प्रत्याशी/स्थान की फोटो जोड़ें" style="background:${hasPhoto ? '#065f46' : '#1e293b'}; border-color:${hasPhoto ? '#10b981' : '#334155'}; padding:4px 7px; font-size:11px;">
          📷
          <input type="file" class="photo-in" accept="image/*" hidden>
        </label>
        ${hasPhoto ? `<button class="mini-btn clear-photo-btn" title="फोटो हटाएं" style="color:#f87171;">×</button>` : ''}
        <button class="mini-btn toggle-btn">${d.revealed ? '✓' : '+'}</button>
      </div>
      <div style="display:flex; align-items:center; gap:5px; padding-left:24px;">
        <input type="text" class="detail-in" value="${d.details}" placeholder="📝 शॉर्ट डिटेल (जैसे: विधायक / पार्टी / खास बात)" style="flex:1; padding:4px 7px; font-size:11px; background:#0a0f1c; color:#cbd5e1;">
        <button class="mini-btn up-btn" title="ऊपर">↑</button>
        <button class="mini-btn down-btn" title="नीचे">↓</button>
      </div>
    `;

    row.querySelector('.dist-color').addEventListener('input', (e) => { d.color = e.target.value; });
    row.querySelector('.name-in').addEventListener('input', (e) => {
      d.label = e.target.value;
      const chip = document.getElementById(`chip-${d.uid}`);
      if (chip) chip.textContent = `${idx + 1}. ${d.label || d.origName}`;
    });
    row.querySelector('.detail-in').addEventListener('input', (e) => {
      d.details = e.target.value;
    });

    row.querySelector('.photo-in').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const img = new Image();
      img.onload = () => {
        d.photoImg = img;
        renderRegionsUI();
        revealDistrict(idx, true);
      };
      img.src = URL.createObjectURL(file);
    });

    const clearBtn = row.querySelector('.clear-photo-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        d.photoImg = null;
        renderRegionsUI();
      });
    }

    row.querySelector('.up-btn').addEventListener('click', () => moveDistrict(idx, idx - 1));
    row.querySelector('.down-btn').addEventListener('click', () => moveDistrict(idx, idx + 1));
    row.querySelector('.toggle-btn').addEventListener('click', () => toggleDistrict(idx));

    row.addEventListener('dragstart', (e) => { row.classList.add('dragging'); e.dataTransfer.setData('text/plain', idx); });
    row.addEventListener('dragend', () => row.classList.remove('dragging'));
    row.addEventListener('dragover', (e) => e.preventDefault());
    row.addEventListener('drop', (e) => {
      e.preventDefault();
      const fromIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (!isNaN(fromIdx)) moveDistrict(fromIdx, idx);
    });
    listEl.appendChild(row);

    const chip = document.createElement('div');
    chip.className = `chip ${d.revealed ? 'active' : ''}`;
    chip.id = `chip-${d.uid}`;
    chip.textContent = `${idx + 1}. ${d.label || d.origName}`;
    chip.addEventListener('click', () => revealDistrict(idx, true));
    chipsEl.appendChild(chip);
  });
}

// ================= ROUTE STUDIO STOPS UI =================
function renderRouteStopsUI() {
  const listEl = document.getElementById('routeStopsList');
  const chipsEl = document.getElementById('chipsBar');
  if (!listEl || !window.routeEngine) return;

  listEl.innerHTML = '';
  if (activeTab !== 'regions') chipsEl.innerHTML = '';

  window.routeEngine.stops.forEach((s, idx) => {
    const row = document.createElement('div');
    row.className = 'dist-row';
    row.innerHTML = `
      <span class="dist-num">${idx + 1}.</span>
      <input type="text" value="${s.name}">
      <label title="Spotlight Slow-Zoom यहाँ लगाएं" style="font-size:11px; cursor:pointer; display:flex; align-items:center; gap:2px; color:${s.spotlight ? '#fbbf24' : '#64748b'};">
        <input type="checkbox" ${s.spotlight ? 'checked' : ''}> 🎯
      </label>
      <div class="move-btns">
        <button class="mini-btn r-up">↑</button>
        <button class="mini-btn r-del" style="color:#f87171;">×</button>
      </div>
    `;

    row.querySelector('input[type="text"]').addEventListener('input', (e) => { s.name = e.target.value; });
    row.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
      s.spotlight = e.target.checked;
      renderRouteStopsUI();
    });
    row.querySelector('.r-up').addEventListener('click', () => {
      window.routeEngine.moveStop(idx, idx - 1);
      renderRouteStopsUI();
    });
    row.querySelector('.r-del').addEventListener('click', () => {
      window.routeEngine.removeStop(idx);
      renderRouteStopsUI();
    });
    listEl.appendChild(row);

    if (activeTab !== 'regions') {
      const chip = document.createElement('div');
      chip.className = `chip ${s.spotlight ? 'active' : ''}`;
      chip.textContent = `${s.spotlight ? '🎯 ' : ''}${s.name}`;
      chip.addEventListener('click', () => {
        window.routeEngine.progress = idx / Math.max(1, window.routeEngine.stops.length - 1);
      });
      chipsEl.appendChild(chip);
    }
  });
}

// ================= PLAYBACK & EXPORT =================
function toggleDistrict(idx) {
  const d = stateDistricts[idx];
  if (!d) return;
  if (d.revealed) {
    d.revealed = false;
    d.uplift = 0;
    activeZoomIndex = -1;
    updateRowUI(d);
  } else {
    revealDistrict(idx, true);
  }
}

function revealDistrict(idx, focusCam = true) {
  const d = stateDistricts[idx];
  if (!d) return;
  d.revealed = true;
  activeZoomIndex = focusCam ? idx : -1;
  updateRowUI(d);
  const chip = document.getElementById(`chip-${d.uid}`);
  if (chip) chip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}

function updateRowUI(d) {
  const row = document.getElementById(`row-${d.uid}`);
  const chip = document.getElementById(`chip-${d.uid}`);
  if (row) {
    row.classList.toggle('revealed', d.revealed);
    row.querySelector('.toggle-btn').textContent = d.revealed ? '✓' : '+';
  }
  if (chip) chip.classList.toggle('active', d.revealed);
}

function revealNext() {
  const nextIdx = stateDistricts.findIndex(d => !d.revealed);
  if (nextIdx === -1) {
    activeZoomIndex = -1;
    return false;
  }
  revealDistrict(nextIdx, true);
  return true;
}

function resetStudio() {
  stopPlayback();
  window.StudioRenderer.resetCamera();
  if (activeTab === 'regions') {
    stateDistricts.forEach(d => { d.revealed = false; d.uplift = 0; updateRowUI(d); });
    activeZoomIndex = -1;
  } else {
    window.routeEngine.reset();
  }
}

function startPlayback(onCompleteCallback = null) {
  if (isPlaying) { stopPlayback(); return; }

  isPlaying = true;
  document.getElementById('playBtn').textContent = '⏸ Pause';

  if (activeTab === 'regions') {
    if (stateDistricts.every(d => d.revealed)) {
      stateDistricts.forEach(d => { d.revealed = false; d.uplift = 0; updateRowUI(d); });
    }
    const delayMs = Math.max(250, parseFloat(document.getElementById('delayInput').value || 1.6) * 1000);
    revealNext();
    playTimer = setInterval(() => {
      const hasMore = revealNext();
      if (!hasMore) {
        stopPlayback();
        if (onCompleteCallback) setTimeout(onCompleteCallback, 1600);
      }
    }, delayMs);
  } else {
    window.routeEngine.play(() => {
      stopPlayback();
      if (onCompleteCallback) onCompleteCallback();
    });
  }
}

function stopPlayback() {
  isPlaying = false;
  clearInterval(playTimer);
  if (window.routeEngine) window.routeEngine.pause();
  document.getElementById('playBtn').textContent = '▶ Play';
}

function startRenderLoop() {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  const loop = () => {
    window.StudioRenderer.render(canvas, ctx, {
      activeTab,
      districts: stateDistricts,
      activeZoomIndex,
      currentGroup,
      currentLayerType,
      ui: {
        zoomPower: parseFloat(document.getElementById('zoomPowerRange').value || 2.6),
        activePinSize: parseFloat(document.getElementById('activePinSizeRange').value || 1.6),
        settledPinSize: parseFloat(document.getElementById('settledPinSizeRange').value || 1.2),
        headerTitle: document.getElementById('mainTitleInput').value,
        theme: document.getElementById('themeSelect').value,
        motionMode: document.getElementById('motionTypeSelect').value,
        delaySec: parseFloat(document.getElementById('delayInput').value || 1.6),
        useRegionSatellite: document.getElementById('chkRegionSatellite').checked,
        cardTextStyle: document.getElementById('cardTextStyleSelect').value,
        routeSpeed: parseFloat(document.getElementById('routeSpeedSelect').value || 1.0),
        focusBehavior: document.getElementById('focusZoomBehavior').value,
        useSatellite: document.getElementById('chkRouteSatellite').checked,
        showRouteBorder: document.getElementById('chkRouteBorder').checked
      }
    });
    animFrameId = requestAnimationFrame(loop);
  };
  loop();
}

async function exportVideo() {
  if (isRecording) return;
  resetStudio();
  isRecording = true;

  const exportBtn = document.getElementById('exportBtn');
  const recBadge = document.getElementById('recBadge');
  exportBtn.disabled = true;
  recBadge.style.display = 'flex';

  const stream = canvas.captureStream(30);
  const mimeTypes = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mimeType = mimeTypes.find(m => MediaRecorder.isTypeSupported(m)) || '';
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 8500000 } : {});
  const chunks = [];

  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = () => {
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GeoMap_${activeTab}_Reel.${ext}`;
    a.click();
    URL.revokeObjectURL(url);

    isRecording = false;
    exportBtn.disabled = false;
    recBadge.style.display = 'none';
  };

  recorder.start();
  setTimeout(() => {
    startPlayback(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    });
  }, 600);
}

// ================= EVENT BINDINGS =================
document.getElementById('stateSelect').addEventListener('change', (e) => selectGroup(e.target.value));
document.getElementById('playBtn').addEventListener('click', () => startPlayback());
document.getElementById('nextBtn').addEventListener('click', () => {
  if (activeTab === 'regions') { stopPlayback(); revealNext(); }
  else { window.routeEngine.progress = Math.min(1, window.routeEngine.progress + 0.12); }
});
document.getElementById('resetBtn').addEventListener('click', resetStudio);
document.getElementById('exportBtn').addEventListener('click', exportVideo);

document.getElementById('zoomPowerRange').addEventListener('input', (e) => {
  document.getElementById('zoomPowerLabel').textContent = `${parseFloat(e.target.value).toFixed(1)}x`;
});
document.getElementById('activePinSizeRange').addEventListener('input', (e) => {
  document.getElementById('activePinSizeLbl').textContent = `${parseFloat(e.target.value).toFixed(1)}x`;
});
document.getElementById('settledPinSizeRange').addEventListener('input', (e) => {
  document.getElementById('settledPinSizeLbl').textContent = `${parseFloat(e.target.value).toFixed(1)}x`;
});

document.querySelectorAll('.sort-btn').forEach(btn => {
  btn.addEventListener('click', () => sortDistricts(btn.dataset.sort, true));
});

document.getElementById('routeGeoUpload').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const ptsCount = window.routeEngine.loadGeoJSONRoute(JSON.parse(ev.target.result));
      if (ptsCount > 0) {
        document.getElementById('routeFileName').textContent = `${file.name.slice(0, 16)} (${ptsCount} pts)`;
      } else {
        alert('इस फाइल में कोई रूट लाइन नहीं मिली।');
      }
    } catch {
      alert('सही GeoJSON फाइल चुनें!');
    }
  };
  reader.readAsText(file);
});

document.getElementById('loadPresetRouteBtn').addEventListener('click', () => {
  const title = window.routeEngine.loadPreset(activeTab);
  document.getElementById('mainTitleInput').value = title;
  document.getElementById('routeFileName').textContent = 'Demo Route Loaded';
  renderRouteStopsUI();
});

document.getElementById('addRouteStopBtn').addEventListener('click', () => {
  const name = document.getElementById('stopNameIn').value.trim();
  const lon = parseFloat(document.getElementById('stopLonIn').value);
  const lat = parseFloat(document.getElementById('stopLatIn').value);
  if (!name || isNaN(lon) || isNaN(lat)) {
    alert('कृपया स्टॉप का नाम, Longitude और Latitude भरें!');
    return;
  }
  window.routeEngine.addStop(name, lon, lat, true);
  document.getElementById('stopNameIn').value = '';
  document.getElementById('stopLonIn').value = '';
  document.getElementById('stopLatIn').value = '';
  renderRouteStopsUI();
});

document.getElementById('aspectSelect').addEventListener('change', (e) => {
  const val = e.target.value;
  if (val === '9:16') { canvas.width = 1080; canvas.height = 1920; }
  else if (val === '16:9') { canvas.width = 1920; canvas.height = 1080; }
  else { canvas.width = 1080; canvas.height = 1080; }
});

document.getElementById('toggleDrawerBtn').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

initApp();
