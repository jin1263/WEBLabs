import { itemService } from './services/ItemService.js';
import { ListView } from './views/ListView.js';
import { DetailsView } from './views/DetailsView.js';
import { FormView } from './views/FormView.js';
import { Paginator } from './components/Paginator.js';
import { HashRouter } from './router/HashRouter.js';
import { readState, writeState } from './utils/queryState.js';

const RECENTLY_VIEWED_KEY = 'cookly:recently-viewed:v1';
const MAX_RECENT_ITEMS = 4;

function readRecentlyViewedIds() {
    try {
        const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function recordRecentlyViewed(id) {
    const normalizedId = Number(id);
    const entryId = Number.isNaN(normalizedId) ? String(id) : normalizedId;

    try {
        const current = readRecentlyViewedIds().filter(
            (itemId) => String(itemId) !== String(entryId),
        );
        const next = [entryId, ...current].slice(0, MAX_RECENT_ITEMS);
        window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
    } catch {
        // Ignore storage errors
    }
}

async function loadRecentlyViewedRecipes(limit = MAX_RECENT_ITEMS) {
    const ids = readRecentlyViewedIds().slice(0, limit);
    if (ids.length === 0) {
        const { items } = await itemService.getList({
            sort: 'publishedAt',
            order: 'desc',
            page: 1,
            limit,
        });
        return items;
    }

    const results = await Promise.all(
        ids.map((id) => itemService.getById(id).catch(() => null)),
    );
    return results.filter(Boolean);
}

function showToast(message) {
    const toast = document.querySelector('[data-toast-status]');
    if (toast) {
        toast.textContent = message;
    }
}

function syncFilterCheckboxes(form, selectedTags) {
    if (!form) return;
    const checkboxes = form.querySelectorAll('.ck-filters__checkbox');
    checkboxes.forEach((cb) => {
        cb.checked = selectedTags.includes(cb.value);
    });

    if (selectedTags.length > 0) {
        const toggle = form.closest('.ck-filter-panel')?.querySelector('.ck-filter-panel__toggle');
        if (toggle) toggle.checked = true;
    }
}

function bindFilterForm(form, { onApply, onReset }) {
    if (!form) return;

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const tags = [...form.querySelectorAll('.ck-filters__checkbox:checked')].map((cb) => cb.value);
        onApply(tags);
    });

    form.addEventListener('reset', () => {
        window.setTimeout(() => {
            onReset();
        }, 0);
    });
}

function attachOptimisticBookmark(container, { onSuccess } = {}) {
    if (!container) return;

    container.addEventListener('change', async (event) => {
        const checkbox = event.target.closest('input[data-action="bookmark"]');
        if (!checkbox) return;

        const card = checkbox.closest('[data-id]');
        const label = checkbox.closest('.ck-save');
        const labelText = label?.querySelector('.ck-save__label');
        if (!card) return;

        const id = Number(card.dataset.id);
        const title = card.querySelector('.ck-card__title, .ck-recipe__title')?.textContent ?? 'recipe';
        const nextSaved = checkbox.checked;
        const previousSaved = !nextSaved;
        const previousLikes = Number(card.dataset.likes ?? 0);
        const nextLikes = nextSaved ? previousLikes + 1 : Math.max(0, previousLikes - 1);

        const applyVisualState = (savedFlag, likesCount) => {
            checkbox.checked = savedFlag;
            card.dataset.likes = String(likesCount);
            const text = savedFlag ? 'Saved' : 'Save recipe';
            const ariaText = savedFlag ? `Remove ${title} from saved` : `Save ${title}`;
            if (labelText) labelText.textContent = text;
            if (label) label.title = ariaText;
            checkbox.setAttribute('aria-label', ariaText);
        };

        checkbox.disabled = true;
        applyVisualState(nextSaved, nextLikes);

        try {
            const updated = await itemService.toggleSaved(id, {
                saved: nextSaved,
                likes: nextLikes,
            });
            applyVisualState(Boolean(updated.saved), Number(updated.likes ?? nextLikes));
            showToast(nextSaved ? `Saved "${title}" to bookmarks.` : `Removed "${title}" from bookmarks.`);
            onSuccess?.();
        } catch {
            applyVisualState(previousSaved, previousLikes);
            showToast('Could not update bookmark. Changes were reverted.');
        } finally {
            checkbox.disabled = false;
        }
    });
}

