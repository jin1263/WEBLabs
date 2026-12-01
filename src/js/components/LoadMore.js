export default class LoadMore {
    constructor(button) {
        this.button = button;
        this.list = document.getElementById(button.getAttribute('aria-controls'));
        const template = document.getElementById(button.dataset.template);
        this.status = document.getElementById(button.dataset.status);

        if (
            !this.list ||
            !(template instanceof HTMLTemplateElement) ||
            !this.status ||
            !button.dataset.loadedMessage
        ) {
            return;
        }

        const sourceList = template.content.querySelector('.ck-recipe-list');
        this.pending = sourceList
            ? Array.from(sourceList.children, (item) => item.cloneNode(true))
            : [];
        const requestedSize = Number.parseInt(button.dataset.batchSize, 10);
        this.batchSize = Number.isInteger(requestedSize) && requestedSize > 0 ? requestedSize : 4;

        if (this.pending.length === 0) {
            return;
        }

        button.addEventListener('click', () => this.loadNext());
        button.hidden = false;
    }

    loadNext() {
        const batch = this.pending.splice(0, this.batchSize);
        if (batch.length === 0) {
            return;
        }

        const fragment = document.createDocumentFragment();
        batch.forEach((item) => {
            item.classList.add('ck-recipe-list__item--added');
            fragment.append(item);
        });
        this.list.append(fragment);
        this.status.textContent = this.button.dataset.loadedMessage
            .replaceAll('{count}', String(batch.length))
            .replaceAll('{total}', String(this.list.children.length));
        this.button.hidden = this.pending.length === 0;

        const firstNewHeading = batch[0].querySelector('h3');
        if (firstNewHeading) {
            firstNewHeading.tabIndex = -1;
            firstNewHeading.focus({ preventScroll: true });
        }
    }
}
