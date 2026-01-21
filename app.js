/**
 * RSS Feed Reader - Modern & Beautiful
 */

// ==================== Configuration ====================
const CONFIG = {
    CACHE_KEY: 'rss_reader_cache',
    CACHE_EXPIRY: 30 * 60 * 1000, // 30 minutes
    REFRESH_INTERVAL: 5 * 60 * 1000, // 5 minutes
    ARTICLES_PER_PAGE: 20,
    RSS2JSON_API: 'https://api.rss2json.com/v1/api.json',
    OPML_FILE: 'opml/BestBlogs_RSS_ALL.opml'
};

// ==================== State Management ====================
const state = {
    feeds: [],
    articles: [],
    filteredArticles: [],
    currentFeedIndex: -1,
    currentPage: 1,
    totalPages: 1,
    isListView: false,
    isLoading: false,
    searchQuery: '',
    sortBy: 'date',
    starredArticles: new Set(),
    readArticles: new Set(),
    lastUpdate: null,
    cache: {}
};

// ==================== DOM Elements ====================
const $ = {
    app: document.getElementById('app'),
    sidebar: document.getElementById('sidebar'),
    menuToggle: document.getElementById('menuToggle'),
    feedList: document.getElementById('feedList'),
    feedCount: document.getElementById('feedCount'),
    feedSearch: document.getElementById('feedSearch'),
    articlesGrid: document.getElementById('articlesGrid'),
    articlesSection: document.getElementById('articlesSection'),
    emptyState: document.getElementById('emptyState'),
    currentFeedTitle: document.getElementById('currentFeedTitle'),
    currentFeedName: document.getElementById('currentFeedName'),
    globalSearch: document.getElementById('globalSearch'),
    searchClear: document.getElementById('searchClear'),
    sortSelect: document.getElementById('sortSelect'),
    articleCount: document.getElementById('articleCount'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    lastUpdate: document.getElementById('lastUpdate'),
    clearCacheBtn: document.getElementById('clearCacheBtn'),
    refreshBtn: document.getElementById('refreshBtn'),
    viewModeBtn: document.getElementById('viewModeBtn'),
    viewGridIcon: document.querySelector('.view-grid-icon'),
    viewListIcon: document.querySelector('.view-list-icon'),
    importOpmlBtn: document.getElementById('importOpmlBtn'),
    opmlInput: document.getElementById('opmlInput'),
    startImportBtn: document.getElementById('startImportBtn'),
    prevPageBtn: document.getElementById('prevPageBtn'),
    nextPageBtn: document.getElementById('nextPageBtn'),
    paginationInfo: document.getElementById('paginationInfo'),
    filterTabs: document.querySelectorAll('.filter-tab'),
    articleModal: document.getElementById('articleModal'),
    modalTitle: document.getElementById('modalTitle'),
    modalSource: document.getElementById('modalSource'),
    modalDate: document.getElementById('modalDate'),
    modalBody: document.getElementById('modalBody'),
    modalOriginalLink: document.getElementById('modalOriginalLink'),
    modalClose: document.getElementById('modalClose'),
    toastContainer: document.getElementById('toastContainer')
};

// ==================== Initialization ====================
function init() {
    bindEvents();
    loadCache();
    loadDefaultOPML();
    startAutoRefresh();
}

// ==================== Event Binding ====================
function bindEvents() {
    // Mobile menu toggle
    $.menuToggle.addEventListener('click', toggleSidebar);

    // Search
    $.globalSearch.addEventListener('input', debounce(handleGlobalSearch, 300));
    $.searchClear.addEventListener('click', clearSearch);
    $.feedSearch.addEventListener('input', debounce(filterFeeds, 200));

    // Sort
    $.sortSelect.addEventListener('change', handleSort);

    // View mode
    $.viewModeBtn.addEventListener('click', toggleViewMode);

    // Import OPML
    $.importOpmlBtn.addEventListener('click', () => $.opmlInput.click());
    $.startImportBtn.addEventListener('click', () => $.opmlInput.click());
    $.opmlInput.addEventListener('change', handleOPMLImport);

    // Refresh
    $.refreshBtn.addEventListener('click', refreshCurrentFeed);

    // Clear cache
    $.clearCacheBtn.addEventListener('click', clearCache);

    // Pagination
    $.prevPageBtn.addEventListener('click', () => changePage(-1));
    $.nextPageBtn.addEventListener('click', () => changePage(1));

    // Filter tabs
    $.filterTabs.forEach(tab => {
        tab.addEventListener('click', () => handleFilterTab(tab.dataset.filter));
    });

    // Modal
    $.modalClose.addEventListener('click', closeModal);
    $.articleModal.addEventListener('click', (e) => {
        if (e.target === $.articleModal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });
}

// ==================== OPML Handling ====================
async function loadDefaultOPML() {
    try {
        showLoading(true);
        const response = await fetch(CONFIG.OPML_FILE);
        if (response.ok) {
            const content = await response.text();
            parseOPML(content);
        }
    } catch (error) {
        console.error('Failed to load default OPML:', error);
        showToast('加载默认订阅源失败', 'error');
    }
    showLoading(false);
}

function handleOPMLImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            parseOPML(e.target.result);
            showToast('导入成功！', 'success');
        } catch (error) {
            showToast('导入失败：' + error.message, 'error');
        }
    };
    reader.onerror = () => showToast('读取文件失败', 'error');
