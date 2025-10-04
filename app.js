const API_BASE = 'https://api.github.com';
const CACHE_KEY = 'github-insights-cache';
const CACHE_DURATION = 3600000; // 1 hour

let charts = {};

// DOM Elements
const elements = {
    username: document.getElementById('username'),
    searchBtn: document.getElementById('search-btn'),
    loading: document.getElementById('loading'),
    error: document.getElementById('error-message'),
    dashboard: document.getElementById('dashboard')
};

// Event Listeners
elements.searchBtn.addEventListener('click', handleSearch);
elements.username.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch();
});

// Load cached data on page load
window.addEventListener('load', loadFromCache);

async function handleSearch() {
    const username = elements.username.value.trim();

    if (!username) {
        showError('Please enter a GitHub username');
        return;
    }

    hideError();
    showLoading();

    try {
        const userData = await fetchUserData(username);
        const reposData = await fetchUserRepos(username);

        cacheData(username, { userData, reposData });
        displayDashboard(userData, reposData);
        hideLoading();
    } catch (error) {
        hideLoading();
        showError(error.message || 'Failed to fetch GitHub data. Please check the username and try again.');
    }
}

async function fetchUserData(username) {
    const response = await fetch(`${API_BASE}/users/${username}`);

    if (!response.ok) {
        if (response.status === 404) {
            throw new Error('User not found');
        }
        throw new Error('Failed to fetch user data');
    }

    return await response.json();
}

async function fetchUserRepos(username) {
    const repos = [];
    let page = 1;

    while (true) {
        const response = await fetch(`${API_BASE}/users/${username}/repos?per_page=100&page=${page}`);

        if (!response.ok) {
            throw new Error('Failed to fetch repositories');
        }

        const pageRepos = await response.json();

        if (pageRepos.length === 0) break;

        repos.push(...pageRepos);
        page++;

        if (pageRepos.length < 100) break;
    }

    return repos;
}

function displayDashboard(user, repos) {
    displayUserInfo(user);
    displayStats(user, repos);
    displayCharts(repos);
    displayTopRepos(repos);

    elements.dashboard.classList.remove('hidden');
    document.getElementById('last-updated').textContent = new Date().toLocaleString();
}

function displayUserInfo(user) {
    document.getElementById('user-avatar').src = user.avatar_url;
    document.getElementById('user-name').textContent = user.name || user.login;
    document.getElementById('user-bio').textContent = user.bio || 'No bio available';
    document.getElementById('followers').textContent = formatNumber(user.followers);
    document.getElementById('following').textContent = formatNumber(user.following);
    document.getElementById('public-repos').textContent = formatNumber(user.public_repos);
}

function displayStats(user, repos) {
    const totalStars = repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
    const totalForks = repos.reduce((sum, repo) => sum + repo.forks_count, 0);
    const totalSize = repos.reduce((sum, repo) => sum + repo.size, 0);
    const accountAge = Math.floor((Date.now() - new Date(user.created_at)) / (1000 * 60 * 60 * 24));

    document.getElementById('total-stars').textContent = formatNumber(totalStars);
    document.getElementById('total-forks').textContent = formatNumber(totalForks);
    document.getElementById('total-size').textContent = formatSize(totalSize);
    document.getElementById('account-age').textContent = formatNumber(accountAge) + ' days';
}

function displayCharts(repos) {
    destroyCharts();

    displayLanguagesChart(repos);
    displayStarsChart(repos);
    displaySizesChart(repos);
    displayTimelineChart(repos);
}

function displayLanguagesChart(repos) {
    const languages = {};

    repos.forEach(repo => {
        if (repo.language) {
            languages[repo.language] = (languages[repo.language] || 0) + 1;
        }
    });

    const sortedLanguages = Object.entries(languages)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);

    const ctx = document.getElementById('languages-chart');
    charts.languages = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: sortedLanguages.map(([lang]) => lang),
            datasets: [{
                data: sortedLanguages.map(([, count]) => count),
                backgroundColor: generateColors(sortedLanguages.length)
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#f1f5f9' }
                }
            }
        }
    });
}

