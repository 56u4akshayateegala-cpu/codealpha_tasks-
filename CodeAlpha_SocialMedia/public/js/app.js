function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

function showToast(message) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2200);
}

function avatarHtml(name, color, sizeClass = '') {
  const letter = (name || '?').trim().charAt(0).toUpperCase();
  return `<div class="avatar ${sizeClass}" style="background: ${escapeHtml(color || '#4f46e5')};">${escapeHtml(letter)}</div>`;
}

function formatDate(dateStr) {
  const date = new Date(dateStr.replace(' ', 'T') + 'Z');
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// ==================== NAVBAR AUTH ====================

async function loadNavUser() {
  const authNav = document.getElementById('auth-nav');
  if (!authNav) return null;

  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();

    if (data.user) {
      authNav.innerHTML = `
        <a href="/profile.html?username=${encodeURIComponent(data.user.username)}" class="nav-link">
          @${escapeHtml(data.user.username)}
        </a>
        <button id="logout-btn" class="btn btn-outline btn-sm">Logout</button>
      `;
      document.getElementById('logout-btn').addEventListener('click', async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        window.location.href = '/';
      });
      return data.user;
    } else {
      authNav.innerHTML = `<a href="/login.html" class="btn btn-primary btn-sm">Login / Register</a>`;
      return null;
    }
  } catch {
    authNav.innerHTML = `<a href="/login.html" class="btn btn-primary btn-sm">Login / Register</a>`;
    return null;
  }
}

// ==================== SHARED POSTS RENDERER ====================

function renderCommentHtml(c) {
  return `
    <div class="comment-item">
      <a href="/profile.html?username=${encodeURIComponent(c.author_username)}">
        ${avatarHtml(c.author_name, c.author_color, 'avatar-sm')}
      </a>
      <div>
        <div style="font-size: 0.88rem;">
          <a href="/profile.html?username=${encodeURIComponent(c.author_username)}" style="font-weight: 700;">
            ${escapeHtml(c.author_name)}
          </a>
          <span style="color: var(--muted);">@${escapeHtml(c.author_username)}</span>
        </div>
        <div style="font-size: 0.92rem;">${escapeHtml(c.content)}</div>
      </div>
    </div>
  `;
}

function renderPostsList(container, posts, currentUser, onReload) {
  if (!posts || posts.length === 0) {
    container.innerHTML = '<div class="card"><p style="color: var(--muted);">No posts to show yet.</p></div>';
    return;
  }

  container.innerHTML = posts
    .map((post) => {
      const isOwner = currentUser && currentUser.id === post.user_id;
      const commentsHtml = post.comments.map(renderCommentHtml).join('');

      return `
        <article class="card">
          <div class="post-header">
            <a href="/profile.html?username=${encodeURIComponent(post.author_username)}" class="post-author">
              ${avatarHtml(post.author_name, post.author_color)}
              <div>
                <div class="post-author-name">${escapeHtml(post.author_name)}</div>
                <div class="post-meta">@${escapeHtml(post.author_username)} • ${escapeHtml(formatDate(post.created_at))}</div>
              </div>
            </a>
            ${
              isOwner
                ? `<button class="btn btn-danger btn-sm delete-post-btn" data-id="${post.id}">Delete</button>`
                : ''
            }
          </div>

          <p class="post-content">${escapeHtml(post.content)}</p>

          <div class="post-actions">
            <button class="action-btn like-btn ${post.liked_by_me ? 'liked' : ''}" data-id="${post.id}">
              <span>${post.liked_by_me ? '❤️' : '🤍'}</span>
              <span class="like-count">${post.like_count}</span> Like
            </button>
            <button class="action-btn toggle-comments-btn" data-id="${post.id}">
              💬 <span id="comment-count-${post.id}">${post.comment_count}</span> Comments
            </button>
          </div>

          <div class="comments-box" id="comments-box-${post.id}">
            <div id="comments-list-${post.id}">${commentsHtml}</div>
            <form class="comment-form" data-id="${post.id}">
              <input type="text" placeholder="Write a comment..." required />
              <button type="submit" class="btn btn-primary btn-sm">Reply</button>
            </form>
          </div>
        </article>
      `;
    })
    .join('');

  // Like / Unlike
  container.querySelectorAll('.like-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!currentUser) {
        showToast('Please log in to like posts');
        return;
      }
      const postId = btn.dataset.id;
      const res = await fetch(`/api/posts/${postId}/like`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not update like');
        return;
      }
      btn.classList.toggle('liked', data.liked);
      btn.innerHTML = `<span>${data.liked ? '❤️' : '🤍'}</span> <span class="like-count">${data.likeCount}</span> Like`;
    });
  });

  // Toggle comments box open/closed
  container.querySelectorAll('.toggle-comments-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const box = document.getElementById(`comments-box-${btn.dataset.id}`);
      box.style.display = box.style.display === 'none' ? 'block' : 'none';
    });
  });

  // Add a new comment
  container.querySelectorAll('.comment-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) {
        showToast('Please log in to write a comment');
        return;
      }
      const postId = form.dataset.id;
      const input = form.querySelector('input');
      const content = input.value.trim();
      if (!content) return;

      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not post comment');
        return;
      }

      document.getElementById(`comments-list-${postId}`).insertAdjacentHTML('beforeend', renderCommentHtml(data));
      const countEl = document.getElementById(`comment-count-${postId}`);
      countEl.textContent = Number(countEl.textContent) + 1;
      input.value = '';
    });
  });

  // Delete own post
  container.querySelectorAll('.delete-post-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await fetch(`/api/posts/${btn.dataset.id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Post deleted');
        if (onReload) onReload();
      }
    });
  });
}