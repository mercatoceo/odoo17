{
    "name": "Mercato POS Fix (refund search + customer save)",
    "version": "17.0.1.0.2",
    "summary": "Trigram index on receipt number, index on mobile, safe customer save in POS",
    "author": "Assr",
    "license": "LGPL-3",
    "depends": ["point_of_sale", "pos_mircato_enhancements", "pos_l10n_sa_edi_partner"],
    "assets": {
        "point_of_sale._assets_pos": [
            "mercato_pos_fix/static/src/js/*.js",
        ],
    },
    "installable": True,
}
