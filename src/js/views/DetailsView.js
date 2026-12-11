const imgModules = import.meta.glob('../../assets/img/*.{webp,jpg}', {
    eager: true,
    import: 'default',
});

function resolveImage(name, size, ext) {
    const key = `../../assets/img/${name}-${size}.${ext}`;
    return imgModules[key] ?? `./src/assets/img/${name}-${size}.${ext}`;
}

function updatePicture(pictureEl, imageName, altText) {
    if (!pictureEl) return;
    const source = pictureEl.querySelector('source[type="image/webp"]');
    const img = pictureEl.querySelector('.ck-picture__image');

    if (source) {
        source.srcset = `${resolveImage(imageName, 320, 'webp')} 320w, ${resolveImage(imageName, 960, 'webp')} 960w`;
    }
    if (img) {
        img.src = resolveImage(imageName, 960, 'jpg');
        img.srcset = `${resolveImage(imageName, 320, 'jpg')} 320w, ${resolveImage(imageName, 960, 'jpg')} 960w`;
        img.alt = altText;
    }
}

export class DetailsView {
    constructor(root, { onRetry, backHref = '#/list', backLabel } = {}) {
        this.root = root;
        this.onRetry = onRetry;
        this.backHref = backHref;
        this.backLabel = backLabel;
        this.stateBox = root.querySelector('[data-details-state]');
        this.contentBox = root.querySelector('[data-details-content]');
    }

    renderLoading() {
        this.root.setAttribute('aria-busy', 'true');
        if (this.contentBox) this.contentBox.hidden = true;
        if (this.stateBox) {
            this.stateBox.hidden = false;
            this.stateBox.setAttribute('role', 'status');
            this.stateBox.innerHTML = '<p>Loading recipe details...</p>';
        }
    }

    renderError(message) {
        this.root.setAttribute('aria-busy', 'false');
        if (this.contentBox) this.contentBox.hidden = true;
        if (!this.stateBox) return;

        this.stateBox.hidden = false;
        this.stateBox.setAttribute('role', 'alert');

        const text = document.createElement('p');
        text.textContent = message;

        const retryBtn = document.createElement('button');
        retryBtn.className = 'ck-card__button';
        retryBtn.type = 'button';
        retryBtn.textContent = 'Retry';
        retryBtn.addEventListener('click', () => this.onRetry?.());

        const backLink = document.createElement('a');
        backLink.className = 'ck-card__button';
        backLink.href = this.backHref;
        backLink.textContent = this.backLabel || 'Back to cookbook';

        this.stateBox.replaceChildren(text, retryBtn, backLink);
    }

    renderNotFound() {
        this.root.setAttribute('aria-busy', 'false');
        if (this.contentBox) this.contentBox.hidden = true;
        if (!this.stateBox) return;

        this.stateBox.hidden = false;
        this.stateBox.setAttribute('role', 'alert');

        const title = document.createElement('h2');
        title.textContent = 'Recipe not found';

        const text = document.createElement('p');
        text.textContent = 'The requested recipe does not exist or may have been removed.';

        const backLink = document.createElement('a');
        backLink.className = 'ck-card__button';
        backLink.href = this.backHref;
        backLink.textContent = this.backLabel || 'Back to cookbook';

        this.stateBox.replaceChildren(title, text, backLink);
    }

