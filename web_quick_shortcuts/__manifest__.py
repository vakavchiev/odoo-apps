{
    "name": "Quick Shortcuts",
    "summary": "Personal one-click shortcut buttons to your most used Odoo screens",
    "description": """
Quick Shortcuts
===============
Module developed by Comrex.

Every user can pin the screens they use most often (e.g. Sales > Orders,
Inventory > Receipts, a specific customer record) as buttons at the top of Odoo.

* "Add current screen" from the star menu in the top-right corner
* Shortcuts are personal for each user
* Separate bar below the top menu (default) or buttons inside the top menu - user's choice
* Buttons that do not fit are moved to a "more" dropdown
* Custom image (PNG, ICO, JPG, SVG) or Font Awesome icon and label; drag-and-drop ordering

For administrators:

* Manage the shortcuts of all users - change user, screen, icon and order
* "Copy to users" - copy one or several shortcuts at once to selected users
* Export and import shortcuts (gear icon > Export / Import records)
""",
    "version": "19.0.3.1.2",
    "category": "Productivity",
    "license": "LGPL-3",
    "images": ["static/description/banner.png"],
    "author": "Comrex",
    "maintainer": "Comrex",
    "depends": ["web"],
    "data": [
        "security/ir.model.access.csv",
        "security/security.xml",
        "views/web_quick_shortcut_views.xml",
    ],
    "assets": {
        "web.assets_backend": [
            "web_quick_shortcuts/static/src/**/*",
        ],
    },
    "installable": True,
    "application": False,
}