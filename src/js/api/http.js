import axios from 'axios';
import seedDb from '../../../api/db.json';

const STORAGE_KEY = 'cookly:pages-db:v1';

function loadFallbackDb() {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
    } catch {
        // Ignore storage access errors
    }
    return structuredClone(seedDb);
}

function saveFallbackDb(db) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
        // Ignore storage quota errors
    }
}

function matchesDeep(value, query) {
    if (Array.isArray(value)) return value.some((item) => matchesDeep(item, query));
    if (value && typeof value === 'object') {
        return Object.values(value).some((val) => matchesDeep(val, query));
    }
    return String(value ?? '').toLowerCase().includes(query);
}

function createStaticAdapter() {
    return async (config) => {
        const method = (config.method || 'get').toLowerCase();
        const parsedUrl = new URL(config.url || '/', 'http://127.0.0.1');
        const params = config.params instanceof URLSearchParams
            ? config.params
            : new URLSearchParams(config.params || parsedUrl.search);

        const segments = parsedUrl.pathname.replace(/^\/+|\/+$/g, '').split('/');
        const resource = segments[0];
        const idParam = segments[1];
        const db = loadFallbackDb();

        if (!resource || !Array.isArray(db[resource])) {
            return {
                data: { message: 'Not Found' },
                status: 404,
                statusText: 'Not Found',
                headers: {},
                config,
            };
        }

        if (method === 'get' && idParam) {
            const item = db[resource].find((entry) => String(entry.id) === String(idParam));
            if (!item) {
                return {
                    data: { message: 'Not Found' },
                    status: 404,
                    statusText: 'Not Found',
                    headers: {},
                    config,
                };
            }
            return { data: item, status: 200, statusText: 'OK', headers: {}, config };
        }

        if (method === 'get') {
            let items = [...db[resource]];

            const savedParam = params.get('saved');
            if (savedParam !== null) {
                items = items.filter((item) => String(Boolean(item.saved)) === savedParam);
            }

            const recipeIdParam = params.get('recipeId');
            if (recipeIdParam !== null) {
                items = items.filter((item) => String(item.recipeId) === String(recipeIdParam));
            }

            const tagsLike = params.getAll('tags_like');
            if (tagsLike.length > 0) {
                items = items.filter((item) =>
                    Array.isArray(item.tags) && tagsLike.every((tag) => item.tags.includes(tag)),
                );
            }

            const q = (params.get('q') || '').trim().toLowerCase();
            if (q) {
                items = items.filter((item) => matchesDeep(item, q));
            }

            const sort = params.get('_sort');
            const order = params.get('_order') === 'asc' ? 1 : -1;
            if (sort) {
                items.sort((a, b) => {
                    const av = a[sort];
                    const bv = b[sort];
                    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * order;
                    return String(av ?? '').localeCompare(String(bv ?? '')) * order;
                });
            }

            const total = items.length;
            const page = Number(params.get('_page'));
            const limit = Number(params.get('_limit'));
            if (page > 0 && limit > 0) {
                const start = (page - 1) * limit;
                items = items.slice(start, start + limit);
            }

            return {
                data: items,
                status: 200,
                statusText: 'OK',
                headers: { 'x-total-count': String(total) },
                config,
            };
        }

        if (method === 'post') {
            const body = typeof config.data === 'string' ? JSON.parse(config.data) : (config.data || {});
            const nextId = db[resource].reduce((max, entry) => Math.max(max, Number(entry.id) || 0), 0) + 1;
            const created = { id: nextId, ...body };
            db[resource].push(created);
            saveFallbackDb(db);
            return { data: created, status: 201, statusText: 'Created', headers: {}, config };
        }

        if (method === 'patch' && idParam) {
            const idx = db[resource].findIndex((entry) => String(entry.id) === String(idParam));
            if (idx === -1) {
                return {
                    data: { message: 'Not Found' },
                    status: 404,
                    statusText: 'Not Found',
                    headers: {},
                    config,
                };
            }
            const patch = typeof config.data === 'string' ? JSON.parse(config.data) : (config.data || {});
            db[resource][idx] = { ...db[resource][idx], ...patch };
            saveFallbackDb(db);
            return { data: db[resource][idx], status: 200, statusText: 'OK', headers: {}, config };
        }

        return { data: {}, status: 405, statusText: 'Method Not Allowed', headers: {}, config };
    };
}

export class HttpClient {
    constructor(baseURL, { timeout = 8000, useStaticFallback = false } = {}) {
        this.instance = axios.create({
            baseURL,
            timeout,
            ...(useStaticFallback ? { adapter: createStaticAdapter() } : {}),
        });
        this.instance.interceptors.response.use(
            (response) => response,
            (error) => Promise.reject(HttpClient.normalize(error)),
        );
    }

    static normalize(error) {
        if (error.response) {
            return new Error(`Request failed with status ${error.response.status}`);
        }
        if (error.code === 'ECONNABORTED') {
            return new Error('Request timed out');
        }
        return new Error('Network error. Is the API running?');
    }

    get(url, config) {
        return this.instance.get(url, config);
    }

    post(url, data, config) {
        return this.instance.post(url, data, config);
    }

    patch(url, data, config) {
        return this.instance.patch(url, data, config);
    }
}

export const http = new HttpClient('http://127.0.0.1:5174', {
    useStaticFallback: import.meta.env.PROD,
});
