export class FormView {
    constructor(form, { service, storageKey = 'cookly:draft:recipe', onSubmitted } = {}) {
        this.form = form;
        this.service = service;
        this.storageKey = storageKey;
        this.onSubmitted = onSubmitted;

        this.form.setAttribute('novalidate', '');
        this.restoreDraft();

        this.form.addEventListener('input', (event) => {
            this.saveDraft();
            const target = event.target;
            if (target && target.name && target.getAttribute('aria-invalid') === 'true') {
                const valid = target.checkValidity();
                this.showError(target, valid ? '' : this.messageFor(target));
            }
        });

        this.form.addEventListener('submit', (event) => this.handleSubmit(event));
    }

    fields() {
        return [...this.form.elements].filter((el) => el.name && el.type !== 'submit' && el.type !== 'button');
    }

    values() {
        const raw = Object.fromEntries(new FormData(this.form).entries());
        return {
            ...raw,
            time: raw.time ? Number(raw.time) : 0,
            createdAt: new Date().toISOString(),
        };
    }

    saveDraft() {
        try {
            const data = Object.fromEntries(new FormData(this.form).entries());
            localStorage.setItem(this.storageKey, JSON.stringify(data));
        } catch {
            // Ignore storage quota or private mode restrictions
        }
    }

    restoreDraft() {
        try {
            const raw = localStorage.getItem(this.storageKey);
            if (!raw) return;
            const draft = JSON.parse(raw);
            this.fields().forEach((el) => {
                if (draft[el.name] !== undefined) {
                    el.value = draft[el.name];
                }
            });
        } catch {
            // Ignore malformed draft
        }
    }

    showError(field, message) {
        field.setAttribute('aria-invalid', message ? 'true' : 'false');
        const errorBox = this.form.querySelector(`[data-error-for="${field.name}"]`);
        if (errorBox) {
            errorBox.textContent = message;
        }
    }

    messageFor(field) {
        const v = field.validity;
        if (v.valueMissing) return 'This field is required.';
        if (v.typeMismatch) return 'Please enter a valid email address.';
        if (v.patternMismatch) return 'Use English letters, numbers, and basic punctuation only.';
        if (v.tooShort) return `Minimum ${field.minLength} characters required.`;
        if (v.tooLong) return `Maximum ${field.maxLength} characters allowed.`;
        if (v.rangeUnderflow) return `Value must be at least ${field.min}.`;
        if (v.rangeOverflow) return `Value must be at most ${field.max}.`;
        return 'Please enter a valid value.';
    }

    validate() {
        let firstInvalid = null;

        this.fields().forEach((field) => {
            const valid = field.checkValidity();
            this.showError(field, valid ? '' : this.messageFor(field));
            if (!valid && !firstInvalid) {
                firstInvalid = field;
            }
        });

        firstInvalid?.focus();
        return !firstInvalid;
    }

    async handleSubmit(event) {
        event.preventDefault();
        if (!this.validate()) return;

        const submitBtn = this.form.querySelector('[type="submit"]');
        const statusBox = this.form.querySelector('[data-status]');

        if (submitBtn) submitBtn.disabled = true;
        if (statusBox) statusBox.textContent = 'Submitting recipe...';

        try {
            const created = await this.service.create(this.values());
            localStorage.removeItem(this.storageKey);
            this.form.reset();
            this.fields().forEach((field) => this.showError(field, ''));
            if (statusBox) {
                statusBox.textContent = 'Recipe submitted successfully!';
            }
            this.onSubmitted?.(created);
        } catch (error) {
            if (statusBox) {
                statusBox.textContent = error.message;
            }
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    }
}
