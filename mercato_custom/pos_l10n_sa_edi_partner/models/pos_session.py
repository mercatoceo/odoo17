# -*- coding: utf-8 -*-
from odoo import models


class PosSession(models.Model):
    _inherit = 'pos.session'

    def _loader_params_res_partner(self):
        vals = super()._loader_params_res_partner()
        fields_to_add = ['l10n_sa_edi_building_number', 'l10n_sa_edi_plot_identification']
        for field in fields_to_add:
            if field not in vals['search_params']['fields']:
                vals['search_params']['fields'].append(field)
        return vals
