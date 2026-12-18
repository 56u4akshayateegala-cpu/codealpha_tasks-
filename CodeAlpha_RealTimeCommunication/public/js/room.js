const params = new URLSearchParams(window.location.search);
const roomCode = (params.get('code') || '').trim().toUpperCase();

const videoGrid = document.getElementById('video-grid');
const localVideo = document.getElementById('local-video');
const localLabel = document.getElementById('local-label');
const participantCountEl = document.getElementById('participant-count');

const micBtn = document.getElementById('mic-btn');
const camBtn = document.getElementById('cam-btn');
const shareBtn = document.getElementById('share-btn');
const wbToggleBtn = document.getElementById('wb-toggle-btn');

const whiteboardArea = document.getElementById('whiteboard-area');
const canvas = document.getElementById('whiteboard-canvas');
const ctx = canvas.getContext('2d');

const chatMessages = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const fileInput = document.getElementById('file-input');

let currentUser = null;
let socket = null;
let localStream = null;
let screenStream = null;
let micEnabled = true;
let camEnabled = true;
let roomAesKey = null;

// Map of peerSocketId -> RTCPeerConnection
const peers = new Map();
const ICE_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

function updateParticipantCount() {
  participantCountEl.textContent = `👥 ${peers.size + 1} in room`;
}

// ==================== AES-GCM END-TO-END ENCRYPTION ====================

async function deriveRoomKey(code) {
  const enc = new TextEncoder();
  const hash = await crypto.subtle.digest('SHA-256', enc.encode('AlphaMeet::' + code));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function encryptBuffer(arrayBuffer) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, roomAesKey, arrayBuffer);
  return {
    iv: bufferToBase64(iv),
    ciphertext: bufferToBase64(encrypted)
  };
}

async function decryptBuffer(ivB64, ciphertextB64) {
  const iv = base64ToBytes(ivB64);
  const data = base64ToBytes(ciphertextB64);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, roomAesKey, data);
}

// ==================== WEBRTC VIDEO & SCREEN SHARING ====================

function createPeerConnection(peerId, peerName, isInitiator) {
  if (peers.has(peerId)) return peers.get(peerId);

  const pc = new RTCPeerConnection(ICE_CONFIG);
  peers.set(peerId, pc);
  updateParticipantCount();

  // Attach our camera/mic (or active screen) tracks
  const activeStream = screenStream || localStream;
  if (activeStream) {
    activeStream.getTracks().forEach((track) => pc.addTrack(track, activeStream));
  }

  pc.onicecandidate = (e) => {
    if (e.candidate) {
      socket.emit('webrtc-ice-candidate', { to: peerId, candidate: e.candidate });
    }
  };

  pc.ontrack = (e) => {
    let tile = document.getElementById(`tile-${peerId}`);
    if (!tile) {
      tile = document.createElement('div');
      tile.className = 'video-tile';
      tile.id = `tile-${peerId}`;
      tile.innerHTML = `
        <video id="video-${peerId}" autoplay playsinline></video>
        <div class="video-label">${escapeHtml(peerName || 'Participant')}</div>
      `;
      videoGrid.appendChild(tile);
    }
    const videoEl = document.getElementById(`video-${peerId}`);
    videoEl.srcObject = e.streams[0];
  };

  if (isInitiator) {
    pc.createOffer()
      .then((offer) => pc.setLocalDescription(offer))
      .then(() => {
        socket.emit('webrtc-offer', { to: peerId, offer: pc.localDescription });
      })
      .catch(console.error);
  }

  return pc;
}

function removePeer(peerId) {
  const pc = peers.get(peerId);
  if (pc) {
    pc.close();
    peers.delete(peerId);
  }
  const tile = document.getElementById(`tile-${peerId}`);
  if (tile) tile.remove();
  updateParticipantCount();
}

async function startLocalMedia() {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    localVideo.srcObject = localStream;
  } catch {
    // Fallback if camera is missing or busy (e.g. testing 2 tabs on one laptop)
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
      camEnabled = false;
      camBtn.textContent = '📷 Cam Off';
      camBtn.classList.add('off');
    } catch {
      localStream = null;
      micEnabled = false;
      camEnabled = false;
      micBtn.textContent = '🎤 No Mic';
      camBtn.textContent = '📷 No Cam';
      micBtn.classList.add('off');
      camBtn.classList.add('off');
    }
  }
}

