/** @odoo-module **/

import {
    Component,
    onMounted,
    onWillUnmount,
    useEffect,
    useExternalListener,
    useRef,
    useState,
} from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { browser } from "@web/core/browser/browser";
import { debounce } from "@web/core/utils/timing";
import { countFitting, naturalWidths } from "./overflow_layout";
import { useShortcutDragDrop } from "./sortable_shortcuts";

// Width reserved for the "»" overflow toggle when it is not rendered yet.
const OVERFLOW_TOGGLE_WIDTH = 40;
// Small safety gap so the app menu never touches the shortcuts.
const SAFETY_GAP = 8;

/**
 * Star menu in the top bar (add / manage / choose position) and, when the
 * user chose "In the top bar", the shortcut buttons themselves.
 */
export class QuickShortcutsSystray extends Component {
    static template = "web_quick_shortcuts.Systray";
    static components = { Dropdown, DropdownItem };
    static props = {};

    setup() {
        this.qs = useService("quick_shortcuts");
        this.state = useState(this.qs.state);
        this.ui = useService("ui");
        this.rootRef = useRef("root");
        this.local = useState({ visibleCount: 0 });

        this.dnd = useShortcutDragDrop(this.qs);

        const scheduleLayout = () => browser.requestAnimationFrame(() => this.computeLayout());
        this.debouncedLayout = debounce(scheduleLayout, 120);
        useExternalListener(window, "resize", this.debouncedLayout);
        const onAppChanged = () => browser.setTimeout(scheduleLayout, 50);
        this.env.bus.addEventListener("MENUS:APP-CHANGED", onAppChanged);
        onWillUnmount(() => {
            this.env.bus.removeEventListener("MENUS:APP-CHANGED", onAppChanged);
            this.debouncedLayout.cancel();
        });
        onMounted(scheduleLayout);
        useEffect(
            () => {
                scheduleLayout();
            },
            () => [this.state.layout, this.barShortcuts.map((s) => `${s.id}:${s.name}:${s.write_date}`).join(",")]
        );
    }

    get inNavbar() {
        return this.state.layout === "navbar";
    }

    get barShortcuts() {
        return this.state.shortcuts.filter((s) => s.show_in_bar);
    }

    get overflowShortcuts() {
        return this.barShortcuts.slice(this.local.visibleCount);
    }

    /**
     * Shows as many shortcut buttons as fit in the top bar without pushing any
     * section of the current app's menu into Odoo's "+" overflow menu.
     */
    computeLayout() {
        const root = this.rootRef.el;
        if (!root || !root.isConnected) {
            return;
        }
        const total = this.barShortcuts.length;
        if (!this.inNavbar || this.ui.isSmall || !total) {
            this.setVisibleCount(0);
            return;
        }
        const navbar = root.closest(".o_main_navbar");
        const sectionsEl = navbar && navbar.querySelector(".o_menu_sections");
        const buttons = [...root.querySelectorAll(":scope > .o_quick_shortcut_btn")];
        const overflowEl = root.querySelector(":scope > .o_quick_shortcuts_overflow");
        if (!sectionsEl || buttons.length !== total) {
            return;
        }
        const width = (el) => el.getBoundingClientRect().width;
        const sectionsAreaWidth = width(sectionsEl);
        const visibleButtonsWidth = buttons
            .filter((b) => !b.classList.contains("d-none"))
            .reduce((sum, b) => sum + width(b), 0);
        const overflowWidth = overflowEl ? width(overflowEl) : 0;
        const sections = [
            ...sectionsEl.querySelectorAll(":scope > *:not(.o_menu_sections_more)"),
        ];
        const sectionsNaturalWidth = naturalWidths(sections).reduce((a, b) => a + b, 0);
        const buttonWidths = naturalWidths(buttons);
        const free =
            sectionsAreaWidth + visibleButtonsWidth + overflowWidth - sectionsNaturalWidth - SAFETY_GAP;
        this.setVisibleCount(countFitting(buttonWidths, free, overflowWidth || OVERFLOW_TOGGLE_WIDTH));
    }

    setVisibleCount(count) {
        if (this.local.visibleCount !== count) {
            this.local.visibleCount = count;
            // Let Odoo's navbar re-check its own "+" menu with the new space.
            browser.setTimeout(() => window.dispatchEvent(new Event("resize")), 0);
        }
    }

    buttonClass(shortcut, index) {
        const visible = index < this.local.visibleCount;
        return {
            "d-flex": visible,
            "d-none": !visible,
            ...this.dnd.classOf(shortcut),
        };
    }

    toggleLayout() {
        return this.qs.setLayout(this.inNavbar ? "bar" : "navbar");
    }
}

registry
    .category("systray")
    .add("web_quick_shortcuts.QuickShortcuts", { Component: QuickShortcutsSystray }, { sequence: 200 });
