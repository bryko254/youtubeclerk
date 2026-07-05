// Content script for YouTube Watch Tracker
let lastVideoId = null;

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

function showNotification(count, lastWatchedTime) {
    // Remove existing toast if any
    const existingToast = document.getElementById('yt-watch-tracker-toast');
    if (existingToast) {
        existingToast.remove();
    }

    // Create toast container
    const toast = document.createElement('div');
    toast.id = 'yt-watch-tracker-toast';

    // Create content container
    const content = document.createElement('div');
    content.id = 'yt-watch-tracker-toast-content';

    // Title / main text
    const titleText = document.createElement('p');
    titleText.id = 'yt-watch-tracker-toast-title';
    titleText.innerHTML = `🎬 You've watched this video <strong>${count} times</strong> before!`;
    content.appendChild(titleText);

    // Subtext (last watched info)
    if (lastWatchedTime) {
        const subText = document.createElement('p');
        subText.id = 'yt-watch-tracker-toast-sub';
        subText.textContent = `Last watched: ${formatRelativeTime(lastWatchedTime)}`;
        content.appendChild(subText);
    }

    // Close button
    const closeBtn = document.createElement('button');
    closeBtn.id = 'yt-watch-tracker-toast-close';
    closeBtn.innerHTML = '&times;';
    closeBtn.onclick = () => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    };

    toast.appendChild(content);
    toast.appendChild(closeBtn);
    document.body.appendChild(toast);

    // Trigger animation
    setTimeout(() => {
        toast.classList.add('show');
    }, 100);

    // Auto-remove after 8 seconds
    setTimeout(() => {
        if (toast.parentNode) {
            toast.classList.remove('show');
            setTimeout(() => {
                if (toast.parentNode) toast.remove();
            }, 300);
        }
    }, 8000);
}

function getTitle(callback) {
    let attempts = 0;
    const interval = setInterval(() => {
        let title = document.querySelector('h1.ytd-watch-metadata')?.textContent?.trim() || 
                    document.querySelector('.ytd-video-primary-info-renderer h1')?.textContent?.trim();
        
        if (!title && document.title && document.title !== "YouTube") {
            title = document.title.replace(' - YouTube', '');
        }
        
        if (title || attempts > 10) {
            clearInterval(interval);
            callback(title || "Unknown YouTube Video");
        }
        attempts++;
    }, 1000);
}

function handleNewVideo(videoId) {
    // Wait for the video title to load
    getTitle((title) => {
        chrome.storage.local.get([videoId], (result) => {
            const history = result[videoId];
            const now = Date.now();
            let newCount = 1;
            let watchedAt = [now];
            let lastWatched = null;

            if (history) {
                newCount = (history.count || 0) + 1;
                watchedAt = [...(history.watchedAt || []), now];
                lastWatched = history.watchedAt ? history.watchedAt[history.watchedAt.length - 1] : null;
                
                // Show notification for repeating viewers
                showNotification(history.count, lastWatched);
            }

            // Save updated history
            const updateObj = {};
            updateObj[videoId] = {
                videoId: videoId,
                title: title,
                url: window.location.href,
                count: newCount,
                watchedAt: watchedAt
            };

            chrome.storage.local.set(updateObj, () => {
                console.log(`[YouTube Watch Tracker] Recorded watch for video: ${title} (Total: ${newCount})`);
            });
        });
    });
}

function checkUrlChange() {
    if (window.location.pathname === '/watch') {
        const urlParams = new URLSearchParams(window.location.search);
        const videoId = urlParams.get('v');
        if (videoId && videoId !== lastVideoId) {
            lastVideoId = videoId;
            handleNewVideo(videoId);
        }
    } else {
        lastVideoId = null;
    }
}

// Start polling for SPA navigation changes
setInterval(checkUrlChange, 1000);
checkUrlChange();