function displayStarsChart(repos) {
    const topStarred = repos
        .filter(repo => repo.stargazers_count > 0)
        .sort((a, b) => b.stargazers_count - a.stargazers_count)
        .slice(0, 10);

    const ctx = document.getElementById('stars-chart');
    charts.stars = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: topStarred.map(repo => repo.name.length > 15 ? repo.name.substring(0, 15) + '...' : repo.name),
            datasets: [{
                label: 'Stars',
                data: topStarred.map(repo => repo.stargazers_count),
                backgroundColor: '#6366f1'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                },
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                }
            },
            plugins: {
                legend: {
                    labels: { color: '#f1f5f9' }
                }
            }
        }
    });
}

function displaySizesChart(repos) {
    const topSized = repos
        .sort((a, b) => b.size - a.size)
        .slice(0, 10);

    const ctx = document.getElementById('sizes-chart');
    charts.sizes = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: topSized.map(repo => repo.name.length > 15 ? repo.name.substring(0, 15) + '...' : repo.name),
            datasets: [{
                label: 'Size (KB)',
                data: topSized.map(repo => repo.size),
                backgroundColor: '#8b5cf6'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                },
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                }
            },
            plugins: {
                legend: {
                    labels: { color: '#f1f5f9' }
                }
            }
        }
    });
}

function displayTimelineChart(repos) {
    const reposByYear = {};

    repos.forEach(repo => {
        const year = new Date(repo.created_at).getFullYear();
        reposByYear[year] = (reposByYear[year] || 0) + 1;
    });

    const sortedYears = Object.entries(reposByYear).sort((a, b) => a[0] - b[0]);

    const ctx = document.getElementById('timeline-chart');
    charts.timeline = new Chart(ctx, {
        type: 'line',
        data: {
            labels: sortedYears.map(([year]) => year),
            datasets: [{
                label: 'Repositories Created',
                data: sortedYears.map(([, count]) => count),
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                },
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                }
            },
            plugins: {
                legend: {
                    labels: { color: '#f1f5f9' }
                }
            }
        }
    });
}

function displayTopRepos(repos) {
    const topRepos = repos
        .sort((a, b) => b.stargazers_count - a.stargazers_count)
        .slice(0, 5);

    const container = document.getElementById('top-repos');
    container.innerHTML = '';

    topRepos.forEach(repo => {
        const repoElement = document.createElement('div');
        repoElement.className = 'repo-item';
        repoElement.innerHTML = `
            <div class="repo-info">
                <h4>${repo.name}</h4>
                <p>${repo.description || 'No description'}</p>
            </div>
            <div class="repo-stats">
                <span class="repo-stat">⭐ ${repo.stargazers_count}</span>
                <span class="repo-stat">🍴 ${repo.forks_count}</span>
                ${repo.language ? `<span class="repo-stat">💻 ${repo.language}</span>` : ''}
            </div>
        `;
        container.appendChild(repoElement);
    });
}

function cacheData(username, data) {
    const cacheEntry = {
        username,
        data,
        timestamp: Date.now()
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(cacheEntry));
}

function loadFromCache() {
    const cached = localStorage.getItem(CACHE_KEY);

    if (!cached) return;

    try {
        const { username, data, timestamp } = JSON.parse(cached);

        if (Date.now() - timestamp > CACHE_DURATION) {
            localStorage.removeItem(CACHE_KEY);
            return;
        }

        elements.username.value = username;
        displayDashboard(data.userData, data.reposData);
    } catch (error) {
        localStorage.removeItem(CACHE_KEY);
    }
}

function destroyCharts() {
    Object.values(charts).forEach(chart => {
        if (chart) chart.destroy();
    });
    charts = {};
}

function showLoading() {
    elements.loading.classList.remove('hidden');
    elements.dashboard.classList.add('hidden');
}

function hideLoading() {
    elements.loading.classList.add('hidden');
}

function showError(message) {
    elements.error.textContent = message;
    elements.error.classList.remove('hidden');
}

function hideError() {
    elements.error.classList.add('hidden');
}

function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

function formatSize(kb) {
    if (kb >= 1024 * 1024) {
        return (kb / (1024 * 1024)).toFixed(1) + ' GB';
    }
    if (kb >= 1024) {
        return (kb / 1024).toFixed(1) + ' MB';
    }
    return kb.toFixed(0) + ' KB';
}

function generateColors(count) {
    const colors = [
        '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e',
        '#f59e0b', '#10b981', '#06b6d4', '#3b82f6'
    ];
    return colors.slice(0, count);
}
