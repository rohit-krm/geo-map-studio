const canvas = document.getElementById('mapCanvas');
const ctx = canvas.getContext('2d');

const PALETTE = [
  '#FF6B6B', '#4ECDC4', '#FFD166', '#6A4C93', '#1982C4',
  '#8AC926', '#FF9F1C', '#E76F51', '#2A9D8F', '#F4A261',
  '#B56576', '#52B788', '#48CAE4', '#F72585', '#7209B7',
  '#3A86FF', '#FB5607', '#FFBE0B', '#06D6A0', '#9B5DE5'
];

let stateGroups = {};
let currentGroup = '';
let currentLayerType = 'जिले';
let stateDistricts = [];
let activeZoomIndex = -1;
let playTimer = null;
let isPlaying = false;
let isRecording = false;
let animFrameId = null;

async function initMap() {
  renderJourneyStopsUI();
  try {
    const res = await fetch('./india_districts.json');
    if (!res.ok) throw new Error('File not found');
    const data = await res.json();
    processGeoData(data);
  } catch (e) {
    document.getElementById('stateSelect').innerHTML = '<option value="">📂 ऊपर से Base JSON चुनें</option>';
    startRenderLoop();
  }
}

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
  stopAutoPlay();
  currentGroup = groupName;
  const grpObj = stateGroups[groupName] || { layerType: 'जिले', items: [] };
  currentLayerType = grpObj.layerType;

  document.getElementById('stateTitleInput').value = `${getHindiStateName(groupName)} के ${currentLayerType}`;

  stateDistricts = grpObj.items.map((item, i) => ({
    uid: `dist-${i}-${Math.random().toString(36).slice(2, 6)}`,
    feature: item.feature,
    origName: item.origName,
    label: transliterateToHindi(item.origName),
    lon: item.lon,
    lat: item.lat,
    color: PALETTE[i % PALETTE.length],
    revealed: false,
    uplift: 0
  }));

  sortDistricts('smart-west', false);
  activeZoomIndex = -1;
  window.MapRenderer.resetCamera();
  renderUILists();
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
  if (rerender) renderUILists();
}

function moveDistrict(fromIdx, toIdx) {
  if (toIdx < 0 || toIdx >= stateDistricts.length || fromIdx === toIdx) return;
  const [moved] = stateDistricts.splice(fromIdx, 1);
  stateDistricts.splice(toIdx, 0, moved);
  renderUILists();
}

