/** @odoo-module **/

/**
 * Returns how many items (with the given widths) fit in `free` pixels,
 * keeping room for an overflow toggle when not all of them fit.
 */
export function countFitting(widths, free, toggleWidth) {
    let count = 0;
    let used = 0;
    for (let i = 0; i < widths.length; i++) {
        const needsToggle = i + 1 < widths.length;
        if (used + widths[i] + (needsToggle ? toggleWidth : 0) > free) {
            break;
        }
        used += widths[i];
        count++;
    }
    return count;
}

/**
 * Measures the natural width of elements, temporarily un-hiding those
 * hidden with Bootstrap's d-none.
 */
export function naturalWidths(elements) {
    const hidden = elements.filter((el) => el.classList.contains("d-none"));
    hidden.forEach((el) => el.classList.remove("d-none"));
    const widths = elements.map((el) => el.getBoundingClientRect().width);
    hidden.forEach((el) => el.classList.add("d-none"));
    return widths;
}
