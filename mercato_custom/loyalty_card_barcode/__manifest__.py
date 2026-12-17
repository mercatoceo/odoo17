# -*- coding: utf-8 -*-
{
    'name': 'Loyalty Card Barcode',
    'version': '17.0.1.1.0',
    'category': 'Sales/Loyalty',
    'summary': 'Auto-generate barcodes for loyalty cards',
    'description': """
        Loyalty Card Barcode Module
        ===========================
        This module automatically generates a unique barcode for each loyalty card.

        Features:
        - Auto-generate barcode when creating loyalty cards
        - Display barcode in card form view
        - Barcode widget for better visualization
        - Unique barcode sequence
        - Support for scanning in POS
    """,
    'author': 'Your Company',
    'website': 'https://yourcompany.com',
    'depends': [
        'loyalty',
        'pos_loyalty',
        'point_of_sale',
        'web',
    ],
    'data': [
        # 'security/ir.model.access.csv',
        'data/ir_sequence.xml',
        'views/loyalty_card_views.xml',
    ],
    'assets': {
        'web.assets_backend': [
            'loyalty_card_barcode/static/src/css/barcode_style.css',
            'loyalty_card_barcode/static/src/js/barcode_widget.js',
            'loyalty_card_barcode/static/src/js/barcode_field.js',
            'loyalty_card_barcode/static/src/xml/barcode_widget.xml',
        ],
        'point_of_sale._assets_pos': [
            # Disable points updates first
            'loyalty_card_barcode/static/src/overrides/disable_points_update.js',
            # Load models first
            'loyalty_card_barcode/static/src/overrides/models/order.js',
            'loyalty_card_barcode/static/src/overrides/models/pos_store.js',
            # Then components
            'loyalty_card_barcode/static/src/overrides/components/points_to_use/points_to_use.js',
            'loyalty_card_barcode/static/src/overrides/components/points_to_use/points_to_use.xml',
            'loyalty_card_barcode/static/src/overrides/components/points_to_use/points_to_use.css',
            'loyalty_card_barcode/static/src/overrides/components/product_screen/product_screen.js',
            'loyalty_card_barcode/static/src/overrides/components/product_screen/product_screen.xml',
            'loyalty_card_barcode/static/src/overrides/components/product_screen/product_screen.css',
            'loyalty_card_barcode/static/src/overrides/components/product_screen/product_screen_points.xml',
            'loyalty_card_barcode/static/src/overrides/components/promo_code_button/promo_code_button.js',
            'loyalty_card_barcode/static/src/overrides/components/promo_code_button/promo_code_button.xml',
            'loyalty_card_barcode/static/src/overrides/components/reward_button/reward_button.js',
            'loyalty_card_barcode/static/src/overrides/components/reward_button/reward_button.xml',
            # Payment screen override for calculateOdooPoints
            'loyalty_card_barcode/static/src/overrides/components/payment_screen/payment_screen.js',
            # Load index last
            'loyalty_card_barcode/static/src/overrides/index.js',
        ],
    },
    'installable': True,
    'application': False,
    'auto_install': False,
    'license': 'LGPL-3',
}