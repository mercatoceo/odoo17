# -*- coding: utf-8 -*-
{
    'license': 'LGPL-3',
    'name': "Eco Pos Invoice Mandatory",
    'summary': "Eco Pos Invoice Mandatory",
    'description': """Eco Pos Invoice Mandatory""",
    'author': "Eco-Tech, Omar Amr",
    'website': "https://ecotech.com",
    'category': 'Products',
    'version': '17.0.1.1',
    'depends': ['point_of_sale'],
    'data':[
        'data/data.xml'
    ],
	'assets': {
        'point_of_sale._assets_pos': [
            "eco_pos_invoice_mandatory/static/src/js/payment.js",
        ]
    }
}