reader.readAsText(file);
    event.target.value = '';
}

function parseOPML(content) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(content, 'text/xml');

    // Handle parsing errors
    const parserError = xmlDoc.querySelector('parsererror');
    if (parserError) {
        throw new Error('OPML 格式解析错误');
    }

    const outlines = xmlDoc.querySelectorAll('outline[type="rss"], outline[type="atom"], outline[xmlUrl]');
    const newFeeds = [];
    let id = state.feeds.length;

    outlines.forEach((outline) => {
        const xmlUrl = outline.getAttribute('xmlUrl');
        if (xmlUrl) {
            const title = outline.getAttribute('text') || outline.getAttribute('title') || '未命名订阅';
            const htmlUrl = outline.getAttribute('htmlUrl');

            newFeeds.push({
                id: id++,
                title: title.trim(),
                url: xmlUrl,
                htmlUrl: htmlUrl || '',
                type: outline.getAttribute('type') || 'rss',
                lastUpdated: null,
                unreadCount: 0
            });
        }
    });

    if (newFeeds.length === 0) {
        throw new Error('未找到有效的订阅源');
    }

    state.feeds = [...state.feeds, ...newFeeds];
    saveState();
    renderFeedList();
    updateFeedCount();

    if (state.currentFeedIndex === -1) {
        selectFeed(0);
    }
}

// ==================== Feed List ====================
function renderFeedList() {
    const searchTerm = $.feedSearch.value.toLowerCase();
    const filteredFeeds = state.feeds.filter(feed =>
        feed.title.toLowerCase().includes(searchTerm)
    );

    if (filteredFeeds.length === 0) {
        $.feedList.innerHTML = `
            <div class="loading-state">
                <p>没有找到订阅源</p>
            </div>
        `;
        return;
    }

    $.feedList.innerHTML = filteredFeeds.map((feed, index) => {
        const originalIndex = state.feeds.indexOf(feed);
        const isActive = originalIndex === state.currentFeedIndex;
        const hasUpdates = feed.unreadCount > 0;

        return `
            <div class="feed-item ${isActive ? 'active' : ''} ${hasUpdates ? 'has-updates' : ''}"
                 data-index="${originalIndex}"
                 onclick="selectFeed(${originalIndex})">
                <div class="feed-item-icon"></div>
                <div class="feed-item-content">
                    <div class="feed-item-title">${escapeHtml(feed.title)}</div>
                    <div class="feed-item-meta">
                        <span>${getDomain(feed.url)}</span>
                    </div>
                </div>
                ${hasUpdates ? `<span class="feed-item-unread">${feed.unreadCount}</span>` : ''}
            </div>
        `;
    }).join('');
}

function filterFeeds() {
    renderFeedList();
}

function selectFeed(index) {
    if (index < 0 || index >= state.feeds.length) return;

    state.currentFeedIndex = index;
    state.currentPage = 1;
    state.searchQuery = '';

    // Update UI
    document.querySelectorAll('.feed-item').forEach((item, i) => {
        item.classList.toggle('active', parseInt(item.dataset.index) === index);
    });

    const feed = state.feeds[index];
    $.currentFeedName.textContent = feed.title;
    $.currentFeedTitle.querySelector('.feed-icon').textContent = getFavicon(feed.url);

    // Show articles section
    $.emptyState.style.display = 'none';
    $.articlesSection.style.display = 'block';

    // Load articles
    loadArticles(feed);
}

