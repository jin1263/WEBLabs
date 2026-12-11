import { http } from '../api/http.js';
import { endpoints } from '../api/endpoints.js';

export class ItemService {
    constructor(client = http, resource = endpoints.recipes) {
        this.client = client;
        this.resource = resource;
        this.cache = new Map();
    }

    static applyReviewRatings(recipes, reviews) {
        const grouped = new Map();
        for (const rev of reviews) {
            const key = String(rev.recipeId);
            const list = grouped.get(key) ?? [];
            list.push(Number(rev.rating) || 0);
            grouped.set(key, list);
        }

        return recipes.map((recipe) => {
            const ratings = grouped.get(String(recipe.id));
            if (!ratings || ratings.length === 0) {
                return { ...recipe, rating: 0, reviewsCount: 0 };
            }
            const avg = ratings.reduce((sum, val) => sum + val, 0) / ratings.length;
            return {
                ...recipe,
                rating: Number(avg.toFixed(1)),
                reviewsCount: ratings.length,
            };
        });
    }

    async getList({ q = '', tags = [], sort = 'publishedAt', order = 'desc', page = 1, limit = 6, saved } = {}) {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        tags.forEach((tag) => params.append('tags_like', tag));
        if (saved !== undefined) params.set('saved', String(Boolean(saved)));
        if (sort) {
            params.set('_sort', sort);
            params.set('_order', order);
        }
        params.set('_page', String(page));
        params.set('_limit', String(limit));

        const cacheKey = `${this.resource}?${params.toString()}`;
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const [{ data, headers }, { data: allReviews }] = await Promise.all([
            this.client.get(this.resource, { params }),
            this.client.get(endpoints.reviews),
        ]);

        const items = ItemService.applyReviewRatings(
            Array.isArray(data) ? data : [],
            Array.isArray(allReviews) ? allReviews : [],
        );

        const totalHeader = headers?.['x-total-count'];
        const total = totalHeader !== undefined ? Number(totalHeader) : items.length;
        const result = { items, total, page, limit };

        this.cache.set(cacheKey, result);
        return result;
    }

    async getById(id) {
        const cacheKey = `${this.resource}/${id}`;
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const [{ data: recipe }, { data: reviews }] = await Promise.all([
            this.client.get(`${this.resource}/${id}`),
            this.client.get(endpoints.reviews, { params: { recipeId: id } }),
        ]);

        const normalizedReviews = Array.isArray(reviews) ? reviews : [];
        const [enrichedRecipe] = ItemService.applyReviewRatings([recipe], normalizedReviews);
        const fullRecipe = { ...enrichedRecipe, reviews: normalizedReviews };

        this.cache.set(cacheKey, fullRecipe);
        return fullRecipe;
    }

    async create(payload) {
        const now = new Date().toISOString().slice(0, 10);
        const body = {
            ...payload,
            likes: 0,
            saved: false,
            publishedAt: now,
        };
        const { data } = await this.client.post(endpoints.submissions, body);
        this.cache.clear();
        return data;
    }

    async toggleSaved(id, { saved, likes }) {
        const { data } = await this.client.patch(`${this.resource}/${id}`, { saved, likes });
        this.cache.clear();
        return data;
    }
}

export const itemService = new ItemService();
