const canvas = document.getElementById('mapCanvas');
const ctx = canvas.getContext('2d');

const PALETTE = [
  '#FF6B6B', '#4ECDC4', '#FFD166', '#6A4C93', '#1982C4',
  '#8AC926', '#FF9F1C', '#E76F51', '#2A9D8F', '#F4A261',
  '#B56576', '#52B788', '#48CAE4', '#F72585', '#7209B7',
  '#3A86FF', '#FB5607', '#FFBE0B', '#06D6A0', '#9B5DE5'
];

let allFeatures = [];
let stateGroups = {};
let currentState = '';
let stateDistricts = [];
let activeZoomIndex = -1;
let playTimer = null;
let isPlaying = false;
let isRecording = false;
let animFrameId = null;

// Snappy Move-and-Stop Camera State
let cam = {
  scale: 1, x: 0, y: 0,
  startScale: 1, startX: 0, startY: 0,
  targetScale: 1, targetX: 0, targetY: 0,
  moveStartTime: 0,
  moveDuration: 220 // 220ms crisp move, then dead-stop hold!
};

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function setCameraTarget(tScale, tX, tY, duration = 220) {
  if (
    Math.abs(cam.targetScale - tScale) < 0.001 &&
    Math.abs(cam.targetX - tX) < 0.5 &&
    Math.abs(cam.targetY - tY) < 0.5
  ) {
    return;
  }
  cam.startScale = cam.scale;
  cam.startX = cam.x;
  cam.startY = cam.y;
  cam.targetScale = tScale;
  cam.targetX = tX;
  cam.targetY = tY;
  cam.moveStartTime = performance.now();
  cam.moveDuration = duration;
}

function updateCamera() {
  const now = performance.now();
  const elapsed = now - cam.moveStartTime;
  const rawT = cam.moveDuration > 0 ? Math.min(1, elapsed / cam.moveDuration) : 1;
  const t = easeOutCubic(rawT);

  cam.scale = cam.startScale + (cam.targetScale - cam.startScale) * t;
  cam.x = cam.startX + (cam.targetX - cam.startX) * t;
  cam.y = cam.startY + (cam.targetY - cam.startY) * t;
}

async function initMap() {
  try {
    const res = await fetch('./india_districts.json');
    if (!res.ok) throw new Error('File not found');
    const data = await res.json();
    processGeoData(data);
  } catch (e) {
    document.getElementById('stateSelect').innerHTML = '<option value="">📂 ऊपर से JSON चुनें</option>';
    drawPlaceholder();
  }
}

function drawPlaceholder() {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 34px "Noto Sans Devanagari", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ऊपर "📂 JSON" से india_districts.json चुनें', canvas.width / 2, canvas.height / 2);
}

document.getElementById('jsonUpload').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      processGeoData(JSON.parse(ev.target.result));
    } catch {
      alert('सही JSON या TopoJSON फाइल चुनें!');
    }
  };
  reader.readAsText(file);
});

function processGeoData(data) {
  let geojson = data;
  if (data.type === 'Topology') {
    const firstKey = Object.keys(data.objects)[0];
    geojson = topojson.feature(data, data.objects[firstKey]);
  }
  allFeatures = geojson.features || [];
  stateGroups = {};

  allFeatures.forEach((f, idx) => {
    const p = f.properties || {};
    const st = p.ST_NM || p.STATE || p.State || p.NAME_1 || 'Unknown';
    const dist = p.DISTRICT || p.DIST_NAME || p.NAME_2 || p.dtname || `District ${idx + 1}`;
    const centroid = d3.geoCentroid(f);
    if (!stateGroups[st]) stateGroups[st] = [];
    stateGroups[st].push({ feature: f, origName: dist, lon: centroid[0], lat: centroid[1] });
  });

  const stateSelect = document.getElementById('stateSelect');
  const states = Object.keys(stateGroups).sort();
  stateSelect.innerHTML = states.map(s => `<option value="${s}">${s} (${getHindiStateName(s)})</option>`).join('');

  const defaultSt = states.find(s => /uttar pradesh/i.test(s)) || states.find(s => /madhya pradesh/i.test(s)) || states[0];
  if (defaultSt) {
    stateSelect.value = defaultSt;
    selectState(defaultSt);
  }
}