function getDomain(url) {
    try {
        const hostname = new URL(url).hostname;
        return hostname.replace('www.', '');
    } catch {
        return url;
    }
}

function getFavicon(url) {
    try {
        const hostname = new URL(url).hostname;
        return hostname.split('.')[0].charAt(0).toUpperCase();
    } catch {
        return '📰';
    }
}

// ==================== Articles Loading ====================
async function loadArticles(feed) {
    showLoading(true);

    // Check cache first
    const cacheKey = `feed_${feed.id}`;
    const cachedData = getCachedData(cacheKey);

    if (cachedData && !isExpired(cachedData.timestamp)) {
        state.articles = cachedData.articles;
        state.lastUpdate = cachedData.timestamp;
        updateLastUpdateTime();
        applyFiltersAndRender();
        showLoading(false);
        return;
    }

    try {
        const apiUrl = `${CONFIG.RSS2JSON_API}?rss_url=${encodeURIComponent(feed.url)}`;
        const response = await fetch(apiUrl);

        if (!response.ok) {
            throw new Error('网络请求失败');
        }

        const data = await response.json();

        if (data.status === 'ok') {
            state.articles = data.items.map(item => ({
                ...item,
                feedId: feed.id,
                feedTitle: feed.title,
                isRead: state.readArticles.has(item.guid || item.link),
                isStarred: state.starredArticles.has(item.guid || item.link)
            }));

            // Update unread count
            const unreadCount = state.articles.filter(a => !a.isRead).length;
            feed.unreadCount = unreadCount;
            feed.lastUpdated = Date.now();

            // Cache the articles
            setCachedData(cacheKey, {
                timestamp: Date.now(),
                articles: state.articles
            });

            state.lastUpdate = Date.now();
            updateLastUpdateTime();
            saveState();
            applyFiltersAndRender();
            renderFeedList();
        } else {
            throw new Error(data.message || '获取文章失败');
        }
    } catch (error) {
        console.error('Load articles error:', error);
        showToast('加载文章失败：' + error.message, 'error');

        // Try to show cached data if available
        if (cachedData) {
            state.articles = cachedData.articles;
            applyFiltersAndRender();
        }
    }

    showLoading(false);
}

async function refreshCurrentFeed() {
    if (state.currentFeedIndex < 0) return;

    const feed = state.feeds[state.currentFeedIndex];
    const cacheKey = `feed_${feed.id}`;

    // Clear cache for this feed
    delete state.cache[cacheKey];

    // Reload
    await loadArticles(feed);
    showToast('已刷新', 'success');
}

// ==================== Search ====================
function handleGlobalSearch() {
    state.searchQuery = $.globalSearch.value.trim();
    $.searchClear.style.display = state.searchQuery ? 'block' : 'none';
    state.currentPage = 1;
    applyFiltersAndRender();
}

function clearSearch() {
    $.globalSearch.value = '';
    state.searchQuery = '';
    $.searchClear.style.display = 'none';
    state.currentPage = 1;
    applyFiltersAndRender();
}

function searchInArticles(query) {
    if (!query) return state.articles;

    const lowerQuery = query.toLowerCase();
    return state.articles.filter(article =>
        (article.title && article.title.toLowerCase().includes(lowerQuery)) ||
        (article.description && article.description.toLowerCase().includes(lowerQuery)) ||
        (article.content && article.content.toLowerCase().includes(lowerQuery)) ||
        (article.author && article.author.toLowerCase().includes(lowerQuery))
    );
}

// ==================== Filtering & Sorting ====================
let currentFilter = 'all';

function handleFilterTab(filter) {
    currentFilter = filter;
    $.filterTabs.forEach(tab => {
        tab.classList.toggle('active', tab.dataset.filter === filter);
    });
    state.currentPage = 1;
    applyFiltersAndRender();
}

function handleSort() {
    state.sortBy = $.sortSelect.value;
    applyFiltersAndRender();
}

function applyFiltersAndRender() {
    // Search filter
    let filtered = state.searchQuery
        ? searchInArticles(state.searchQuery)
        : [...state.articles];

    // Status filter
    if (currentFilter === 'unread') {
        filtered = filtered.filter(a => !a.isRead);
    } else if (currentFilter === 'starred') {
        filtered = filtered.filter(a => a.isStarred);
    }

    // Sort
    filtered = sortArticles(filtered, state.sortBy);

    state.filteredArticles = filtered;
    state.totalPages = Math.ceil(filtered.length / CONFIG.ARTICLES_PER_PAGE) || 1;

    // Update count
    $.articleCount.textContent = filtered.length;

    renderArticles();
    updatePagination();
}

