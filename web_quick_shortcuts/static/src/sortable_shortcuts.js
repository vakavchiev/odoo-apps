/** @odoo-module **/

import { useSortable } from "@web/core/utils/sortable_owl";

/**
 * Returns the id of the nearest shortcut button next to `el` (in the given
 * direction), ignoring the dragged button itself.
 */
function nearestShortcutId(el, dragged, direction) {
    while (el) {
        if (el !== dragged && el.dataset && el.dataset.shortcutId) {
            return parseInt(el.dataset.shortcutId, 10);
        }
        el = direction === "previous" ? el.previousElementSibling : el.nextElementSibling;
    }
    return false;
}

/**
 * Lets the user reorder the shortcut buttons with drag and drop.
 * A simple click still opens the shortcut (the drag starts after moving 10px).
 *
 * @param {Object} params
 * @param {{ el: HTMLElement | null }} params.ref container of the buttons
 * @param {string} params.elements selector of the (visible) buttons
 * @param {() => boolean} [params.enable]
 * @param {Object} params.qs the quick_shortcuts service
 */
export function useSortableShortcuts({ ref, elements, enable = () => true, qs }) {
    useSortable({
        ref,
        elements,
        enable,
        cursor: "grabbing",
        placeholderClasses: ["o_quick_shortcut_placeholder"],
        followingElementClasses: ["o_quick_shortcut_dragging"],
        onDrop: ({ element, previous, next }) => {
            const id = parseInt(element.dataset.shortcutId, 10);
            if (!id) {
                return;
            }
            const previousId = nearestShortcutId(previous, element, "previous");
            const nextId = previousId ? false : nearestShortcutId(next, element, "next");
            qs.move(id, previousId, nextId);
        },
    });
}
