/** @odoo-module **/

import { useState, onWillUnmount } from "@odoo/owl";

const DRAG_THRESHOLD = 6; // px the pointer must move before a drag starts

/**
 * Drag and drop ordering of the shortcut buttons.
 *
 * Works only with the pointer position (pointerdown / pointermove / pointerup
 * on the window) and the positions of the buttons, so it does not depend on
 * hover events and is not disturbed when the bar re-renders while dragging.
 * A simple click (moving less than DRAG_THRESHOLD px) still opens the shortcut.
 *
 * Usage in a template, on each shortcut button:
 *   t-on-pointerdown="(ev) => dnd.onPointerDown(ev, shortcut)"
 *   and the classes from dnd.classOf(shortcut)
 *
 * @param {Object} qs the quick_shortcuts service
 */
export function useShortcutDragDrop(qs) {
    const state = useState({ dragId: false, overId: false, before: true });
    let current = null;

    const buttonsOf = (container, draggedEl) =>
        [...container.querySelectorAll("[data-shortcut-id]")].filter(
            (b) => b !== draggedEl && !b.classList.contains("d-none") && b.offsetParent
        );

    const updateTarget = (x) => {
        let overId = false;
        let before = true;
        const buttons = buttonsOf(current.container, current.el);
        for (const b of buttons) {
            const r = b.getBoundingClientRect();
            if (x >= r.left && x <= r.right) {
                overId = parseInt(b.dataset.shortcutId, 10);
                before = x < r.left + r.width / 2;
                break;
            }
        }
        if (!overId && buttons.length) {
            // Pointer beyond the first / last button.
            const first = buttons[0].getBoundingClientRect();
            const last = buttons[buttons.length - 1].getBoundingClientRect();
            if (x < first.left) {
                overId = parseInt(buttons[0].dataset.shortcutId, 10);
                before = true;
            } else if (x > last.right) {
                overId = parseInt(buttons[buttons.length - 1].dataset.shortcutId, 10);
                before = false;
            }
        }
        if (overId === current.id) {
            overId = false;
        }
        state.overId = overId;
        state.before = before;
    };

    const stopClick = (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
    };

    const removeListeners = () => {
        window.removeEventListener("pointermove", onPointerMove, true);
        window.removeEventListener("pointerup", onPointerUp, true);
        window.removeEventListener("pointercancel", onPointerCancel, true);
    };

    const finish = () => {
        removeListeners();
        if (current) {
            current.el.style.transform = "";
            current.el.style.zIndex = "";
            document.body.classList.remove("user-select-none", "o_quick_shortcut_body_dragging");
        }
        current = null;
        state.dragId = false;
        state.overId = false;
    };

    function onPointerMove(ev) {
        if (!current) {
            return;
        }
        const dx = ev.clientX - current.startX;
        const dy = ev.clientY - current.startY;
        if (!current.dragging) {
            if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) {
                return;
            }
            current.dragging = true;
            state.dragId = current.id;
            document.body.classList.add("user-select-none", "o_quick_shortcut_body_dragging");
            current.el.style.zIndex = "10";
        }
        ev.preventDefault();
        current.el.style.transform = `translateX(${dx}px)`;
        updateTarget(ev.clientX);
    }

    function onPointerUp(ev) {
        if (!current) {
            return;
        }
        const { dragging, id } = current;
        if (dragging) {
            updateTarget(ev.clientX);
        }
        const overId = state.overId;
        const before = state.before;
        finish();
        if (!dragging) {
            return; // a normal click: let it through
        }
        // The click that follows the drop must not open the shortcut.
        window.addEventListener("click", stopClick, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", stopClick, true), 0);
        if (overId) {
            if (before) {
                qs.move(id, false, overId);
            } else {
                qs.move(id, overId, false);
            }
        }
    }

    function onPointerCancel() {
        finish();
    }

    onWillUnmount(finish);

    return {
        state,

        onPointerDown(ev, shortcut) {
            if (ev.button !== 0 || ev.pointerType === "touch") {
                return;
            }
            finish();
            const el = ev.currentTarget;
            current = {
                id: shortcut.id,
                el,
                container: el.parentElement,
                startX: ev.clientX,
                startY: ev.clientY,
                dragging: false,
            };
            window.addEventListener("pointermove", onPointerMove, true);
            window.addEventListener("pointerup", onPointerUp, true);
            window.addEventListener("pointercancel", onPointerCancel, true);
        },

        classOf(shortcut) {
            return {
                o_quick_shortcut_dragging: state.dragId === shortcut.id,
                o_quick_shortcut_drop_before: state.overId === shortcut.id && state.before,
                o_quick_shortcut_drop_after: state.overId === shortcut.id && !state.before,
            };
        },
    };
}
