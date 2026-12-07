import { proxy } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { router } from "@web/core/browser/router";
import { user } from "@web/core/user";
import { _t } from "@web/core/l10n/translation";

export const MODEL = "web.quick.shortcut";

/**
 * Shortcuts created with older versions (or copied from an Odoo 18/19
 * database) store a Font Awesome class such as "fa-truck". Odoo 20 only ships
 * Material Symbols, so the most common ones are translated here.
 */
const FA_TO_MATERIAL = {
    "fa-star": "star",
    "fa-star-o": "star",
    "fa-list": "list",
    "fa-list-ul": "list",
    "fa-th-large": "grid_view",
    "fa-th": "grid_view",
    "fa-file-text-o": "description",
    "fa-file-text": "description",
    "fa-file-o": "draft",
    "fa-file": "draft",
    "fa-calendar": "calendar_month",
    "fa-table": "table_chart",
    "fa-bar-chart": "bar_chart",
    "fa-line-chart": "show_chart",
    "fa-pie-chart": "pie_chart",
    "fa-shopping-cart": "shopping_cart",
    "fa-shopping-bag": "shopping_bag",
    "fa-truck": "local_shipping",
    "fa-users": "group",
    "fa-user": "person",
    "fa-address-book": "contacts",
    "fa-address-card": "badge",
    "fa-building": "business",
    "fa-home": "home",
    "fa-cog": "settings",
    "fa-cogs": "settings",
    "fa-wrench": "build",
    "fa-money": "payments",
    "fa-credit-card": "credit_card",
    "fa-euro": "euro",
    "fa-eur": "euro",
    "fa-dollar": "attach_money",
    "fa-usd": "attach_money",
    "fa-cube": "inventory_2",
    "fa-cubes": "inventory_2",
    "fa-archive": "archive",
    "fa-barcode": "barcode",
    "fa-tag": "sell",
    "fa-tags": "sell",
    "fa-print": "print",
    "fa-envelope": "mail",
    "fa-envelope-o": "mail",
    "fa-phone": "call",
    "fa-search": "search",
    "fa-plus": "add",
    "fa-check": "check",
    "fa-clock-o": "schedule",
    "fa-calculator": "calculate",
    "fa-book": "menu_book",
    "fa-folder": "folder",
    "fa-folder-open": "folder_open",
    "fa-heart": "favorite",
    "fa-bell": "notifications",
    "fa-globe": "public",
    "fa-desktop": "desktop_windows",
    "fa-industry": "factory",
    "fa-exchange": "swap_horiz",
    "fa-refresh": "refresh",
    "fa-undo": "undo",
    "fa-bolt": "bolt",
    "fa-gift": "redeem",
    "fa-percent": "percent",
    "fa-university": "account_balance",
    "fa-bank": "account_balance",
    "fa-handshake-o": "handshake",
    "fa-briefcase": "work",
    "fa-clipboard": "assignment",
    "fa-tasks": "checklist",
    "fa-copy": "content_copy",
};

export function toMaterialIcon(icon) {
    if (!icon) {
        return "star";
    }
    const name =
        icon
            .trim()
            .split(/\s+/)
            .find((c) => c !== "fa" && c !== "fa-fw" && c !== "fa-lg" && c !== "oi" && c !== "oi-fw") || "";
    if (name.startsWith("fa-")) {
        return FA_TO_MATERIAL[name] || "star";
    }
    return name.replace(/^oi-/, "") || "star";
}
const FIELDS = [
    "name",
    "action_id",
    "menu_id",
    "view_type",
    "res_id",
    "icon",
    "icon_image",
    "show_in_bar",
    "write_date",
];

/**
 * Shared state of the quick shortcuts: used both by the star menu in the
 * top bar and by the separate shortcuts bar.
 */