function createDetailsController({ listSection, detailsSection, backHref = '#/list', backLabel } = {}) {
    let currentRecipeId = null;

    const detailsView = new DetailsView(detailsSection, {
        backHref,
        backLabel,
        onRetry: () => {
            if (currentRecipeId !== null) loadDetails(currentRecipeId);
        },
    });

    async function loadDetails(id) {
        currentRecipeId = id;
        detailsView.renderLoading();
        try {
            const recipe = await itemService.getById(id);
            recordRecentlyViewed(recipe.id ?? id);
            detailsView.render(recipe);
        } catch (error) {
            if (error.message.includes('404')) {
                detailsView.renderNotFound();
            } else {
                detailsView.renderError(error.message);
            }
        }
    }

    attachOptimisticBookmark(detailsSection);

    const mountRouter = (onList) => {
        new HashRouter(
            [
                {
                    path: '/list',
                    handler: () => {
                        detailsSection.hidden = true;
                        listSection.hidden = false;
                        onList();
                    },
                },
                {
                    path: '/item/:id',
                    handler: (id) => {
                        listSection.hidden = true;
                        detailsSection.hidden = false;
                        window.scrollTo({ top: 0, behavior: 'auto' });
                        loadDetails(id);
                    },
                },
            ],
            {
                notFound: () => {
                    listSection.hidden = true;
                    detailsSection.hidden = false;
                    detailsView.renderNotFound();
                },
            },
        );
    };

    return { mountRouter };
}

function initCookbookPage() {
    const listContainer = document.getElementById('finds-list');
    const paginatorRoot = document.querySelector('[data-paginator]');
    const listSection = document.querySelector('[data-list-view]');
    const detailsSection = document.querySelector('[data-details-view]');
    const searchInput = document.getElementById('cookbook-search');
    const searchForm = searchInput?.closest('form');
    const filterForm = document.querySelector('.ck-filters');
    const sortSelect = document.querySelector('[data-filter-sort]');

    if (!listContainer || !paginatorRoot || !listSection || !detailsSection) return;

    let state = readState();

    const syncControls = (currentState) => {
        if (searchInput) searchInput.value = currentState.q;
        syncFilterCheckboxes(filterForm, currentState.tags);
        if (sortSelect) {
            const combined = `${currentState.sort}:${currentState.order}`;
            const hasOption = [...sortSelect.options].some((opt) => opt.value === combined);
            sortSelect.value = hasOption ? combined : 'publishedAt:desc';
        }
    };

    const listView = new ListView(listContainer, {
        onRetry: () => loadList(),
    });

    const paginator = new Paginator(paginatorRoot, {
        onChange: (nextPage) => {
            state = { ...state, page: nextPage };
            writeState(state);
            loadList();
        },
    });

    async function loadList() {
        listView.renderLoading(state.limit);
        try {
            const { items, total, page, limit } = await itemService.getList(state);
            listView.render(items);
            paginator.render({ page, total, limit });
        } catch (error) {
            paginatorRoot.replaceChildren();
            listView.renderError(error.message);
        }
    }

    let debounceTimer = null;
    searchForm?.addEventListener('submit', (event) => {
        event.preventDefault();
        window.clearTimeout(debounceTimer);
        state = { ...state, q: (searchInput?.value ?? '').trim(), page: 1 };
        writeState(state);
        loadList();
    });

    searchInput?.addEventListener('input', (event) => {
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => {
            state = { ...state, q: event.target.value.trim(), page: 1 };
            writeState(state);
            loadList();
        }, 300);
    });

    bindFilterForm(filterForm, {
        onApply: (tags) => {
            state = { ...state, tags, page: 1 };
            writeState(state);
            loadList();
        },
        onReset: () => {
            state = { ...state, tags: [], page: 1 };
            writeState(state);
            loadList();
        },
    });

    sortSelect?.addEventListener('change', (event) => {
        const [sort = 'publishedAt', order = 'desc'] = event.target.value.split(':');
        state = { ...state, sort, order, page: 1 };
        writeState(state);
        loadList();
    });

    window.addEventListener('popstate', () => {
        state = readState();
        syncControls(state);
        loadList();
    });

    attachOptimisticBookmark(listContainer);

    const { mountRouter } = createDetailsController({ listSection, detailsSection });
    mountRouter(() => {
        state = readState();
        syncControls(state);
        loadList();
    });
}

