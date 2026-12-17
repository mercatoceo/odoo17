# -*- coding: utf-8 -*-
{
    'license': 'LGPL-3',
    'name': "ECO whatsapp pos Chatbot integration",

    'summary': "ECO whatsapp pos Chatbot integration",

    'description': """
Long description of module's purpose
    """,

    'author': "Eco-Tech, Omar Amr",
    'website': "https://ecotech.com",

    # Categories can be used to filter modules in modules listing
    # Check https://github.com/odoo/odoo/blob/15.0/odoo/addons/base/data/ir_module_category_data.xml
    # for the full list
    'category': 'Products',
    'version': '17.0',

    # any module necessary for this one to work correctly
    'depends': ['pos_loyalty','whatsapp_pos'],

    # always loaded
    'data': [
        'security/ir.model.access.csv',
        'views/views.xml',
         'views/follow_up_wizard_view.xml',
    ],
}