micBtn.addEventListener('click', () => {
  if (!localStream) return;
  const audioTracks = localStream.getAudioTracks();
  if (audioTracks.length === 0) return;
  micEnabled = !micEnabled;
  audioTracks.forEach((t) => (t.enabled = micEnabled));
  micBtn.textContent = micEnabled ? '🎤 Mute' : '🎤 Unmute';
  micBtn.classList.toggle('off', !micEnabled);
});

camBtn.addEventListener('click', () => {
  if (!localStream) return;
  const videoTracks = localStream.getVideoTracks();
  if (videoTracks.length === 0) return;
  camEnabled = !camEnabled;
  videoTracks.forEach((t) => (t.enabled = camEnabled));
  camBtn.textContent = camEnabled ? '📷 Cam Off' : '📷 Cam On';
  camBtn.classList.toggle('off', !camEnabled);
});

shareBtn.addEventListener('click', async () => {
  if (screenStream) {
    stopScreenShare();
    return;
  }

  try {
    screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    const screenTrack = screenStream.getVideoTracks()[0];
    localVideo.srcObject = screenStream;
    shareBtn.classList.add('active');
    shareBtn.textContent = '🛑 Stop Share';

    for (const pc of peers.values()) {
      const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
      if (sender) {
        await sender.replaceTrack(screenTrack);
      } else {
        pc.addTrack(screenTrack, screenStream);
      }
    }

    screenTrack.onended = () => stopScreenShare();
  } catch {
    // User cancelled screen picker
  }
});

async function stopScreenShare() {
  if (!screenStream) return;
  screenStream.getTracks().forEach((t) => t.stop());
  screenStream = null;

  shareBtn.classList.remove('active');
  shareBtn.textContent = '🖥️ Share Screen';
  localVideo.srcObject = localStream;

  const camTrack = localStream ? localStream.getVideoTracks()[0] : null;
  if (camTrack) {
    for (const pc of peers.values()) {
      const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
      if (sender) await sender.replaceTrack(camTrack);
    }
  }
}

// ==================== SHARED WHITEBOARD ====================

let drawing = false;
let eraserMode = false;
let prevPoint = null;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  const snapshot = canvas.toDataURL();
  canvas.width = rect.width;
  canvas.height = rect.height;
  const img = new Image();
  img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.src = snapshot;
}

function drawStroke(stroke) {
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = stroke.size;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(stroke.x0 * canvas.width, stroke.y0 * canvas.height);
  ctx.lineTo(stroke.x1 * canvas.width, stroke.y1 * canvas.height);
  ctx.stroke();
}

function getNormalizedPoint(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  return {
    x: (clientX - rect.left) / rect.width,
    y: (clientY - rect.top) / rect.height
  };
}

function startDraw(e) {
  drawing = true;
  prevPoint = getNormalizedPoint(e);
}

function moveDraw(e) {
  if (!drawing) return;
  const current = getNormalizedPoint(e);
  const stroke = {
    x0: prevPoint.x,
    y0: prevPoint.y,
    x1: current.x,
    y1: current.y,
    color: eraserMode ? '#ffffff' : document.getElementById('wb-color').value,
    size: eraserMode ? 18 : Number(document.getElementById('wb-size').value)
  };
  drawStroke(stroke);
  socket.emit('whiteboard-draw', stroke);
  prevPoint = current;
}

function stopDraw() {
  drawing = false;
  prevPoint = null;
}

canvas.addEventListener('mousedown', startDraw);
canvas.addEventListener('mousemove', moveDraw);
window.addEventListener('mouseup', stopDraw);

canvas.addEventListener('touchstart', startDraw);
canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  moveDraw(e);
});
window.addEventListener('touchend', stopDraw);

document.getElementById('wb-eraser').addEventListener('click', (e) => {
  eraserMode = !eraserMode;
  e.target.classList.toggle('btn-primary', eraserMode);
});

document.getElementById('wb-clear').addEventListener('click', () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  socket.emit('whiteboard-clear');
});

wbToggleBtn.addEventListener('click', () => {
  const showWb = !whiteboardArea.classList.contains('active');
  whiteboardArea.classList.toggle('active', showWb);
  videoGrid.style.display = showWb ? 'none' : 'grid';
  wbToggleBtn.classList.toggle('active', showWb);
  if (showWb) {
    setTimeout(resizeCanvas, 50);
  }
});

// ==================== ENCRYPTED CHAT & FILES ====================

