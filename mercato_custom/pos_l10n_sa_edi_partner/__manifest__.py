# -*- coding: utf-8 -*-
{
    'name': 'POS Saudi EDI Partner Fields',
    'version': '17.0.1.0.3',
    'category': 'Point of Sale',
    'summary': 'Add Building Number and Plot Identification fields to Customer edit screen in POS',
    'description': """
        This module adds Saudi EDI Building Number (l10n_sa_edi_building_number) 
        and Plot Identification (l10n_sa_edi_plot_identification) fields to the 
        POS Customer creation/edit screen.
    """,
    'author': 'Ahmed Emara',
    'depends': [
        'point_of_sale',
        'l10n_sa_edi',
        'account_edi',
    ],
    'data': [
        'data/cron.xml',
        'data/cron_account_move_send.xml',
    ],
    'assets': {
        'point_of_sale._assets_pos': [
            'pos_l10n_sa_edi_partner/static/src/js/partner_editor.js',
            'pos_l10n_sa_edi_partner/static/src/js/payment_screen.js',
            'pos_l10n_sa_edi_partner/static/src/xml/partner_editor.xml',
        ],
    },
    'installable': True,
    'application': False,
    'license': 'LGPL-3',
}
