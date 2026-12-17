# -*- coding: utf-8 -*-
# Part of BrowseInfo. See LICENSE file for full copyright and licensing details.
{
    'name': 'Hide POS Cash Control',
    'version': '17.0.0.3',
    'category': 'Point of Sale',
    'summary': 'Point of sale hide opening cash control pos hide closing cash control pos restrict opening cash control pos cash control restrictions hide pos cash control pos hide cash control restrict pos cash control hide opening cash control pos restrict cash control',
    'description': """
       
       POS Hide Cash Odoo App helps users to restrict opening cash control and closing control in POS. User can enable or disable opening closing cash control from POS configuration. When user hide or restrict opening closing cash control, They will directly enter in POS session and exit from POS session without any cash control restrictions.
    
    """,
    'author': 'BrowseInfo',
    "price": 25,
    "currency": 'EUR',
    'website': 'https://www.browseinfo.com/demo-request?app=bi_pos_hide_cash_control&version=17&edition=Community',
    'depends': ['base', 'point_of_sale'],
    'data': [
        'views/pos_config_view.xml',
        'data/ir_config_parameter.xml',
    ],
    'assets': {
        'point_of_sale._assets_pos': [
            'bi_pos_hide_cash_control/static/src/js/chrome.js',
            'bi_pos_hide_cash_control/static/src/js/header_button.js',
        ],
    },
    'license': 'OPL-1',
    'installable': True,
    'auto_install': False,
    'live_test_url': 'https://www.browseinfo.com/demo-request?app=bi_pos_hide_cash_control&version=17&edition=Community',
    "images": ['static/description/POS-Hide-Cash-Control-Banner.gif'],
}