function renderUILists() {
  const listEl = document.getElementById('districtList');
  const chipsEl = document.getElementById('chipsBar');
  document.getElementById('distCount').textContent = `${stateDistricts.length} ${currentLayerType}`;
  listEl.innerHTML = '';
  chipsEl.innerHTML = '';

  stateDistricts.forEach((d, idx) => {
    const row = document.createElement('div');
    row.className = `dist-row ${d.revealed ? 'revealed' : ''}`;
    row.draggable = true;
    row.id = `row-${d.uid}`;
    row.innerHTML = `
      <span class="drag-handle">☰</span>
      <span class="dist-num">${idx + 1}.</span>
      <input type="color" class="dist-color" value="${d.color}">
      <input type="text" value="${d.label}">
      <div class="move-btns">
        <button class="mini-btn up-btn">↑</button>
        <button class="mini-btn down-btn">↓</button>
        <button class="mini-btn toggle-btn">${d.revealed ? '✓' : '+'}</button>
      </div>
    `;

    row.querySelector('input[type="color"]').addEventListener('input', (e) => { d.color = e.target.value; });
    row.querySelector('input[type="text"]').addEventListener('input', (e) => {
      d.label = e.target.value;
      const chip = document.getElementById(`chip-${d.uid}`);
      if (chip) chip.textContent = `${idx + 1}. ${d.label || d.origName}`;
    });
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

// Journey Stops UI (Add, Rename, Reorder, Toggle Slow-Zoom Spotlight)
function renderJourneyStopsUI() {
  const container = document.getElementById('journeyStopsList');
  if (!container || !window.journeyDirector) return;
  container.innerHTML = '';

  window.journeyDirector.stops.forEach((stop, idx) => {
    const item = document.createElement('div');
    item.style.cssText = 'display:flex; align-items:center; gap:4px; background:#0f172a; padding:4px 6px; border-radius:6px; border:1px solid #1e293b;';
    item.innerHTML = `
      <span style="font-size:10px; color:#64748b; width:14px;">${idx + 1}</span>
      <input type="text" value="${stop.name}" style="flex:1; padding:3px 5px; font-size:11px; background:transparent; border:none; color:#f8fafc;">
      <label title="Slow-Zoom Spotlight यहाँ लगाएं" style="font-size:11px; cursor:pointer; display:flex; align-items:center; gap:2px; color:${stop.spotlight ? '#fbbf24' : '#64748b'};">
        <input type="checkbox" ${stop.spotlight ? 'checked' : ''}> 🎯
      </label>
      <button class="mini-btn j-up" style="padding:2px 5px;">↑</button>
      <button class="mini-btn j-del" style="padding:2px 5px; color:#f87171;">×</button>
    `;

    item.querySelector('input[type="text"]').addEventListener('input', (e) => { stop.name = e.target.value; });
    item.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
      stop.spotlight = e.target.checked;
      renderJourneyStopsUI();
    });
    item.querySelector('.j-up').addEventListener('click', () => {
      window.journeyDirector.moveStop(idx, idx - 1);
      renderJourneyStopsUI();
    });
    item.querySelector('.j-del').addEventListener('click', () => {
      window.journeyDirector.removeStop(idx);
      renderJourneyStopsUI();
    });

    container.appendChild(item);
  });
}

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

function resetAll() {
  stopAutoPlay();
  stateDistricts.forEach(d => { d.revealed = false; d.uplift = 0; updateRowUI(d); });
  activeZoomIndex = -1;
  window.MapRenderer.resetCamera();
  if (window.overlayManager) window.overlayManager.showAllInstant();
  if (window.journeyDirector) {
    window.journeyDirector.stop();
    window.journeyDirector.progress = 0;
  }
}

function startAutoPlay(onCompleteCallback = null) {
  if (isPlaying) { stopAutoPlay(); return; }
  resetAll();

  // If Journey Mode is checked, play Train/River Journey directly!
  if (window.journeyDirector && window.journeyDirector.active) {
    isPlaying = true;
    document.getElementById('playBtn').textContent = '⏸ Pause';
    window.journeyDirector.start(() => {
      stopAutoPlay();
      if (onCompleteCallback) onCompleteCallback();
    });
    return;
  }

  const sceneOrder = document.getElementById('sceneOrderSelect').value;
  const delayMs = Math.max(200, parseFloat(document.getElementById('delayInput').value || 0.7) * 1000);
  isPlaying = true;
  document.getElementById('playBtn').textContent = '⏸ Pause';

  const runBaseSequence = (afterBaseDone) => {
    revealNext();
    playTimer = setInterval(() => {
      const hasMore = revealNext();
      if (!hasMore) {
        clearInterval(playTimer);
        if (afterBaseDone) afterBaseDone();
      }
    }, delayMs);
  };

  if (sceneOrder === 'lines-only') {
    window.overlayManager.resetAnimations();
    window.overlayManager.playSequence(1400, () => {
      stopAutoPlay();
      if (onCompleteCallback) setTimeout(onCompleteCallback, 1600);
    });
  } else if (sceneOrder === 'lines-first') {
    window.overlayManager.resetAnimations();
    window.overlayManager.playSequence(1300, () => {
      if (!isPlaying) return;
      runBaseSequence(() => {
        stopAutoPlay();
        if (onCompleteCallback) setTimeout(onCompleteCallback, 1800);
      });
    });
  } else {
    window.overlayManager.resetAnimations();
    runBaseSequence(() => {
      setTimeout(() => {
        if (!isPlaying) return;
        window.overlayManager.playSequence(1300, () => {
          stopAutoPlay();
          if (onCompleteCallback) setTimeout(onCompleteCallback, 1800);
        });
      }, 450);
    });
  }
}

function stopAutoPlay() {
  isPlaying = false;
  clearInterval(playTimer);
  if (window.journeyDirector) window.journeyDirector.stop();
  document.getElementById('playBtn').textContent = '▶ Auto Play';
}

function startRenderLoop() {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  const loop = () => {
    const fontScaleVal = document.getElementById('fontScaleSelect').value;
    window.MapRenderer.render(canvas, ctx, {
      districts: stateDistricts,
      activeZoomIndex,
      currentGroup,
      currentLayerType,
      ui: {
        theme: document.getElementById('themeSelect').value,
        maxZoom: parseFloat(document.getElementById('zoomRange').value || 1.9),
        motionMode: document.getElementById('motionTypeSelect').value,
        delaySec: parseFloat(document.getElementById('delayInput').value || 0.7),
        upliftEnabled: document.getElementById('upliftSelect').value === 'on',
        surfaceMode: document.getElementById('mapSurfaceSelect').value,
        userFontMult: fontScaleVal === 'small' ? 0.85 : (fontScaleVal === 'large' ? 1.15 : 1.0),
        headerTitle: document.getElementById('stateTitleInput').value
      }
    });
    animFrameId = requestAnimationFrame(loop);
  };
  loop();
}

async function exportVideo() {
  if (isRecording) return;
  resetAll();
  isRecording = true;

  const exportBtn = document.getElementById('exportBtn');
  const recBadge = document.getElementById('recBadge');
  exportBtn.disabled = true;
  recBadge.style.display = 'flex';

  const stream = canvas.captureStream(30);
  const mimeTypes = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mimeType = mimeTypes.find(m => MediaRecorder.isTypeSupported(m)) || '';
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 8000000 } : {});
  const chunks = [];

  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = () => {
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentGroup.replace(/\s+/g, '_')}_Journey_Reel.${ext}`;
    a.click();
    URL.revokeObjectURL(url);

    isRecording = false;
    exportBtn.disabled = false;
    recBadge.style.display = 'none';
  };

  recorder.start();
  setTimeout(() => {
    startAutoPlay(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    });
  }, 600);
}

// Journey Mode UI Bindings
document.getElementById('chkJourneyMode').addEventListener('change', (e) => {
  window.journeyDirector.active = e.target.checked;
  if (e.target.checked) {
    document.getElementById('stateTitleInput').value =
      window.journeyDirector.mode === 'train' ? 'पटना → जौनपुर → दिल्ली रेल सफर' : 'गोमती नदी का सफर (पीलीभीत → जौनपुर)';
  }
});

document.getElementById('journeyTypeSelect').addEventListener('change', (e) => {
  const mode = e.target.value;
  window.journeyDirector.loadPreset(mode);
  window.journeyDirector.active = true;
  document.getElementById('chkJourneyMode').checked = true;
  document.getElementById('stateTitleInput').value =
    mode === 'train' ? 'पटना → जौनपुर → दिल्ली रेल सफर' : 'गोमती नदी का सफर (पीलीभीत → जौनपुर)';
  renderJourneyStopsUI();
});

document.getElementById('playJourneyBtn').addEventListener('click', () => {
  window.journeyDirector.active = true;
  document.getElementById('chkJourneyMode').checked = true;
  startAutoPlay();
});

document.getElementById('addStopBtn').addEventListener('click', () => {
  const name = document.getElementById('newStopName').value.trim();
  const lon = parseFloat(document.getElementById('newStopLon').value);
  const lat = parseFloat(document.getElementById('newStopLat').value);
  if (!name || isNaN(lon) || isNaN(lat)) {
    alert('कृपया स्थान का नाम, Longitude और Latitude भरें!');
    return;
  }
  window.journeyDirector.addStop(name, lon, lat, true);
  document.getElementById('newStopName').value = '';
  document.getElementById('newStopLon').value = '';
  document.getElementById('newStopLat').value = '';
  renderJourneyStopsUI();
});

// Satellite & Overlay Bindings
document.getElementById('chkSatellite').addEventListener('change', (e) => {
  window.satelliteLayer.enabled = e.target.checked;
});
document.getElementById('satOpacityRange').addEventListener('input', (e) => {
  window.satelliteLayer.opacity = parseFloat(e.target.value);
});

function bindOverlayUpload(inputId, type, labelId, prefix) {
  document.getElementById(inputId).addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const count = window.overlayManager.loadGeoJSON(type, JSON.parse(ev.target.result));
        document.getElementById(labelId).textContent = `${prefix} (${count})`;
      } catch {
        alert('सही GeoJSON फाइल चुनें!');
      }
    };
    reader.readAsText(file);
  });
}
bindOverlayUpload('upRiver', 'river', 'lblRiver', 'नदी मार्ग');
bindOverlayUpload('upRail', 'rail', 'lblRail', 'रेलमार्ग');
bindOverlayUpload('upHighway', 'highway', 'lblHighway', 'हाईवे मार्ग');

document.getElementById('chkRiver').addEventListener('change', (e) => { window.overlayManager.layers.river.visible = e.target.checked; });
document.getElementById('chkRail').addEventListener('change', (e) => { window.overlayManager.layers.rail.visible = e.target.checked; });
document.getElementById('chkHighway').addEventListener('change', (e) => { window.overlayManager.layers.highway.visible = e.target.checked; });
document.getElementById('playOverlaysBtn').addEventListener('click', () => {
  window.overlayManager.resetAnimations();
  window.overlayManager.playSequence(1400);
});

// Core UI Bindings
document.getElementById('stateSelect').addEventListener('change', (e) => selectGroup(e.target.value));
document.getElementById('playBtn').addEventListener('click', () => startAutoPlay());
document.getElementById('nextBtn').addEventListener('click', () => { stopAutoPlay(); revealNext(); });
document.getElementById('resetBtn').addEventListener('click', resetAll);
document.getElementById('exportBtn').addEventListener('click', exportVideo);

document.getElementById('zoomRange').addEventListener('input', (e) => {
  document.getElementById('zoomValLabel').textContent = `${parseFloat(e.target.value).toFixed(1)}x`;
});

document.querySelectorAll('.sort-btn').forEach(btn => {
  btn.addEventListener('click', () => sortDistricts(btn.dataset.sort, true));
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

initMap();
