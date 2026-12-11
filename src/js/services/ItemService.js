import { http } from '../api/http.js';
import { endpoints } from '../api/endpoints.js';
import { requestCache, RequestCache } from '../api/cache.js';

const SEARCHABLE_FIELDS = [
    'title',
    'category',
    'description',
    'tags',
    'ingredients',
    'steps',
    'tips',
];

function fieldMatches(value, query) {
    if (Array.isArray(value)) {
        return value.some((entry) => fieldMatches(entry, query));
    }
    if (typeof value === 'string') {
        return value.toLowerCase().includes(query);
    }
    return false;
}

function matchesRecipeWithoutGallery(recipe, query) {
    return SEARCHABLE_FIELDS.some((field) => fieldMatches(recipe[field], query));
}

export class ItemService {
    constructor(client = http, resource = endpoints.recipes, cache = requestCache) {
        this.client = client;
        this.resource = resource;
        this.cache = cache;
    }

    async getList({
        q = '',
        tags = [],
        saved = null,
        sort = 'publishedAt',
        order = 'desc',
        page = 1,
        limit = 8,
    } = {}) {
        const normalizedQuery = q.trim().toLowerCase();
        const cacheParams = new URLSearchParams();
        cacheParams.set('_page', String(page));
        cacheParams.set('_limit', String(limit));
        cacheParams.set('_sort', sort);
        cacheParams.set('_order', order);

        if (normalizedQuery) cacheParams.set('q', normalizedQuery);
        if (saved !== null) cacheParams.set('saved', String(saved));
        tags.forEach((tag) => {
            if (tag) cacheParams.append('tags_like', tag);
        });

        const cacheKey = `${this.resource}?${cacheParams.toString()}`;
        const cached = this.cache?.get(cacheKey);
        if (cached) return cached;

        const requestParams = new URLSearchParams();
        requestParams.set('_sort', sort);
        requestParams.set('_order', order);
        if (saved !== null) requestParams.set('saved', String(saved));
        tags.forEach((tag) => {
            if (tag) requestParams.append('tags_like', tag);
        });

        if (!normalizedQuery) {
            requestParams.set('_page', String(page));
            requestParams.set('_limit', String(limit));

            const response = await this.client.get(this.resource, { params: requestParams });
            const total = Number(response.headers['x-total-count'] ?? 0);
            const result = {
                items: response.data,
                total,
                page,
                limit,
            };

            this.cache?.set(cacheKey, result);
            return result;
        }

        requestParams.set('q', normalizedQuery);
        const response = await this.client.get(this.resource, { params: requestParams });

        const filtered = (response.data ?? []).filter((recipe) =>
            matchesRecipeWithoutGallery(recipe, normalizedQuery),
        );

        const titleMatches = [];
        const secondaryMatches = [];
        filtered.forEach((recipe) => {
            if (fieldMatches(recipe.title, normalizedQuery)) {
                titleMatches.push(recipe);
            } else {
                secondaryMatches.push(recipe);
            }
        });

        const ranked = [...titleMatches, ...secondaryMatches];
        const start = (page - 1) * limit;
        const result = {
            items: ranked.slice(start, start + limit),
            total: ranked.length,
            page,
            limit,
        };

        this.cache?.set(cacheKey, result);
        return result;
    }

    async getById(id) {
        const url = `${this.resource}/${id}`;
        const cacheKey = RequestCache.key(`${url}:full`);
        const cached = this.cache?.get(cacheKey);
        if (cached) return cached;

        const [recipeRes, reviewsRes, tagsRes] = await Promise.all([
            this.client.get(url),
            this.client.get(endpoints.reviews, { params: { recipeId: id } }).catch(() => ({ data: [] })),
            this.client.get(endpoints.tags).catch(() => ({ data: [] })),
        ]);

        const tagMap = Object.fromEntries(
            (tagsRes.data ?? []).map((item) =>
                typeof item === 'string' ? [item, item] : [item.id ?? item.slug ?? item.key, item.label ?? item.name],
            ),
        );

        const fullRecipe = {
            ...recipeRes.data,
            reviews: reviewsRes.data ?? [],
            tagMap,
        };

        this.cache?.set(cacheKey, fullRecipe);
        return fullRecipe;
    }

    async create(payload, targetResource = endpoints.submissions) {
        const { data } = await this.client.post(targetResource, payload);
        this.cache?.clear();
        return data;
    }

    async toggleSaved(id, { saved, likes }) {
        const { data } = await this.client.patch(`${this.resource}/${id}`, {
            saved,
            likes,
        });
        this.cache?.clear();
        return data;
    }
}

export const itemService = new ItemService();
