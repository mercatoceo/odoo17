# -*- coding: utf-8 -*-
{
    'license': 'LGPL-3',
    'name': "pos_openinig_readonly",

    'summary': "Make Opening balance in Pos readonly",
    'author': "Eco-Tech, Omar Amr",
    'website': "https://ecotech.com",

    'category': 'Products',
    'version': '17.0.1.1',

    # any module necessary for this one to work correctly
    'depends': ['point_of_sale'],
    'assets': {
        'point_of_sale._assets_pos': [
            'pos_opening_readonly/static/src/**/**',
        ]
    }
}

