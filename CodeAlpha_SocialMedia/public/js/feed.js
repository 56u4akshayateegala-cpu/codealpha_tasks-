let currentUser = null;
let activeFeed = 'all';

const composerCard = document.getElementById('composer-card');
const guestBanner = document.getElementById('guest-banner');
const postForm = document.getElementById('post-form');
const postContent = document.getElementById('post-content');
const charCount = document.getElementById('char-count');
const postsList = document.getElementById('posts-list');
const peopleList = document.getElementById('people-list');
const tabAll = document.getElementById('tab-all');
const tabFollowing = document.getElementById('tab-following');

// Character counter for post box
postContent.addEventListener('input', () => {
  charCount.textContent = `${postContent.value.length} / 500`;
});

// Publish a new post
postForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const content = postContent.value.trim();
  if (!content) return;

  const res = await fetch('/api/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content })
  });
  const data = await res.json();

  if (!res.ok) {
    showToast(data.error || 'Could not publish post');
    return;
  }

  postContent.value = '';
  charCount.textContent = '0 / 500';
  showToast('Post published!');
  loadPosts();
});

// Switch between All Posts and Following feeds
tabAll.addEventListener('click', () => {
  activeFeed = 'all';
  tabAll.classList.add('active');
  tabFollowing.classList.remove('active');
  loadPosts();
});

tabFollowing.addEventListener('click', () => {
  activeFeed = 'following';
  tabFollowing.classList.add('active');
  tabAll.classList.remove('active');
  loadPosts();
});

async function loadPosts() {
  const url = activeFeed === 'following' ? '/api/posts?feed=following' : '/api/posts';
  const res = await fetch(url);
  const posts = await res.json();

  if (activeFeed === 'following' && posts.length === 0) {
    postsList.innerHTML =
      '<div class="card"><p style="color: var(--muted);">Follow some people on the right (or log in) to see their posts here!</p></div>';
    return;
  }

  renderPostsList(postsList, posts, currentUser, loadPosts);
}

async function loadPeople() {
  const res = await fetch('/api/users');
  const users = await res.json();

  const others = currentUser ? users.filter((u) => u.id !== currentUser.id) : users;

  if (others.length === 0) {
    peopleList.innerHTML = '<p style="color: var(--muted);">No other users yet.</p>';
    return;
  }

  peopleList.innerHTML = others
    .map(
      (u) => `
      <div class="user-row">
        <a href="/profile.html?username=${encodeURIComponent(u.username)}" style="display: flex; align-items: center; gap: 10px;">
          ${avatarHtml(u.name, u.avatar_color, 'avatar-sm')}
          <div>
            <div style="font-weight: 600; font-size: 0.92rem;">${escapeHtml(u.name)}</div>
            <div style="color: var(--muted); font-size: 0.82rem;">
              @${escapeHtml(u.username)} • <span id="fcount-${u.id}">${u.followers_count}</span> followers
            </div>
          </div>
        </a>
        <button
          class="btn btn-sm ${u.is_following ? 'btn-outline' : 'btn-primary'} follow-btn"
          data-id="${u.id}"
        >
          ${u.is_following ? 'Following' : 'Follow'}
        </button>
      </div>
    `
    )
    .join('');

  peopleList.querySelectorAll('.follow-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!currentUser) {
        showToast('Please log in to follow people');
        return;
      }
      const userId = btn.dataset.id;
      const res = await fetch(`/api/users/${userId}/follow`, { method: 'POST' });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || 'Could not update follow');
        return;
      }

      btn.textContent = data.following ? 'Following' : 'Follow';
      btn.className = `btn btn-sm ${data.following ? 'btn-outline' : 'btn-primary'} follow-btn`;
      document.getElementById(`fcount-${userId}`).textContent = data.followersCount;

      if (activeFeed === 'following') loadPosts();
    });
  });
}

async function initFeedPage() {
  currentUser = await loadNavUser();
  if (currentUser) {
    composerCard.style.display = 'block';
    guestBanner.style.display = 'none';
  } else {
    composerCard.style.display = 'none';
    guestBanner.style.display = 'block';
  }
  loadPosts();
  loadPeople();
}

initFeedPage();