export const quickShortcutsService = {
    dependencies: ["orm", "action", "menu", "notification"],

    start(env, { orm, action, menu, notification }) {
        const state = proxy({
            shortcuts: [],
            layout: "bar",
            loaded: false,
            currentKey: "",
        });

        function keyOf(actionId, viewType, resId) {
            return `${actionId || ""}|${viewType || ""}|${resId || ""}`;
        }

        async function load() {
            const [shortcuts, layout] = await Promise.all([
                orm.searchRead(MODEL, [["user_id", "=", user.userId]], FIELDS, {
                    order: "sequence, id",
                    context: { bin_size: true },
                }),
                orm.silent.call(MODEL, "get_layout", []).catch(() => "bar"),
            ]);
            state.shortcuts = shortcuts;
            state.layout = layout;
            state.loaded = true;
        }

        function getCurrentScreen() {
            const controller = action.currentController;
            if (!controller || !controller.action || typeof controller.action.id !== "number") {
                return null;
            }
            const viewType = controller.view?.type || false;
            let resId = false;
            if (viewType === "form") {
                const current = router.current?.resId;
                if (typeof current === "number") {
                    resId = current;
                }
            }
            const app = menu.getCurrentApp();
            return {
                name: controller.displayName || controller.action.name || _t("Shortcut"),
                action_id: controller.action.id,
                menu_id: app ? app.id : false,
                view_type: viewType,
                res_id: resId,
            };
        }

        function updateCurrentKey() {
            const screen = getCurrentScreen();
            state.currentKey = screen ? keyOf(screen.action_id, screen.view_type, screen.res_id) : "";
        }
        env.bus.addEventListener("ACTION_MANAGER:UI-UPDATED", updateCurrentKey);

        load();

        return {
            state,

            get barShortcuts() {
                return state.shortcuts.filter((s) => s.show_in_bar);
            },

            load,

            /** Key identifying the screen a shortcut opens (compare with state.currentKey). */
            keyOf(shortcut) {
                return keyOf(shortcut.action_id && shortcut.action_id[0], shortcut.view_type, shortcut.res_id);
            },

            imageUrl(shortcut) {
                const unique = encodeURIComponent(shortcut.write_date || "");
                return `/web/image/${MODEL}/${shortcut.id}/icon_image?unique=${unique}`;
            },

            /** Material Symbols name of the shortcut's icon (Odoo 20 has no Font Awesome). */
            iconName(shortcut) {
                return toMaterialIcon(shortcut.icon);
            },

            async addCurrent() {
                const screen = getCurrentScreen();
                if (!screen) {
                    notification.add(_t("This screen cannot be saved as a shortcut."), {
                        type: "warning",
                    });
                    return;
                }
                const key = keyOf(screen.action_id, screen.view_type, screen.res_id);
                const duplicate = state.shortcuts.find(
                    (s) => keyOf(s.action_id && s.action_id[0], s.view_type, s.res_id) === key
                );
                if (duplicate) {
                    notification.add(_t("This screen is already in your shortcuts."), {
                        type: "info",
                    });
                    return;
                }
                screen.icon = await orm.call(MODEL, "default_icon_for_view", [screen.view_type]);
                await orm.create(MODEL, [screen]);
                await load();
                updateCurrentKey();
                notification.add(_t("Shortcut added: %s", screen.name), { type: "success" });
            },

            async open(shortcut) {
                if (!shortcut.action_id) {
                    return;
                }
                const options = { clearBreadcrumbs: true };
                if (shortcut.view_type) {
                    options.viewType = shortcut.view_type;
                }
                if (shortcut.res_id) {
                    options.props = { resId: shortcut.res_id };
                }
                if (shortcut.menu_id) {
                    const menuId = shortcut.menu_id[0];
                    options.onActionReady = () => {
                        if (menu.getMenu(menuId)) {
                            menu.setCurrentMenu(menuId);
                        }
                    };
                }
                await action.doAction(shortcut.action_id[0], options);
            },

            /**
             * Moves a shortcut right after `previousId` (or right before `nextId`
             * when it was dropped first) and saves the new order.
             */
            async move(shortcutId, previousId, nextId) {
                const list = [...state.shortcuts];
                const from = list.findIndex((s) => s.id === shortcutId);
                if (from < 0) {
                    return;
                }
                const [moved] = list.splice(from, 1);
                let to;
                if (previousId) {
                    to = list.findIndex((s) => s.id === previousId) + 1;
                } else if (nextId) {
                    to = list.findIndex((s) => s.id === nextId);
                }
                if (to === undefined || to < 0) {
                    return;
                }
                list.splice(to, 0, moved);
                state.shortcuts = list;
                try {
                    await orm.call(MODEL, "set_order", [list.map((s) => s.id)]);
                } catch {
                    notification.add(_t("Could not save the new order of the shortcuts."), {
                        type: "danger",
                    });
                    await load();
                }
            },

            async remove(shortcut) {
                await orm.unlink(MODEL, [shortcut.id]);
                await load();
            },

            async manage() {
                // администраторът управлява бутоните на всички потребители
                const xmlid = user.isSystem
                    ? "web_quick_shortcuts.action_all_quick_shortcuts"
                    : "web_quick_shortcuts.action_my_quick_shortcuts";
                await action.doAction(xmlid, {
                    clearBreadcrumbs: true,
                });
            },

            async setLayout(layout) {
                state.layout = await orm.call(MODEL, "set_layout", [layout]);
            },
        };
    },
};

registry.category("services").add("quick_shortcuts", quickShortcutsService);