function selectState(stateName) {
  stopAutoPlay();
  currentState = stateName;
  const list = stateGroups[stateName] || [];
  document.getElementById('stateTitleInput').value = `${getHindiStateName(stateName)} के जिले`;

  stateDistricts = list.map((item, i) => ({
    uid: `dist-${i}-${Math.random().toString(36).slice(2, 6)}`,
    feature: item.feature,
    origName: item.origName,
    label: transliterateToHindi(item.origName),
    lon: item.lon,
    lat: item.lat,
    color: PALETTE[i % PALETTE.length],
    revealed: false,
    popProgress: 0
  }));

  sortDistricts('smart-west', false);

  activeZoomIndex = -1;
  cam = {
    scale: 1, x: 0, y: 0,
    startScale: 1, startX: 0, startY: 0,
    targetScale: 1, targetX: 0, targetY: 0,
    moveStartTime: 0, moveDuration: 0
  };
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
      let dirBias = 0;
      if (startMode === 'smart-west') dirBias = -cand.lon * 0.18;
      else if (startMode === 'smart-east') dirBias = cand.lon * 0.18;
      else dirBias = cand.lat * 0.18;

      const score = dist + dirBias;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    ordered.push(pool.splice(bestIdx, 1)[0]);
  }
  return ordered;
}

