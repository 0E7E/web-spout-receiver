const canvas = document.querySelector('#video-canvas');
const context = canvas.getContext('2d');
const emptyState = document.querySelector('#empty-state');
const label = document.querySelector('#stream-label');
const status = document.querySelector('.status');
const statusText = document.querySelector('#status-text');
const resolution = document.querySelector('#resolution');
const fps = document.querySelector('#fps');
const frameCount = document.querySelector('#frame-count');
const relayUrl = document.querySelector('#relay-url');
const connectButton = document.querySelector('#connect-button');

let socket, testAnimation, frames = 0, lastFpsTime = performance.now(), framesAtLastFps = 0;

function setStatus(kind, text) { status.className = `status ${kind}`; statusText.textContent = text; }
function updateStats(width, height) {
  frames++;
  resolution.textContent = `${width} × ${height}`;
  frameCount.textContent = `${frames.toLocaleString()} frames`;
  const now = performance.now();
  if (now - lastFpsTime >= 500) { fps.textContent = `${Math.round((frames - framesAtLastFps) * 1000 / (now - lastFpsTime))} fps`; lastFpsTime = now; framesAtLastFps = frames; }
}
function beginStream() { emptyState.hidden = true; label.hidden = false; }
function stopTest() { if (testAnimation) cancelAnimationFrame(testAnimation); testAnimation = undefined; }
function drawImage(image) { const { width, height } = image; if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; } context.drawImage(image, 0, 0); beginStream(); updateStats(width, height); }

async function showFrame(data) {
  try { drawImage(await createImageBitmap(data)); } catch (error) { console.warn('受信フレームを描画できませんでした', error); }
}
function disconnect() { stopTest(); if (socket) { socket.close(); socket = undefined; } connectButton.textContent = '接続'; setStatus('', '切断中'); }
function connect() {
  const url = relayUrl.value.trim();
  if (!/^wss?:\/\//.test(url)) { setStatus('', 'URL が正しくありません'); return; }
  stopTest(); if (socket) socket.close(); setStatus('connecting', '接続中…'); connectButton.textContent = '切断';
  const newSocket = new WebSocket(url); socket = newSocket; newSocket.binaryType = 'blob';
  newSocket.onopen = () => { if (socket === newSocket) setStatus('connected', '接続済み'); };
  newSocket.onmessage = event => {
    if (event.data instanceof Blob) showFrame(event.data);
    else { try { const message = JSON.parse(event.data); if (message.type === 'info') setStatus('connected', message.name || '接続済み'); } catch { /* relay status text is optional */ } }
  };
  newSocket.onerror = () => { if (socket === newSocket) setStatus('', '接続エラー'); };
  newSocket.onclose = () => { if (socket === newSocket) { socket = undefined; connectButton.textContent = '接続'; setStatus('', '切断されました'); } };
}
function testPattern() {
  if (testAnimation) { stopTest(); setStatus('', 'テスト停止'); return; }
  if (socket) disconnect(); setStatus('testing', 'テスト映像'); frames = 0; lastFpsTime = performance.now();
  const width = 1280, height = 720; canvas.width = width; canvas.height = height; beginStream();
  const render = time => {
    const t = time / 1000, g = context.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, `hsl(${215 + Math.sin(t * .3) * 35} 80% 22%)`); g.addColorStop(1, `hsl(${280 + Math.cos(t * .3) * 35} 80% 26%)`); context.fillStyle = g; context.fillRect(0, 0, width, height);
    for (let i = 0; i < 9; i++) { context.fillStyle = `hsl(${i * 42} 88% 60%)`; context.fillRect(i * width / 9, 0, width / 9, 110); }
    context.fillStyle = '#fff'; context.font = '700 54px system-ui'; context.fillText('SPOUT → WEB', 62, 275); context.font = '24px ui-monospace, monospace'; context.fillStyle = '#cbd9ff'; context.fillText('BROWSER RECEIVER / TEST SIGNAL', 65, 320);
    context.strokeStyle = '#ffffff35'; context.lineWidth = 2; for (let x = 0; x < width; x += 80) { context.beginPath(); context.moveTo(x, 390); context.lineTo(x, height); context.stroke(); } for (let y = 390; y < height; y += 55) { context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke(); }
    context.fillStyle = '#fff'; context.font = '600 38px ui-monospace, monospace'; context.fillText(new Date().toLocaleTimeString('ja-JP', { hour12: false }), 62, 650); updateStats(width, height); testAnimation = requestAnimationFrame(render);
  }; testAnimation = requestAnimationFrame(render);
}
connectButton.addEventListener('click', () => socket ? disconnect() : connect());
document.querySelector('#test-button').addEventListener('click', testPattern);
document.querySelector('#fullscreen-button').addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : document.querySelector('#viewer-frame').requestFullscreen());
document.addEventListener('visibilitychange', () => { if (document.hidden && socket) setStatus('connected', '接続済み（バックグラウンド）'); });
