import { Component, onMounted, proxy, signal, useListener, useOnChange } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { browser } from "@web/core/browser/browser";
import { debounce } from "@web/core/utils/timing";
import { patch } from "@web/core/utils/patch";
import { NavBar } from "@web/webclient/navbar/navbar";
import { countFitting, naturalWidths } from "./overflow_layout";
import { useShortcutDragDrop } from "./sortable_shortcuts";

const OVERFLOW_TOGGLE_WIDTH = 56;

/**
 * Separate full-width bar below the top bar, containing only the shortcuts.
 * Shortcuts that do not fit go to the "»" dropdown at its right end.
 */
export class QuickShortcutsBar extends Component {
    static template = "web_quick_shortcuts.Bar";
    static components = { Dropdown, DropdownItem };

    items = signal.ref();

    setup() {
        this.qs = useService("quick_shortcuts");
        this.state = this.qs.state;
        this.local = proxy({ visibleCount: 0 });

        this.dnd = useShortcutDragDrop(this.qs);

        const scheduleLayout = () => browser.requestAnimationFrame(() => this.computeLayout());
        const debouncedLayout = debounce(scheduleLayout, 120);
        useListener(window, "resize", debouncedLayout);
        onMounted(scheduleLayout);
        useOnChange(
            () => [
                this.isVisible,
                this.barShortcuts.map((s) => `${s.id}:${s.name}:${s.write_date}`).join(","),
            ],
            () => {
                scheduleLayout();
            }
        );
    }

    get barShortcuts() {
        return this.state.shortcuts.filter((s) => s.show_in_bar);
    }

    get isVisible() {
        return this.state.layout === "bar" && this.barShortcuts.length > 0;
    }

    isCurrent(shortcut) {
        const current = this.state.currentKey;
        return Boolean(current) && current === this.qs.keyOf(shortcut);
    }

    get overflowShortcuts() {
        return this.barShortcuts.slice(this.local.visibleCount);
    }

    buttonClass(shortcut, index) {
        const visible = index < this.local.visibleCount;
        return {
            "d-flex": visible,
            "d-none": !visible,
            active: this.isCurrent(shortcut),
            ...this.dnd.classOf(shortcut),
        };
    }

    computeLayout() {
        const items = this.items();
        if (!items || !items.isConnected) {
            return;
        }
        const buttons = [...items.querySelectorAll(":scope > .o_quick_shortcuts_bar_btn")];
        if (buttons.length !== this.barShortcuts.length) {
            return;
        }
        const style = getComputedStyle(items);
        const gap = parseFloat(style.columnGap) || 0;
        const widths = naturalWidths(buttons).map((w) => w + gap);
        const free = items.getBoundingClientRect().width;
        const count = countFitting(widths, free, OVERFLOW_TOGGLE_WIDTH);
        if (this.local.visibleCount !== count) {
            this.local.visibleCount = count;
        }
    }
}

// Insert the bar inside the top header, right below the main navbar.
patch(NavBar, {
    components: { ...NavBar.components, QuickShortcutsBar },
});
