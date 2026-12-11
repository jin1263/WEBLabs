const imgModules = import.meta.glob('../../assets/img/*.{webp,jpg}', {
    eager: true,
    import: 'default',
});

function resolveImage(name, size, ext) {
    const key = `../../assets/img/${name}-${size}.${ext}`;
    return imgModules[key] ?? `./src/assets/img/${name}-${size}.${ext}`;
}

const cardTemplate = document.createElement('template');
cardTemplate.innerHTML = `
  <li class="ck-recipe-list__item">
    <article class="ck-card" data-id="">
      <label class="ck-save ck-save--bookmark ck-card__bookmark">
        <input class="ck-save__toggle" type="checkbox" data-action="bookmark">
        <svg class="ck-save__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
          <path d="M5 3h14v18l-7-4-7 4V3Z"></path>
        </svg>
        <span class="ck-save__label">Save recipe</span>
      </label>
      <picture class="ck-picture">
        <source type="image/webp" sizes="(min-width: 1344px) 302px, (min-width: 1280px) calc((100vw - 136px) / 4), (min-width: 768px) calc((100vw - 88px) / 2), calc((100vw - 44px) / 2)">
        <img class="ck-picture__image" sizes="(min-width: 1344px) 302px, (min-width: 1280px) calc((100vw - 136px) / 4), (min-width: 768px) calc((100vw - 88px) / 2), calc((100vw - 44px) / 2)" width="320" height="214" loading="lazy" decoding="async">
      </picture>
      <div class="ck-card__body">
        <h3 class="ck-card__title"></h3>
        <p class="ck-card__time">
          <svg class="ck-card__time-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <circle cx="12" cy="12" r="9"></circle>
            <path d="M12 7v5l3 2"></path>
          </svg>
          <time></time>
          <span class="ck-card__rating"></span>
        </p>
        <ul class="ck-card__tags"></ul>
        <div class="ck-card__actions">
          <a class="ck-card__button" data-action="details">View recipe</a>
        </div>
      </div>
    </article>
  </li>
`;

export class ListView {
    constructor(root, { onRetry, getDetailsHref } = {}) {
        this.root = root;
        this.onRetry = onRetry;
        this.getDetailsHref = getDetailsHref ?? ((id) => `#/item/${encodeURIComponent(id)}`);
    }

    renderLoading(count = 8) {
        this.root.setAttribute('aria-busy', 'true');
        const fragment = document.createDocumentFragment();

        for (let i = 0; i < count; i += 1) {
            const li = document.createElement('li');
            li.className = 'ck-recipe-list__item';
            li.innerHTML = '<div class="ck-card ck-card--skeleton" aria-hidden="true"></div>';
            fragment.appendChild(li);
        }

        this.root.replaceChildren(fragment);
    }

    renderError(message) {
        this.root.setAttribute('aria-busy', 'false');

        const li = document.createElement('li');
        li.className = 'ck-recipe-list__item ck-recipe-list__state';
        li.setAttribute('role', 'alert');

        const text = document.createElement('p');
        text.textContent = message;

        const retryBtn = document.createElement('button');
        retryBtn.className = 'ck-card__button';
        retryBtn.type = 'button';
        retryBtn.textContent = 'Retry';
        retryBtn.addEventListener('click', () => this.onRetry?.());

        li.append(text, retryBtn);
        this.root.replaceChildren(li);
    }

    renderEmpty() {
        this.root.setAttribute('aria-busy', 'false');

        const li = document.createElement('li');
        li.className = 'ck-recipe-list__item ck-recipe-list__state';
        li.textContent = 'No recipes found. Try a different search term or filter.';

        this.root.replaceChildren(li);
    }

    createCardElement(item) {
        const clone = cardTemplate.content.cloneNode(true);
        const card = clone.querySelector('.ck-card');
        const titleId = `recipe-card-${item.id}-title`;
        const isSaved = Boolean(item.saved);

        card.dataset.id = String(item.id);
        card.dataset.likes = String(item.likes ?? 0);
        card.setAttribute('aria-labelledby', titleId);

        const saveLabel = clone.querySelector('.ck-save');
        const saveInput = clone.querySelector('.ck-save__toggle');
        const saveText = clone.querySelector('.ck-save__label');
        saveInput.checked = isSaved;
        saveLabel.title = isSaved ? `Remove ${item.title} from saved` : `Save ${item.title}`;
        saveInput.setAttribute('aria-label', saveLabel.title);
        saveInput.setAttribute('aria-describedby', titleId);
        saveText.textContent = isSaved ? 'Saved' : 'Save recipe';

        const webpSource = clone.querySelector('source[type="image/webp"]');
        const img = clone.querySelector('.ck-picture__image');
        const imageName = item.image || 'pasta';

        webpSource.srcset = `${resolveImage(imageName, 320, 'webp')} 320w, ${resolveImage(imageName, 960, 'webp')} 960w`;
        img.src = resolveImage(imageName, 960, 'jpg');
        img.srcset = `${resolveImage(imageName, 320, 'jpg')} 320w, ${resolveImage(imageName, 960, 'jpg')} 960w`;
        img.alt = item.alt || item.title;

        const title = clone.querySelector('.ck-card__title');
        title.id = titleId;
        title.textContent = item.title;

        const timeEl = clone.querySelector('time');
        timeEl.setAttribute('datetime', `PT${item.time}M`);
        timeEl.textContent = `${item.time} min · ${item.category}`;

        const ratingEl = clone.querySelector('.ck-card__rating');
        if (ratingEl) {
            const reviewsCount = Number(item.reviewsCount ?? 0);
            const ratingValue = Number(item.rating ?? 0);
            if (reviewsCount > 0 && ratingValue > 0) {
                ratingEl.hidden = false;
                ratingEl.textContent = `· ★ ${ratingValue.toFixed(1)}`;
            } else {
                ratingEl.hidden = true;
                ratingEl.textContent = '';
            }
        }

        const tagsList = clone.querySelector('.ck-card__tags');
        (item.tags ?? []).forEach((tag) => {
            const tagItem = document.createElement('li');
            tagItem.className = 'ck-card__tag';
            tagItem.textContent = tag;
            tagsList.appendChild(tagItem);
        });

        const detailsLink = clone.querySelector('[data-action="details"]');
        detailsLink.href = this.getDetailsHref(item.id);
        detailsLink.setAttribute('aria-describedby', titleId);

        return clone;
    }

    render(items) {
        this.root.setAttribute('aria-busy', 'false');

        if (!items.length) {
            this.renderEmpty();
            return;
        }

        const fragment = document.createDocumentFragment();
        items.forEach((item) => {
            fragment.appendChild(this.createCardElement(item));
        });

        this.root.replaceChildren(fragment);
    }
}