function sortArticles(articles, sortBy) {
    const sorted = [...articles];

    if (sortBy === 'title') {
        sorted.sort((a, b) => {
            const titleA = (a.title || '').toLowerCase();
            const titleB = (b.title || '').toLowerCase();
            return titleA.localeCompare(titleB);
        });
    } else {
        // Sort by date (newest first)
        sorted.sort((a, b) => {
            const dateA = new Date(a.pubDate || 0).getTime();
            const dateB = new Date(b.pubDate || 0).getTime();
            return dateB - dateA;
        });
    }

    return sorted;
}

// ==================== Rendering ====================
function renderArticles() {
    const start = (state.currentPage - 1) * CONFIG.ARTICLES_PER_PAGE;
    const end = start + CONFIG.ARTICLES_PER_PAGE;
    const pageArticles = state.filteredArticles.slice(start, end);

    const viewClass = state.isListView ? 'list-view' : 'grid-view';

    if (pageArticles.length === 0) {
        $.articlesGrid.innerHTML = `
            <div class="loading-state">
                <p>没有找到文章</p>
            </div>
        `;
        return;
    }

    $.articlesGrid.className = `articles-grid ${viewClass}`;
    $.articlesGrid.innerHTML = pageArticles.map((article, index) => {
        const actualIndex = state.filteredArticles.indexOf(article);
        const date = formatDate(article.pubDate);
        const description = stripHtml(article.description || '');
        const isStarred = article.isStarred;

        return `
            <article class="article-card ${article.isRead ? '' : 'unread'}"
                     data-index="${actualIndex}"
                     onclick="showArticleDetail(${actualIndex})">
                <div class="article-card-header">
                    <div class="article-card-icon">${getFavicon(article.feedTitle || '')}</div>
                    <div class="article-card-title-wrap">
                        <h3 class="article-card-title">${highlightText(article.title, state.searchQuery)}</h3>
                        <div class="article-card-meta">
                            <span>👤 ${escapeHtml(article.author || '未知')}</span>
                            <span>📅 ${date}</span>
                        </div>
                    </div>
                </div>
                <p class="article-card-description">${highlightText(truncate(description, 150), state.searchQuery)}</p>
                <div class="article-card-footer">
                    <span class="article-card-source">${escapeHtml(article.feedTitle || '')}</span>
                    <div class="article-card-actions">
                        <button class="article-action-btn ${isStarred ? 'starred' : ''}"
                                onclick="event.stopPropagation(); toggleStar(${actualIndex})"
                                title="${isStarred ? '取消收藏' : '收藏'}">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="${isStarred ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                            </svg>
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

function highlightText(text, query) {
    if (!query || !text) return escapeHtml(text || '');

    const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
    const escaped = escapeHtml(text);
    return escaped.replace(regex, '<span class="search-highlight">$1</span>');
}

function truncate(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
}

function formatDate(dateString) {
    if (!dateString) return '未知时间';

    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;

    // Less than 1 hour
    if (diff < 3600000) {
        const minutes = Math.floor(diff / 60000);
        return minutes <= 0 ? '刚刚' : `${minutes} 分钟前`;
    }

    // Less than 24 hours
    if (diff < 86400000) {
        const hours = Math.floor(diff / 3600000);
        return `${hours} 小时前`;
    }

    // Less than 7 days
    if (diff < 604800000) {
        const days = Math.floor(diff / 86400000);
        return `${days} 天前`;
    }

    // Default format
    return date.toLocaleDateString('zh-CN', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
}

// ==================== Pagination ====================
function updatePagination() {
    const total = state.totalPages;
    const current = state.currentPage;

    $.paginationInfo.textContent = `${current} / ${total}`;
    $.prevPageBtn.disabled = current <= 1;
    $.nextPageBtn.disabled = current >= total;
}

function changePage(delta) {
    const newPage = state.currentPage + delta;
    if (newPage >= 1 && newPage <= state.totalPages) {
        state.currentPage = newPage;
        renderArticles();
        updatePagination();

// Scroll to top
        $.articlesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// ==================== Article Detail Modal ====================
function showArticleDetail(index) {
    const article = state.filteredArticles[index];
    if (!article) return;

    // Mark as read
    if (!article.isRead) {
        article.isRead = true;
        state.readArticles.add(article.guid || article.link);

        const feed = state.feeds.find(f => f.id === article.feedId);
        if (feed && feed.unreadCount > 0) {
            feed.unreadCount--;
        }

        renderArticles();
        renderFeedList();
        saveState();
    }

    // Update modal content
    $.modalTitle.textContent = article.title;
    $.modalSource.textContent = article.feedTitle || '';
    $.modalDate.textContent = formatDate(article.pubDate);
    $.modalOriginalLink.href = article.link;
    $.modalBody.innerHTML = article.content || article.description || '<p>暂无内容</p>';

    // Show modal
    $.articleModal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    $.articleModal.classList.remove('show');
    document.body.style.overflow = '';
}

// ==================== Starred Articles ====================
function toggleStar(index) {
    const article = state.filteredArticles[index];
    if (!article) return;

    article.isStarred = !article.isStarred;
    const key = article.guid || article.link;

    if (article.isStarred) {
        state.starredArticles.add(key);
        showToast('已添加到收藏', 'success');
    } else {
        state.starredArticles.delete(key);
        showToast('已取消收藏', 'success');
    }

    renderArticles();
    saveState();
}

// ==================== View Mode ====================
function toggleViewMode() {
    state.isListView = !state.isListView;

    $.viewGridIcon.style.display = state.isListView ? 'none' : 'block';
    $.viewListIcon.style.display = state.isListView ? 'block' : 'none';

    renderArticles();
    saveState();
}

// ==================== Sidebar ====================
function toggleSidebar() {
    $.sidebar.classList.toggle('open');
}

// ==================== Cache Management ====================
function loadCache() {
    try {
        const cached = localStorage.getItem(CONFIG.CACHE_KEY);
        if (cached) {
            const data = JSON.parse(cached);
            state.cache = data.cache || {};
            state.starredArticles = new Set(data.starredArticles || []);
            state.readArticles = new Set(data.readArticles || []);
            state.feeds = data.feeds || [];
            state.lastUpdate = data.lastUpdate;

            if (state.lastUpdate) {
                updateLastUpdateTime();
            }

            if (state.feeds.length > 0) {
                renderFeedList();
                updateFeedCount();
            }
        }
    } catch (error) {
        console.error('Failed to load cache:', error);
    }
}

function saveState() {
    try {
        const data = {
            cache: state.cache,
            starredArticles: Array.from(state.starredArticles),
            readArticles: Array.from(state.readArticles),
            feeds: state.feeds.map(f => ({
                ...f,
                lastUpdated: null // Don't cache timestamps
            })),
            lastUpdate: state.lastUpdate,
            isListView: state.isListView
        };
        localStorage.setItem(CONFIG.CACHE_KEY, JSON.stringify(data));
    } catch (error) {
        console.error('Failed to save state:', error);
    }
}

function getCachedData(key) {
    return state.cache[key] || null;
}

function setCachedData(key, data) {
    state.cache[key] = data;
    saveState();
}

function clearCache() {
    state.cache = {};
    localStorage.removeItem(CONFIG.CACHE_KEY);
    showToast('缓存已清除', 'success');
    updateLastUpdateTime();
}

function isExpired(timestamp) {
    return Date.now() - timestamp > CONFIG.CACHE_EXPIRY;
}

function updateLastUpdateTime() {
    if (state.lastUpdate) {
        const date = new Date(state.lastUpdate);
        $.lastUpdate.textContent = `最后更新: ${date.toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit'
        })}`;
    }
}

function updateFeedCount() {
    $.feedCount.textContent = `${state.feeds.length} 个`;
}

// ==================== Auto Refresh ====================
function startAutoRefresh() {
    setInterval(() => {
        if (state.currentFeedIndex >= 0) {
            refreshCurrentFeed();
        }
    }, CONFIG.REFRESH_INTERVAL);
}

// ==================== Utilities ====================
function showLoading(show) {
    state.isLoading = show;
    $.loadingOverlay.style.display = show ? 'flex' : 'none';
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span>${message}</span>
    `;
    $.toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function stripHtml(html) {
    if (!html) return '';
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
}

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// ==================== Start App ====================
document.addEventListener('DOMContentLoaded', init);
