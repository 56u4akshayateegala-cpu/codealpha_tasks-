const profileCard = document.getElementById('profile-card');
const profilePosts = document.getElementById('profile-posts');
const params = new URLSearchParams(window.location.search);

let currentUser = null;
let targetUsername = params.get('username');

async function loadProfile() {
  if (!targetUsername && currentUser) {
    targetUsername = currentUser.username;
  }

  if (!targetUsername) {
    profileCard.innerHTML = '<p>No user specified. <a href="/" style="color: var(--primary);">Go to Feed</a></p>';
    profilePosts.innerHTML = '';
    return;
  }

  const res = await fetch(`/api/users/${encodeURIComponent(targetUsername)}`);
  if (!res.ok) {
    profileCard.innerHTML = '<p>User not found.</p>';
    profilePosts.innerHTML = '';
    return;
  }

  const profile = await res.json();
  document.title = `${profile.name} (@${profile.username}) — AlphaSocial`;

  const isOwnProfile = currentUser && currentUser.id === profile.id;

  let actionBtnHtml = '';
  if (isOwnProfile) {
    actionBtnHtml = `<button id="edit-bio-btn" class="btn btn-outline btn-sm">Edit Bio</button>`;
  } else {
    actionBtnHtml = `
      <button id="profile-follow-btn" class="btn ${profile.is_following ? 'btn-outline' : 'btn-primary'}">
        ${profile.is_following ? 'Following' : 'Follow'}
      </button>
    `;
  }

  profileCard.innerHTML = `
    <div class="profile-header">
      <div style="display: flex; gap: 18px; align-items: flex-start; flex-wrap: wrap;">
        ${avatarHtml(profile.name, profile.avatar_color, 'avatar-lg')}
        <div>
          <h1>${escapeHtml(profile.name)}</h1>
          <div style="color: var(--muted); margin-bottom: 8px;">@${escapeHtml(profile.username)}</div>
          <p id="bio-text">${escapeHtml(profile.bio || 'No bio yet.')}</p>
          <div class="profile-stats">
            <span><strong>${profile.posts_count}</strong> Posts</span>
            <span><strong id="followers-count">${profile.followers_count}</strong> Followers</span>
            <span><strong>${profile.following_count}</strong> Following</span>
          </div>
        </div>
      </div>
      <div>${actionBtnHtml}</div>
    </div>

    ${
      isOwnProfile
        ? `
      <form id="bio-form" style="display: none; margin-top: 16px; border-top: 1px solid var(--border); padding-top: 14px;">
        <div class="form-group">
          <label for="bio-input">Update Bio (max 200 characters)</label>
          <input type="text" id="bio-input" maxlength="200" value="${escapeHtml(profile.bio)}" />
        </div>
        <button type="submit" class="btn btn-primary btn-sm">Save Bio</button>
      </form>
    `
        : ''
    }
  `;

  // Handle Follow / Unfollow button on someone else's profile
  const followBtn = document.getElementById('profile-follow-btn');
  if (followBtn) {
    followBtn.addEventListener('click', async () => {
      if (!currentUser) {
        showToast('Please log in to follow users');
        return;
      }
      const followRes = await fetch(`/api/users/${profile.id}/follow`, { method: 'POST' });
      const data = await followRes.json();
      if (!followRes.ok) {
        showToast(data.error || 'Could not update follow');
        return;
      }
      followBtn.textContent = data.following ? 'Following' : 'Follow';
      followBtn.className = `btn ${data.following ? 'btn-outline' : 'btn-primary'}`;
      document.getElementById('followers-count').textContent = data.followersCount;
    });
  }

  // Handle Edit Bio on your own profile
  const editBioBtn = document.getElementById('edit-bio-btn');
  const bioForm = document.getElementById('bio-form');
  if (editBioBtn && bioForm) {
    editBioBtn.addEventListener('click', () => {
      bioForm.style.display = bioForm.style.display === 'none' ? 'block' : 'none';
    });

    bioForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bio = document.getElementById('bio-input').value;
      const bioRes = await fetch('/api/users/me/bio', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bio })
      });
      const data = await bioRes.json();
      if (bioRes.ok) {
        document.getElementById('bio-text').textContent = data.bio || 'No bio yet.';
        bioForm.style.display = 'none';
        showToast('Bio updated!');
      }
    });
  }

  // Load this user's posts
  loadUserPosts(profile.id);
}

async function loadUserPosts(userId) {
  const res = await fetch(`/api/posts?userId=${userId}`);
  const posts = await res.json();
  renderPostsList(profilePosts, posts, currentUser, loadProfile);
}

async function initProfilePage() {
  currentUser = await loadNavUser();
  loadProfile();
}

initProfilePage();