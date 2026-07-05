// Popup script for YouTube Watch Tracker

function formatRelativeTime(timestamp) {
    if (!timestamp) return "";
    const now = Date.now();
    const diff = now - timestamp;
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days === 1) return "yesterday";
    if (days < 30) return `${days}d ago`;
    
    return new Date(timestamp).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
}

function loadHistory() {
    chrome.storage.local.get(null, (items) => {
        const historyList = document.getElementById('history-list');
        const totalStats = document.getElementById('total-stats');
        const searchInput = document.getElementById('search-input');
        
        // Filter keys that represent YouTube video history records
        const videos = Object.keys(items)
            .filter(key => items[key] && items[key].videoId)
            .map(key => items[key]);
        
        // Sort by the latest watch time descending
        videos.sort((a, b) => {
            const timeA = a.watchedAt ? a.watchedAt[a.watchedAt.length - 1] : 0;
            const timeB = b.watchedAt ? b.watchedAt[b.watchedAt.length - 1] : 0;
            return timeB - timeA;
        });

        // Update total watch stats
        const totalViews = videos.reduce((acc, curr) => acc + (curr.count || 0), 0);
        const uniqueVideos = videos.length;
        totalStats.textContent = `Videos: ${uniqueVideos} | Total Views: ${totalViews}`;

        const renderList = (filteredVideos) => {
            historyList.innerHTML = '';
            
            if (filteredVideos.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'empty-state';
                empty.textContent = searchInput.value ? 'No matching videos found.' : 'No watch history recorded yet.';
                historyList.appendChild(empty);
                return;
            }

            filteredVideos.forEach(video => {
                const item = document.createElement('div');
                item.className = 'video-item';

                const header = document.createElement('div');
                header.className = 'video-header';

                const link = document.createElement('a');
                link.className = 'video-title';
                link.href = video.url;
                link.target = '_blank';
                link.textContent = video.title || 'Untitled Video';
                link.title = video.title || '';
                
                // Clicking opens the link in a new tab
                link.onclick = (e) => {
                    e.preventDefault();
                    chrome.tabs.create({ url: video.url });
                };

                const badge = document.createElement('span');
                badge.className = 'watch-badge';
                badge.textContent = `${video.count} view${video.count > 1 ? 's' : ''}`;

                header.appendChild(link);
                header.appendChild(badge);

                const meta = document.createElement('div');
                meta.className = 'video-meta';

                const lastWatchedText = document.createElement('span');
                const lastTimestamp = video.watchedAt ? video.watchedAt[video.watchedAt.length - 1] : null;
                lastWatchedText.textContent = lastTimestamp ? `Last seen: ${formatRelativeTime(lastTimestamp)}` : '';

                meta.appendChild(lastWatchedText);

                item.appendChild(header);
                item.appendChild(meta);
                historyList.appendChild(item);
            });
        };

        // Initial render
        renderList(videos);

        // Filter on search input
        searchInput.oninput = () => {
            const query = searchInput.value.toLowerCase().trim();
            const filtered = videos.filter(v => v.title && v.title.toLowerCase().includes(query));
            renderList(filtered);
        };
    });
}

document.getElementById('clear-all-btn').onclick = () => {
    if (confirm('Are you sure you want to clear your entire watch history? This action cannot be undone.')) {
        chrome.storage.local.clear(() => {
            loadHistory();
        });
    }
};

// Load history on popup open
document.addEventListener('DOMContentLoaded', loadHistory);
