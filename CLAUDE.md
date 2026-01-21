# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A client-side RSS feed reader built with vanilla JavaScript, HTML, and CSS. No build tools or frameworks required - simply open `index.html` in a browser to run.

**Key constraint:** This is a pure static web application. All RSS fetching goes through the rss2json.com API to bypass CORS restrictions. The app uses localStorage for persistence (feeds, read/starred articles, caching).

## Architecture

### File Structure
- `index.html` - Main HTML structure with embedded layout
- `app.js` - All application logic (~800 lines)
- `styles.css` - All styles with CSS custom properties
- `opml/` - Directory for OPML subscription files
  - `BestBlogs_RSS_ALL.opml` - Default OPML file with sample feeds

### Application State (`app.js:16-31`)
All state is centralized in the `state` object:
- `feeds[]` - Array of feed objects with id, title, url, htmlUrl, unreadCount
- `articles[]` - Articles for the currently selected feed
- `filteredArticles[]` - Articles after applying search/filters
- `currentFeedIndex` - Index of selected feed in feeds array
- `starredArticles` / `readArticles` - Sets of article identifiers (guid or link)
- `cache` - LocalStorage cache for fetched articles (30 min expiry)

### Key Data Flows

**OPML Import** (`app.js:128-206`)
1. Parse XML to extract `<outline>` elements with `xmlUrl` attributes
2. Create feed objects, append to `state.feeds`
3. Auto-select first feed if no feed currently selected

**Article Loading** (`app.js:292-359`)
1. Check localStorage cache for `feed_{id}` key
2. If expired or missing, fetch via `rss2json.com` API
3. Transform response items into article objects (add isRead, isStarred flags)
4. Update feed's unreadCount and cache result

**Filter Chain** (`app.js:420-444`)
Articles flow through: search query → filter tab (all/unread/starred) → sort → pagination

## Development

### Running the Application
This is a static site. Options:
1. Open `index.html` directly in a browser (may have some CORS issues with OPML loading)
2. Use a local server: `python -m http.server 8000` or `npx serve`
3. Use VS Code Live Server extension

### Configuration (`app.js:6-13`)
Key constants in `CONFIG`:
- `CACHE_EXPIRY` - Cache TTL in milliseconds (default: 30 min)
- `REFRESH_INTERVAL` - Auto-refresh interval (default: 5 min)
- `ARTICLES_PER_PAGE` - Pagination size (default: 20)
- `RSS2JSON_API` - API endpoint for converting RSS to JSON
- `OPML_FILE` - Default OPML file to load (path: `opml/BestBlogs_RSS_ALL.opml`)

### Adding Features

**New filter tabs:** Add button in HTML with `data-filter="yourFilter"`, then handle in `applyFiltersAndRender()`.

**New sort options:** Add `<option>` to sort select, implement in `sortArticles()`.

**Additional localStorage persistence:** Add fields to `state` object, include in `saveState()` and `loadCache()`.

### CSS Architecture

Uses CSS custom properties (`:root`) for theming:
- Colors: `--color-primary`, `--color-bg`, `--color-text`, etc.
- Spacing: `--spacing-xs` through `--spacing-xl`
- Layout: `--header-height`, `--sidebar-width`

Responsive breakpoints at 1024px and 768px (mobile sidebar toggle).

### DOM Element References

All DOM elements are cached in the `$` object (`app.js:34-72`) for performance. Add new element references here when creating new interactive elements.

### Known Limitations

1. **CORS dependency:** Relies on rss2json.com API. Direct RSS fetching blocked by browser CORS.
2. **LocalStorage capacity:** Limited to ~5MB. Large article collections may hit quota.
3. **No backend:** All data stored locally in browser. No sync across devices.