function sortDistricts(mode, rerender = true) {
  if (mode.startsWith('smart-')) {
    stateDistricts = buildNearestNeighborOrder(stateDistricts, mode);
  } else if (mode === 'west-east') {
    stateDistricts.sort((a, b) => a.lon - b.lon);
  } else if (mode === 'alpha') {
    stateDistricts.sort((a, b) => a.label.localeCompare(b.label, 'hi'));
  }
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
  document.getElementById('distCount').textContent = `${stateDistricts.length} जिले`;

  listEl.innerHTML = '';
  chipsEl.innerHTML = '';

  stateDistricts.forEach((d, idx) => {
    const row = document.createElement('div');
    row.className = `dist-row ${d.revealed ? 'revealed' : ''}`;
    row.draggable = true;
    row.id = `row-${d.uid}`;

    row.innerHTML = `
      <span class="drag-handle" title="खींचकर क्रम बदलें">☰</span>
      <span class="dist-num">${idx + 1}.</span>
      <input type="color" class="dist-color" value="${d.color}" title="रंग बदलें">
      <input type="text" value="${d.label}" placeholder="हिंदी नाम">
      <div class="move-btns">
        <button class="mini-btn up-btn" title="ऊपर ले जाएं">↑</button>
        <button class="mini-btn down-btn" title="नीचे ले जाएं">↓</button>
        <button class="mini-btn toggle-btn">${d.revealed ? '✓' : '+'}</button>
      </div>
    `;

    row.querySelector('input[type="color"]').addEventListener('input', (e) => {
      d.color = e.target.value;
    });
    row.querySelector('input[type="text"]').addEventListener('input', (e) => {
      d.label = e.target.value;
      const chip = document.getElementById(`chip-${d.uid}`);
      if (chip) chip.textContent = `${idx + 1}. ${d.label || d.origName}`;
    });
    row.querySelector('.up-btn').addEventListener('click', () => moveDistrict(idx, idx - 1));
    row.querySelector('.down-btn').addEventListener('click', () => moveDistrict(idx, idx + 1));
    row.querySelector('.toggle-btn').addEventListener('click', () => toggleDistrict(idx));

    row.addEventListener('dragstart', (e) => {
      row.classList.add('dragging');
      e.dataTransfer.setData('text/plain', idx);
    });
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

function toggleDistrict(idx) {
  const d = stateDistricts[idx];
  if (!d) return;
  if (d.revealed) {
    d.revealed = false;
    d.popProgress = 0;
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
  d.popProgress = 0.01;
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
  stateDistricts.forEach(d => {
    d.revealed = false;
    d.popProgress = 0;
    updateRowUI(d);
  });
  activeZoomIndex = -1;
  cam = {
    scale: 1, x: 0, y: 0,
    startScale: 1, startX: 0, startY: 0,
    targetScale: 1, targetX: 0, targetY: 0,
    moveStartTime: 0, moveDuration: 0
  };
}

function startAutoPlay(onCompleteCallback = null) {
  if (isPlaying) { stopAutoPlay(); return; }
  if (stateDistricts.every(d => d.revealed)) resetAll();

  isPlaying = true;
  document.getElementById('playBtn').textContent = '⏸ Pause';
  const delayMs = Math.max(250, parseFloat(document.getElementById('delayInput').value || 0.7) * 1000);
  const holdMs = parseInt(document.getElementById('endHoldSelect').value || 2000, 10);

  revealNext();

  playTimer = setInterval(() => {
    const hasMore = revealNext();
    if (!hasMore) {
      stopAutoPlay();
      if (onCompleteCallback) setTimeout(onCompleteCallback, holdMs);
    }
  }, delayMs);
}

function stopAutoPlay() {
  isPlaying = false;
  clearInterval(playTimer);
  document.getElementById('playBtn').textContent = '▶ Auto Play';
}

function startRenderLoop() {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  function loop() {
    drawScene();
    animFrameId = requestAnimationFrame(loop);
  }
  loop();
}

function getBestLabelPoint(feature, path) {
  if (feature.geometry.type === 'MultiPolygon') {
    let bestPoly = null;
    let maxArea = -1;
    feature.geometry.coordinates.forEach(coords => {
      const poly = { type: 'Polygon', coordinates: coords };
      const area = d3.geoArea(poly);
      if (area > maxArea) { maxArea = area; bestPoly = poly; }
    });
    if (bestPoly) {
      return {
        centroid: path.centroid(bestPoly),
        bounds: path.bounds(bestPoly)
      };
    }
  }
  return {
    centroid: path.centroid(feature),
    bounds: path.bounds(feature)
  };
}

function getWrappedLines(text, maxWidth) {
  const words = text.trim().split(/\s+/);
  if (words.length <= 1 || ctx.measureText(text).width <= maxWidth) {
    return [text];
  }
  if (words.length === 2) {
    return [words[0], words[1]];
  }
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function drawScene() {
  const W = canvas.width;
  const H = canvas.height;
  const theme = document.getElementById('themeSelect').value;
  const maxZoom = parseFloat(document.getElementById('zoomRange').value || 1.9);
  const camStyle = document.getElementById('camStyleSelect').value;
  const fontScaleVal = document.getElementById('fontScaleSelect').value;
  const userFontMult = fontScaleVal === 'small' ? 0.85 : (fontScaleVal === 'large' ? 1.15 : 1.0);
  const delaySec = parseFloat(document.getElementById('delayInput').value || 0.7);

  // 1. Background
  ctx.fillStyle = theme === 'dark' ? '#0f172a' : (theme === 'cream' ? '#fcf7ec' : '#f8fafc');
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 90) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  if (!stateDistricts.length) return;

  const collection = { type: 'FeatureCollection', features: stateDistricts.map(d => d.feature) };
  const padX = W * 0.07;
  const padTop = H * 0.15;
  const padBot = H * 0.10;

  const projection = d3.geoMercator().fitExtent([[padX, padTop], [W - padX, H - padBot]], collection);
  const path = d3.geoPath(projection, ctx);

  // 2. Snappy Move-and-Stop Camera Logic (Light, Fast Glide -> Crisp Lock!)
  const snappyDuration = Math.min(240, Math.max(120, delaySec * 320)); // Moves in ~0.18s, then holds steady!

  if (activeZoomIndex >= 0 && stateDistricts[activeZoomIndex] && maxZoom > 1.01) {
    const activeDist = stateDistricts[activeZoomIndex];
    const { centroid } = getBestLabelPoint(activeDist.feature, path);

    if (!isNaN(centroid[0])) {
      let focusX = centroid[0];
      let focusY = centroid[1];

      if (camStyle === 'cluster') {
        // Gentle look-ahead that STILL keeps current district comfortably inside central safe zone
        const nextDist = stateDistricts[activeZoomIndex + 1];
        if (nextDist) {
          const nextPt = getBestLabelPoint(nextDist.feature, path).centroid;
          if (!isNaN(nextPt[0])) {
            focusX = centroid[0] * 0.78 + nextPt[0] * 0.22;
            focusY = centroid[1] * 0.78 + nextPt[1] * 0.22;
          }
        }
      }

      const desiredX = (W / 2 - focusX) * maxZoom;
      const desiredY = (H / 2 - focusY) * maxZoom;

      // Deadzone: if current district is already well within center 38% of screen, stay rock-steady without micro-moves!
      const screenX = W / 2 + (centroid[0] - W / 2) * cam.targetScale + cam.targetX;
      const screenY = H / 2 + (centroid[1] - H / 2) * cam.targetScale + cam.targetY;
      const inSafeCenter =
        Math.abs(cam.targetScale - maxZoom) < 0.01 &&
        Math.abs(screenX - W / 2) < W * 0.19 &&
        Math.abs(screenY - H / 2) < H * 0.19;

      if (!inSafeCenter) {
        setCameraTarget(maxZoom, desiredX, desiredY, snappyDuration);
      }
    }
  } else {
    // Crisp 420ms zoom-out back to full state overview at end
    setCameraTarget(1, 0, 0, 420);
  }

  updateCamera();

  ctx.save();
  ctx.translate(W / 2 + cam.x, H / 2 + cam.y);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-W / 2, -H / 2);

  // 3. Base Outline
  stateDistricts.forEach(d => {
    ctx.beginPath();
    path(d.feature);
    ctx.fillStyle = theme === 'dark' ? '#1e293b' : '#e2e8f0';
    ctx.fill();
    ctx.strokeStyle = theme === 'dark' ? '#334155' : '#94a3b8';
    ctx.lineWidth = 1.4 / cam.scale;
    ctx.stroke();
  });

  // 4. Revealed Districts
  const activeDistObj = activeZoomIndex >= 0 ? stateDistricts[activeZoomIndex] : null;
  stateDistricts.forEach(d => {
    if (!d.revealed) return;
    if (d.popProgress < 1) d.popProgress = Math.min(1, d.popProgress + 0.14); // Crisp pop-in

    const t = d.popProgress;
    const scalePop = t < 1 ? (1 + Math.sin(t * Math.PI) * 0.05) : 1;
    const { centroid } = getBestLabelPoint(d.feature, path);

    ctx.save();
    if (!isNaN(centroid[0])) {
      ctx.translate(centroid[0], centroid[1]);
      ctx.scale(scalePop, scalePop);
      ctx.translate(-centroid[0], -centroid[1]);
    }

    ctx.beginPath();
    path(d.feature);
    ctx.fillStyle = d.color;
    ctx.fill();

    ctx.strokeStyle = (activeDistObj === d) ? '#ffffff' : '#0f172a';
    ctx.lineWidth = ((activeDistObj === d) ? 3.5 : 1.5) / cam.scale;
    ctx.stroke();
    ctx.restore();
  });

  // 5. Uniform Clean Typography
  const uniformBaseFont = Math.min(W, H) * 0.0175 * userFontMult;

  stateDistricts.forEach(d => {
    if (!d.revealed) return;
    const { centroid, bounds } = getBestLabelPoint(d.feature, path);
    if (isNaN(centroid[0])) return;

    const polyW = Math.max(16, (bounds[1][0] - bounds[0][0]) * 0.84);
    const polyH = Math.max(14, (bounds[1][1] - bounds[0][1]) * 0.80);
    const text = d.label || d.origName;
    const isCurrent = (activeDistObj === d);

    let fontSize = isCurrent ? uniformBaseFont * 1.12 : uniformBaseFont;
    ctx.font = `700 ${fontSize}px "Noto Sans Devanagari", Inter, sans-serif`;

    const lines = getWrappedLines(text, polyW);
    const maxLineW = Math.max(...lines.map(l => ctx.measureText(l).width));
    const totalTextH = lines.length * fontSize * 1.12;

    const widthRatio = polyW / Math.max(1, maxLineW);
    const heightRatio = polyH / Math.max(1, totalTextH);
    const fitRatio = Math.min(1, widthRatio, heightRatio);

    if (fitRatio < 1) {
      fontSize = Math.max(uniformBaseFont * 0.72, fontSize * fitRatio);
      ctx.font = `700 ${fontSize}px "Noto Sans Devanagari", Inter, sans-serif`;
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    const lineHeight = fontSize * 1.15;
    const startY = centroid[1] - ((lines.length - 1) * lineHeight) / 2;

    lines.forEach((line, i) => {
      const yPos = startY + i * lineHeight;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = Math.max(2.2, fontSize * 0.24);
      ctx.strokeText(line, centroid[0], yPos);

      ctx.fillStyle = '#090d16';
      ctx.fillText(line, centroid[0], yPos);
    });
  });

  ctx.restore();

  // 6. Top & Bottom Fixed Overlays
  const headerTitle = document.getElementById('stateTitleInput').value || currentState;
  ctx.save();
  ctx.fillStyle = theme === 'dark' ? 'rgba(15, 23, 42, 0.82)' : 'rgba(248, 250, 252, 0.85)';
  ctx.fillRect(0, 0, W, H * 0.12);

  ctx.font = `800 ${Math.round(W * 0.042)}px "Noto Sans Devanagari", Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = theme === 'dark' ? '#f8fafc' : '#0f172a';
  ctx.fillText(headerTitle, W / 2, H * 0.072);

  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(W / 2 - 65, H * 0.092, 130, 5);

  const revealedCount = stateDistricts.filter(d => d.revealed).length;
  const counterText = `${revealedCount} / ${stateDistricts.length} जिले`;
  ctx.font = `700 ${Math.round(W * 0.025)}px "Noto Sans Devanagari", Inter, sans-serif`;
  ctx.fillStyle = theme === 'dark' ? 'rgba(248,250,252,0.85)' : 'rgba(15,23,42,0.75)';
  ctx.fillText(counterText, W / 2, H * 0.96);
  ctx.restore();
}

async function exportVideo() {
  if (isRecording || !stateDistricts.length) return;
  resetAll();
  isRecording = true;

  const exportBtn = document.getElementById('exportBtn');
  const recBadge = document.getElementById('recBadge');
  exportBtn.disabled = true;
  recBadge.style.display = 'flex';

  const stream = canvas.captureStream(30);
  const mimeTypes = [
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm'
  ];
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
    a.download = `${currentState.replace(/\s+/g, '_')}_Reel.${ext}`;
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
  }, 700);
}

// Event Listeners
document.getElementById('stateSelect').addEventListener('change', (e) => selectState(e.target.value));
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
