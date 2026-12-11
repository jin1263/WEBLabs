export class Paginator {
    constructor(root, { onChange }) {
        this.root = root;
        this.onChange = onChange;

        this.root.addEventListener('click', (event) => {
            const button = event.target.closest('button[data-page]');
            if (!button || button.disabled) return;
            this.onChange(Number(button.dataset.page));
        });
    }

    render({ page, total, limit }) {
        const pages = Math.ceil(total / limit);

        if (pages <= 1) {
            this.root.replaceChildren();
            return;
        }

        const fragment = document.createDocumentFragment();

        const createButton = (targetPage, label, { disabled = false, current = false } = {}) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ck-pagination__button';
            btn.dataset.page = String(targetPage);
            btn.textContent = String(label);
            btn.disabled = disabled;
            if (current) btn.setAttribute('aria-current', 'page');
            return btn;
        };

        fragment.appendChild(createButton(page - 1, 'Prev', { disabled: page <= 1 }));

        for (let p = 1; p <= pages; p += 1) {
            fragment.appendChild(createButton(p, p, { current: p === page }));
        }

        fragment.appendChild(createButton(page + 1, 'Next', { disabled: page >= pages }));

        this.root.replaceChildren(fragment);
    }
}
