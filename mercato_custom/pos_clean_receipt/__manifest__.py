# -*- coding: utf-8 -*-
{
    'license': 'LGPL-3',
    'name': 'POS Clean Receipt',
    'version': '17.0.1.0.1',
    'category': 'Point of Sale',
    'summary': 'Fixes critical performance issues on report_pos_order + receipt cleanup',
    'depends': ['point_of_sale'],
    'data': [
        'security/ir.model.access.csv',
        'data/clean_receipt.xml',
    ],
    'installable': True,
    'auto_install': False,
}