function initHomePage() {
    const popularRoot = document.getElementById('popular-list');
    const recentRoot = document.getElementById('recent-list');
    const listSection = document.querySelector('[data-list-view]');
    const detailsSection = document.querySelector('[data-details-view]');
    if (!popularRoot || !recentRoot || !listSection || !detailsSection) return;

    const popularView = new ListView(popularRoot, { onRetry: () => loadHome() });
    const recentView = new ListView(recentRoot, { onRetry: () => loadHome() });

    attachOptimisticBookmark(popularRoot);
    attachOptimisticBookmark(recentRoot);

    async function loadHome() {
        popularView.renderLoading(4);
        recentView.renderLoading(4);

        try {
            const [popularRes, recentItems] = await Promise.all([
                itemService.getList({ sort: 'likes', order: 'desc', page: 1, limit: 4 }),
                loadRecentlyViewedRecipes(4),
            ]);
            popularView.render(popularRes.items);
            recentView.render(recentItems);
        } catch (error) {
            popularView.renderError(error.message);
            recentView.renderError(error.message);
        }
    }

    const { mountRouter } = createDetailsController({
        listSection,
        detailsSection,
        backLabel: 'Back to Home',
    });
    mountRouter(() => loadHome());
}

function initSavedPage() {
    const savedRoot = document.getElementById('saved-list');
    const listSection = document.querySelector('[data-list-view]');
    const detailsSection = document.querySelector('[data-details-view]');
    const filterForm = document.querySelector('.ck-filters');
    if (!savedRoot || !listSection || !detailsSection) return;

    let activeTags = readState().tags;
    syncFilterCheckboxes(filterForm, activeTags);

    const savedView = new ListView(savedRoot, { onRetry: () => loadSaved() });

    async function loadSaved() {
        savedView.renderLoading(4);
        try {
            const { items } = await itemService.getList({
                saved: true,
                tags: activeTags,
                page: 1,
                limit: 20,
            });
            savedView.render(items);
        } catch (error) {
            savedView.renderError(error.message);
        }
    }

    bindFilterForm(filterForm, {
        onApply: (tags) => {
            activeTags = tags;
            writeState({ ...readState(), tags, page: 1 });
            loadSaved();
        },
        onReset: () => {
            activeTags = [];
            writeState({ ...readState(), tags: [], page: 1 });
            loadSaved();
        },
    });

    attachOptimisticBookmark(savedRoot, {
        onSuccess: () => loadSaved(),
    });

    const { mountRouter } = createDetailsController({
        listSection,
        detailsSection,
        backLabel: 'Back to Saved',
    });
    mountRouter(() => loadSaved());
}

function initRecipePage() {
    const listSection = document.querySelector('[data-list-view]');
    const detailsContent = document.querySelector('[data-details-content]');
    if (listSection || !detailsContent) return;

    const main = document.getElementById('main-content') ?? document.body;
    const params = new URLSearchParams(window.location.search);
    const hashMatch = window.location.hash.match(/^#\/item\/([^/]+)$/);
    const id = params.get('id') || hashMatch?.[1] || '1';

    const detailsView = new DetailsView(main, {
        backHref: './cookbook.html',
        onRetry: () => loadRecipe(),
    });

    attachOptimisticBookmark(main);

    async function loadRecipe() {
        detailsView.renderLoading();
        try {
            const recipe = await itemService.getById(id);
            recordRecentlyViewed(recipe.id ?? id);
            detailsView.render(recipe);
        } catch (error) {
            if (error.message.includes('404')) {
                detailsView.renderNotFound();
            } else {
                detailsView.renderError(error.message);
            }
        }
    }

    loadRecipe();
}

function initSuggestPage() {
    const recipeForm = document.querySelector('[data-recipe-form]');
    if (!recipeForm) return;

    new FormView(recipeForm, {
        service: itemService,
        storageKey: 'cookly:draft:recipe',
    });
}

initCookbookPage();
initHomePage();
initSavedPage();
initRecipePage();
initSuggestPage();