function appendChatMessage(sender, htmlBody) {
  const div = document.createElement('div');
  div.className = 'chat-msg';
  div.innerHTML = `<div class="chat-msg-meta">${escapeHtml(sender)}</div><div>${htmlBody}</div>`;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;

  const encoded = new TextEncoder().encode(text);
  const encrypted = await encryptBuffer(encoded);
  socket.emit('encrypted-chat', encrypted);
  chatInput.value = '';
});

fileInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    alert('Please choose a file smaller than 5 MB.');
    fileInput.value = '';
    return;
  }

  const buffer = await file.arrayBuffer();
  const encrypted = await encryptBuffer(buffer);
  socket.emit('encrypted-file', {
    fileName: file.name,
    fileType: file.type || 'application/octet-stream',
    fileSize: file.size,
    ...encrypted
  });
  fileInput.value = '';
});

// ==================== INITIALIZE ROOM ====================

document.getElementById('copy-code-btn').addEventListener('click', () => {
  navigator.clipboard.writeText(roomCode);
  document.getElementById('copy-code-btn').innerHTML = `Code: ${escapeHtml(roomCode)} ✅`;
});

async function initRoom() {
  if (!roomCode) {
    window.location.href = '/';
    return;
  }

  const authRes = await fetch('/api/auth/me');
  const { user } = await authRes.json();
  if (!user) {
    window.location.href = '/';
    return;
  }
  currentUser = user;
  localLabel.textContent = `${user.name} (You)`;

  const roomRes = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}`);
  if (!roomRes.ok) {
    alert('Room not found!');
    window.location.href = '/';
    return;
  }
  const room = await roomRes.json();
  document.getElementById('room-title').textContent = room.title;
  document.getElementById('room-code-text').textContent = room.room_code;

  roomAesKey = await deriveRoomKey(room.room_code);
  await startLocalMedia();

  socket = io();

  socket.on('room-joined', ({ existingUsers, strokes }) => {
    for (const peer of existingUsers) {
      createPeerConnection(peer.socketId, peer.name, true);
    }
    if (strokes && strokes.length > 0) {
      resizeCanvas();
      strokes.forEach(drawStroke);
    }
  });

  socket.on('user-joined', ({ socketId, name }) => {
    appendChatMessage('System', `${escapeHtml(name)} joined the meeting.`);
    updateParticipantCount();
  });

  socket.on('user-left', ({ socketId, name }) => {
    removePeer(socketId);
    appendChatMessage('System', `${escapeHtml(name)} left the meeting.`);
  });

  socket.on('webrtc-offer', async ({ from, fromName, offer }) => {
    const pc = createPeerConnection(from, fromName, false);
    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit('webrtc-answer', { to: from, answer: pc.localDescription });
  });

  socket.on('webrtc-answer', async ({ from, answer }) => {
    const pc = peers.get(from);
    if (pc) await pc.setRemoteDescription(new RTCSessionDescription(answer));
  });

  socket.on('webrtc-ice-candidate', async ({ from, candidate }) => {
    const pc = peers.get(from);
    if (pc && candidate) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error(err);
      }
    }
  });

  socket.on('whiteboard-draw', (stroke) => {
    drawStroke(stroke);
  });

  socket.on('whiteboard-clear', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  });

  socket.on('encrypted-chat', async ({ senderName, iv, ciphertext }) => {
    try {
      const decrypted = await decryptBuffer(iv, ciphertext);
      const text = new TextDecoder().decode(decrypted);
      appendChatMessage(senderName, escapeHtml(text));
    } catch {
      appendChatMessage(senderName, '🔒 [Unable to decrypt message]');
    }
  });

  socket.on('encrypted-file', async ({ senderName, fileName, fileType, fileSize, iv, ciphertext }) => {
    try {
      const decrypted = await decryptBuffer(iv, ciphertext);
      const blob = new Blob([decrypted], { type: fileType });
      const url = URL.createObjectURL(blob);
      const kb = Math.max(1, Math.round(fileSize / 1024));
      appendChatMessage(
        senderName,
        `Shared an encrypted file (${kb} KB):<br>
         <a href="${url}" download="${escapeHtml(fileName)}" class="file-link">⬇️ ${escapeHtml(fileName)}</a>`
      );
    } catch {
      appendChatMessage(senderName, '🔒 [Unable to decrypt shared file]');
    }
  });

  socket.emit('join-room', { roomCode: room.room_code });
}

initRoom();