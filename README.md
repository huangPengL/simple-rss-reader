# RSS Reader

一个简洁现代的 RSS 阅读器，使用纯前端技术构建，无需后端服务器。

## 功能特点

- 📰 **订阅管理** - 支持 OPML 文件导入，管理多个 RSS 订阅源
- 🔍 **全文搜索** - 搜索文章标题和内容
- ⭐ **收藏功能** - 收藏喜欢的文章
- 📑 **阅读状态** - 自动标记已读/未读
- 🎨 **两种视图** - 网格视图和列表视图切换
- 💾 **本地缓存** - 文章缓存，减少网络请求
- 📱 **响应式设计** - 支持桌面和移动设备
- 🌙 **自动刷新** - 每 5 分钟自动更新文章

## 快速开始

### 方法一：使用 Python（推荐）

```bash
# Python 3
python -m http.server 8000

# Python 2
python -m SimpleHTTPServer 8000
```

然后在浏览器中打开：http://localhost:8000

### 方法二：使用 Node.js

```bash
# 安装 serve
npm install -g serve

# 启动服务
serve .
```

### 方法三：使用 VS Code

安装 [Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.liveserver) 扩展，右键 `index.html` 选择 "Open with Live Server"。

## 使用说明

### 导入订阅源

1. 点击右上角 **"导入 OPML"** 按钮
2. 选择你的 OPML 文件（.opml 或 .xml）
3. 系统会自动解析并添加订阅源

> 项目自带了一个示例 OPML 文件 `BestBlogs_RSS_ALL.opml`，首次加载会自动导入。

### 筛选文章

侧边栏提供三种筛选模式：
- **全部** - 显示所有文章
- **未读** - 仅显示未读文章
- **收藏** - 仅显示已收藏的文章

### 搜索功能

顶部搜索框支持搜索：
- 文章标题
- 文章内容
- 作者名称

### 排序方式

支持两种排序：
- 按时间排序（默认）
- 按标题排序

## 项目结构

```
rss-reader/
├── index.html              # 主页面
├── app.js                  # 应用逻辑
├── styles.css              # 样式文件
├── opml/                   # OPML 订阅源目录
│   └── BestBlogs_RSS_ALL.opml  # 示例订阅源
├── README.md               # 项目说明
└── CLAUDE.md               # 开发指南
```

## 技术栈

- 纯 HTML5 / CSS3 / JavaScript (ES6+)
- 无任何框架依赖
- 使用 [rss2json.com](https://rss2json.com) API 解决 CORS 问题
- LocalStorage 本地存储

## 配置说明

在 `app.js` 的 `CONFIG` 对象中可以修改：

```javascript
const CONFIG = {
    CACHE_EXPIRY: 30 * 60 * 1000,  // 缓存过期时间（毫秒）
    REFRESH_INTERVAL: 5 * 60 * 1000, // 自动刷新间隔（毫秒）
    ARTICLES_PER_PAGE: 20,           // 每页显示文章数
    RSS2JSON_API: 'https://api.rss2json.com/v1/api.json'
};
```

## 浏览器兼容性

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

## 开发

本项目是纯静态应用，无需构建工具。修改 `app.js` 或 `styles.css` 后刷新浏览器即可看到效果。

## 已知限制

1. 依赖 rss2json.com API 转换 RSS，该服务有免费请求限制
2. 使用 LocalStorage 存储数据，容量限制约 5MB
3. 所有数据存储在本地浏览器中，不支持跨设备同步

## 许可证

MIT
