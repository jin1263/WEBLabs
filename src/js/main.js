import LoadMore from './components/LoadMore.js';

document.querySelectorAll('[data-load-more]').forEach((button) => {
    new LoadMore(button);
});
