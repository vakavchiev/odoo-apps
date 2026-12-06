from odoo import _, api, fields, models
from odoo.exceptions import UserError


class WebQuickShortcutCopy(models.TransientModel):
    _name = "web.quick.shortcut.copy"
    _description = "Copy Quick Shortcuts to Users"

    shortcut_ids = fields.Many2many("web.quick.shortcut", string="Shortcuts", required=True)
    user_ids = fields.Many2many(
        "res.users", string="Users", required=True,
        domain=[("share", "=", False)],
    )
    existing = fields.Selection(
        [("skip", "Keep the user's shortcut"), ("update", "Update label, icon and picture")],
        string="If the user already has it", default="skip", required=True,
    )

    @api.model
    def default_get(self, fields_list):
        res = super().default_get(fields_list)
        ids = self.env.context.get("active_ids") or []
        if self.env.context.get("active_model") == "web.quick.shortcut" and ids:
            res["shortcut_ids"] = [(6, 0, ids)]
        return res

    def action_copy(self):
        self.ensure_one()
        if not self.env.user.has_group("base.group_system"):
            raise UserError(_("Only administrators can copy shortcuts to other users."))
        Shortcut = self.env["web.quick.shortcut"].sudo()
        created = updated = skipped = 0
        for user in self.user_ids:
            for sc in self.shortcut_ids:
                if sc.user_id == user:
                    continue
                twin = Shortcut.search([
                    ("user_id", "=", user.id), ("action_id", "=", sc.action_id.id),
                    ("view_type", "=", sc.view_type or False), ("res_id", "=", sc.res_id or 0),
                ], limit=1)
                vals = sc._copy_values()
                if twin:
                    if self.existing == "update":
                        twin.write(vals)
                        updated += 1
                    else:
                        skipped += 1
                    continue
                Shortcut.create(dict(vals, user_id=user.id))
                created += 1
        return {
            "type": "ir.actions.client",
            "tag": "display_notification",
            "params": {
                "type": "success",
                "title": _("Shortcuts copied"),
                "message": _("Created: %(c)s, updated: %(u)s, already existing: %(s)s. "
                             "The users see the changes after reloading the page.",
                             c=created, u=updated, s=skipped),
                "next": {"type": "ir.actions.act_window_close"},
            },
        }
