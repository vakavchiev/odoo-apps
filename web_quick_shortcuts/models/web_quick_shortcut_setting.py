from odoo import fields, models


class WebQuickShortcutSetting(models.Model):
    """Per-user preferences of the quick shortcuts.

    Kept in a table of its own (not as a field on res.users) so that a
    missing or outdated module update can never break logging in.
    """

    _name = "web.quick.shortcut.setting"
    _description = "Quick Shortcuts User Setting"
    _rec_name = "user_id"

    user_id = fields.Many2one(
        "res.users",
        string="User",
        required=True,
        index=True,
        ondelete="cascade",
    )
    layout = fields.Selection(
        [
            ("bar", "Separate bar below the top bar"),
            ("navbar", "In the top bar"),
        ],
        string="Shortcuts Position",
        default="bar",
        required=True,
    )

    _user_uniq = models.Constraint(
        "unique(user_id)",
        "Only one shortcuts setting per user is allowed.",
    )
