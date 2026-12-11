export const DEFAULT_STATE = {
    q: '',
    tags: [],
    sort: 'publishedAt',
    order: 'desc',
    page: 1,
    limit: 8,
};

export function readState() {
    const params = new URLSearchParams(window.location.search);

    return {
        q: params.get('q') ?? DEFAULT_STATE.q,
        tags: params.getAll('tags'),
        sort: params.get('sort') ?? DEFAULT_STATE.sort,
        order: params.get('order') ?? DEFAULT_STATE.order,
        page: Math.max(1, Number(params.get('page')) || DEFAULT_STATE.page),
        limit: Math.max(1, Number(params.get('limit')) || DEFAULT_STATE.limit),
    };
}

export function writeState(state, { replace = false } = {}) {
    const params = new URLSearchParams();

    Object.entries(state).forEach(([key, value]) => {
        if (Array.isArray(value)) {
            value.forEach((item) => {
                if (item !== '' && item !== null && item !== undefined) {
                    params.append(key, String(item));
                }
            });
            return;
        }

        if (value !== '' && value !== null && value !== undefined && value !== DEFAULT_STATE[key]) {
            params.set(key, String(value));
        }
    });

    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;

    if (replace) {
        window.history.replaceState(state, '', nextUrl);
    } else {
        window.history.pushState(state, '', nextUrl);
    }
}
