# -*- coding: utf-8 -*-
{
    'license': 'LGPL-3',
    'name': 'POS Report Optimizer',
    'version': '17.0.1.0.0',
    'category': 'Point of Sale',
    'summary': 'Fixes critical performance issues on report_pos_order VIEW',
    'description': """
        Solves 3 critical problems:
        1. Adds missing indexes on pos_order_line, pos_order, product_template
        2. Replaces slow VIEW with Materialized View + auto-refresh on session close
        3. Forces date filter on POS reports to prevent full-table scans
    """,
    'author': 'Performance Fix',
    'depends': ['point_of_sale'],
    'data': [
        'security/ir.model.access.csv',
    ],
    'installable': True,
    'auto_install': False,
    'application': False,
}
