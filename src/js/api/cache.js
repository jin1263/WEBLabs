export class RequestCache {
    constructor({ ttl = 60_000, storage = null } = {}) {
        this.ttl = ttl;
        this.storage = storage;
        this.map = new Map();
    }

    static key(url, params = {}) {
        const search = new URLSearchParams(params).toString();
        return search ? `${url}?${search}` : url;
    }

    get(key) {
        let entry = this.map.get(key);

        if (!entry && this.storage) {
            try {
                const raw = this.storage.getItem(key);
                entry = raw ? JSON.parse(raw) : null;
            } catch {
                entry = null;
            }
        }

        if (!entry) return null;

        if (Date.now() - entry.time > this.ttl) {
            this.delete(key);
            return null;
        }

        return entry.value;
    }

    set(key, value) {
        const entry = { value, time: Date.now() };
        this.map.set(key, entry);

        if (this.storage) {
            try {
                this.storage.setItem(key, JSON.stringify(entry));
            } catch {
                // Ignore storage quota errors
            }
        }
    }

    delete(key) {
        this.map.delete(key);
        if (this.storage) {
            try {
                this.storage.removeItem(key);
            } catch {
                // Ignore storage errors
            }
        }
    }

    clear() {
        this.map.clear();
    }
}

export const requestCache = new RequestCache({ ttl: 60_000 });