    render(recipe) {
        this.root.setAttribute('aria-busy', 'false');
        if (this.stateBox) this.stateBox.hidden = true;
        if (this.contentBox) this.contentBox.hidden = false;

        const imageName = recipe.image || 'pasta';
        const isSaved = Boolean(recipe.saved);

        const backLink = this.root.querySelector('[data-details-back]');
        if (backLink) {
            backLink.href = this.backHref;
            if (this.backLabel) backLink.textContent = this.backLabel;
        }

        const article = this.root.querySelector('[data-details-article]');
        if (article) {
            article.dataset.id = String(recipe.id);
            article.dataset.likes = String(recipe.likes ?? 0);
        }

        // Photo & caption
        const photoFigure = this.root.querySelector('.ck-recipe__photo');
        if (photoFigure) {
            const contentUrl = photoFigure.querySelector('[itemprop="contentUrl"]');
            if (contentUrl) contentUrl.href = resolveImage(imageName, 960, 'jpg');
            updatePicture(photoFigure.querySelector('.ck-picture'), imageName, recipe.alt || recipe.title);
            const caption = photoFigure.querySelector('[data-details-caption]');
            if (caption) caption.textContent = recipe.caption || `${recipe.title} — fresh serving.`;
        }

        // Title & description
        const titleEl = this.root.querySelector('.ck-recipe__title');
        if (titleEl) titleEl.textContent = recipe.title;

        const descEl = this.root.querySelector('.ck-recipe__description');
        if (descEl) descEl.textContent = recipe.description || '';

        // Bookmark button
        const saveLabel = this.root.querySelector('.ck-save');
        const saveInput = this.root.querySelector('.ck-save__toggle');
        const saveSpan = this.root.querySelector('.ck-save__label');
        if (saveInput && saveLabel) {
            const ariaText = isSaved ? `Remove ${recipe.title} from saved` : `Save ${recipe.title}`;
            saveInput.dataset.action = 'bookmark';
            saveInput.checked = isSaved;
            saveLabel.title = ariaText;
            saveInput.setAttribute('aria-label', ariaText);
            if (saveSpan) saveSpan.textContent = isSaved ? 'Saved' : 'Save recipe';
        }

        // Facts
        const totalTime = Number(recipe.time) || 30;
        const prepTime = Number(recipe.prepTime) || Math.max(5, Math.round(totalTime * 0.3));
        const cookTime = Number(recipe.cookTime) || Math.max(5, totalTime - prepTime);

        const prepEl = this.root.querySelector('[data-fact="prepTime"]');
        if (prepEl) {
            prepEl.setAttribute('datetime', `PT${prepTime}M`);
            prepEl.textContent = `${prepTime} min`;
        }
        const cookEl = this.root.querySelector('[data-fact="cookTime"]');
        if (cookEl) {
            cookEl.setAttribute('datetime', `PT${cookTime}M`);
            cookEl.textContent = `${cookTime} min`;
        }
        const totalEl = this.root.querySelector('[data-fact="totalTime"]');
        if (totalEl) {
            totalEl.setAttribute('datetime', `PT${totalTime}M`);
            totalEl.textContent = `${totalTime} min`;
        }
        const servingsEl = this.root.querySelector('[data-fact="servings"]');
        if (servingsEl) servingsEl.textContent = String(recipe.servings ?? 2);

        const diffEl = this.root.querySelector('[data-fact="difficulty"]');
        if (diffEl) diffEl.textContent = recipe.difficulty || 'Easy';

        // Ingredients
        const ingList = this.root.querySelector('.ck-recipe__ingredient-list');
        if (ingList) {
            const items = (recipe.ingredients ?? []).map((ingredient) => {
                const li = document.createElement('li');
                li.className = 'ck-recipe__ingredient';
                li.setAttribute('itemprop', 'recipeIngredient');
                li.textContent = ingredient;
                return li;
            });
            ingList.replaceChildren(...items);
        }

        // Instructions
        const stepsList = this.root.querySelector('.ck-recipe__steps');
        if (stepsList) {
            const steps = (recipe.steps ?? []).map((stepText, index) => {
                const li = document.createElement('li');
                li.className = 'ck-recipe__step';
                li.setAttribute('itemprop', 'recipeInstructions');
                li.setAttribute('itemscope', '');
                li.setAttribute('itemtype', 'https://schema.org/HowToStep');

                const h3 = document.createElement('h3');
                h3.setAttribute('itemprop', 'name');
                h3.textContent = `Step ${index + 1}`;

                const p = document.createElement('p');
                p.setAttribute('itemprop', 'text');
                p.textContent = stepText;

                li.append(h3, p);
                return li;
            });
            stepsList.replaceChildren(...steps);
        }

        // Tips
        const tipsEl = this.root.querySelector('[data-details-tips]');
        if (tipsEl) {
            tipsEl.textContent = recipe.tips || '';
        }

        // Sidebar: Tags from API
        const tagsList = this.root.querySelector('.ck-tags__list');
        if (tagsList) {
            const tagMap = recipe.tagMap ?? {};
            const tagNodes = (recipe.tags ?? []).map((tag) => {
                const li = document.createElement('li');
                li.className = 'ck-tags__item';

                const link = document.createElement('a');
                link.href = `./cookbook.html?tags=${encodeURIComponent(tag)}`;
                link.textContent = tagMap[tag] ?? tag;

                li.appendChild(link);
                return li;
            });
            tagsList.replaceChildren(...tagNodes);
        }

        // Sidebar: Gallery from API
        const galleryItems = this.root.querySelectorAll('.ck-gallery__item');
        const galleryData = recipe.gallery?.length
            ? recipe.gallery
            : [
                { image: imageName, caption: `${recipe.title} — plated view` },
                { image: imageName, caption: `${recipe.title} — serving detail` },
            ];
        galleryItems.forEach((figure, idx) => {
            const entry = galleryData[idx];
            if (!entry) {
                figure.hidden = true;
                return;
            }
            figure.hidden = false;
            updatePicture(figure.querySelector('.ck-picture'), entry.image, entry.caption);
            const cap = figure.querySelector('figcaption');
            if (cap) cap.textContent = entry.caption;
        });

        // Comments / Reviews from API
        const reviewsList = this.root.querySelector('.ck-reviews__list');
        if (reviewsList) {
            const reviews = recipe.reviews ?? [];
            if (!reviews.length) {
                const emptyLi = document.createElement('li');
                emptyLi.className = 'ck-reviews__item';
                emptyLi.textContent = 'No reviews yet for this recipe.';
                reviewsList.replaceChildren(emptyLi);
                return;
            }

            const reviewNodes = reviews.map((review, index) => {
                const li = document.createElement('li');
                li.className = 'ck-reviews__item';

                const revArticle = document.createElement('article');
                revArticle.className = 'ck-review';
                revArticle.setAttribute('aria-labelledby', `review-${index}-title`);

                const header = document.createElement('header');
                header.className = 'ck-review__header';

                const author = document.createElement('h3');
                author.className = 'ck-review__author';
                author.id = `review-${index}-title`;
                author.textContent = review.author;

                const rating = document.createElement('p');
                rating.className = 'ck-review__rating';
                rating.textContent = `Rating: ${review.rating}/5`;

                const date = document.createElement('time');
                date.className = 'ck-review__date';
                date.setAttribute('datetime', review.date);
                date.textContent = review.date;

                header.append(author, rating, date);

                const text = document.createElement('p');
                text.className = 'ck-review__text';
                text.textContent = review.text;

                revArticle.append(header, text);
                li.appendChild(revArticle);
                return li;
            });

            reviewsList.replaceChildren(...reviewNodes);
        }
    }
}
