# -*- coding: utf-8 -*-
{
    'license': 'LGPL-3',
    'name': "Pos Loyalty Fix Future Order Issue",
    'summary': "Pos Loyalty Fix Future Order Issue With Loyalty Cards program type",
    'description': """Pos Loyalty Fix Next Order Issue by Adding the partner Automatically & Make Loyalty Cards with future order is nominative""",
    'author': "Omar Amr , Eco-tech Team",
    'website': "https://www.ecotechq8.com",
    # Categories can be used to filter modules in modules listing
    # Check https://github.com/odoo/odoo/blob/15.0/odoo/addons/base/data/ir_module_category_data.xml
    # for the full list
    'category': 'Sales/Point Of Sale',
    'version': '17.0',
    # any module necessary for this one to work correctly
    'depends': ['pos_loyalty'],
    'data':[
        'views/loyalty_program.xml'
    ]
}

