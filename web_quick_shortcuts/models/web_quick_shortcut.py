from odoo import _, api, fields, models
from odoo.exceptions import UserError


class WebQuickShortcut(models.Model):
    _name = "web.quick.shortcut"
    _description = "Quick Shortcut"
    _order = "sequence, id"

    name = fields.Char(string="Label", required=True)
    sequence = fields.Integer(default=10)
    user_id = fields.Many2one(
        "res.users",
        string="User",
        required=True,
        index=True,
        ondelete="cascade",
        default=lambda self: self.env.user,
    )
    action_id = fields.Many2one(
        "ir.actions.actions",
        string="Action",
        required=True,
        ondelete="cascade",
    )
    menu_id = fields.Many2one(
        "ir.ui.menu",
        string="Application",
        ondelete="set null",
        help="Application whose menu is shown when the shortcut is opened.",
    )
    view_type = fields.Char(string="View Type", help="list, kanban, form, pivot, ...")
    res_id = fields.Integer(string="Record ID", help="Set when the shortcut opens one specific record.")
    icon = fields.Char(
        default="star",
        help="Icon name from Material Symbols (fonts.google.com/icons), e.g. shopping_cart, local_shipping, group, description.",
    )
    icon_image = fields.Image(
        string="Icon Image",
        max_width=64,
        max_height=64,
        help="Upload a PNG, ICO, JPG or SVG file. When set, it is shown instead of the icon.",
    )
    show_in_bar = fields.Boolean(
        string="Show in Top Bar",
        default=True,
        help="If unchecked, the shortcut is only listed in the star menu.",
    )

    action_ref = fields.Char(
        string="Action (External ID)",
        compute="_compute_action_ref",
        inverse="_inverse_action_ref",
        help="Technical name of the action, e.g. sale.action_orders. "
             "Used to export and import shortcuts between databases.",
    )

    @api.depends("action_id")
    def _compute_action_ref(self):
        for sc in self:
            ref = False
            if sc.action_id:
                act = self.env[sc.action_id.sudo().type].browse(sc.action_id.id)
                ref = act.sudo().get_external_id().get(act.id) or False
            sc.action_ref = ref

    def _inverse_action_ref(self):
        for sc in self:
            if not sc.action_ref:
                continue
            act = self.env.ref(sc.action_ref.strip(), raise_if_not_found=False)
            if not act or not act._name.startswith("ir.actions."):
                raise UserError(_("Unknown action: %s", sc.action_ref))
            sc.action_id = act.id

    @api.model_create_multi
    def create(self, vals_list):
        # при импорт само с „Action (External ID)“ задължителното action_id се попълва от него
        for vals in vals_list:
            if not vals.get("action_id") and vals.get("action_ref"):
                act = self.env.ref(vals["action_ref"].strip(), raise_if_not_found=False)
                if not act or not act._name.startswith("ir.actions."):
                    raise UserError(_("Unknown action: %s", vals["action_ref"]))
                vals["action_id"] = act.id
                vals.pop("action_ref")
        return super().create(vals_list)

    def _copy_values(self):
        """Values of a shortcut that are copied to another user."""
        self.ensure_one()
        return {
            "name": self.name,
            "sequence": self.sequence,
            "action_id": self.action_id.id,
            "menu_id": self.menu_id.id,
            "view_type": self.view_type,
            "res_id": self.res_id,
            "icon": self.icon,
            "icon_image": self.icon_image,
            "show_in_bar": self.show_in_bar,
        }

    def action_open_copy_wizard(self):
        return {
            "type": "ir.actions.act_window",
            "name": _("Copy to Users"),
            "res_model": "web.quick.shortcut.copy",
            "view_mode": "form",
            "target": "new",
            "context": {"active_model": self._name, "active_ids": self.ids},
        }

    @api.model
    def get_layout(self):
        """Where the current user wants the shortcut buttons: 'bar' or 'navbar'."""
        setting = self.env["web.quick.shortcut.setting"].sudo().search(
            [("user_id", "=", self.env.uid)], limit=1
        )
        return setting.layout or "bar"

    @api.model
    def set_layout(self, layout):
        if layout not in ("bar", "navbar"):
            layout = "bar"
        Setting = self.env["web.quick.shortcut.setting"].sudo()
        setting = Setting.search([("user_id", "=", self.env.uid)], limit=1)
        if setting:
            setting.layout = layout
        else:
            Setting.create({"user_id": self.env.uid, "layout": layout})
        return layout

    @api.model
    def set_order(self, ids):
        """Saves the order of the current user's shortcuts (drag and drop in the bar)."""
        shortcuts = self.browse(ids).exists().filtered(lambda s: s.user_id.id == self.env.uid)
        by_id = {s.id: s for s in shortcuts}
        sequence = 10
        for sc_id in ids:
            sc = by_id.get(sc_id)
            if sc:
                if sc.sequence != sequence:
                    sc.sequence = sequence
                sequence += 10
        return True

    @api.model
    def default_icon_for_view(self, view_type):
        return {
            "list": "list",
            "kanban": "grid_view",
            "form": "description",
            "calendar": "calendar_month",
            "pivot": "table_chart",
            "graph": "bar_chart",
        }.get(view_type or "", "star")
