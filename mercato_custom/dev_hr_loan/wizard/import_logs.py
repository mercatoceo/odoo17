# -*- coding: utf-8 -*-

from odoo import api, fields, models, _


class import_logs(models.TransientModel):
    _name = "import.logs"
    _description = 'Import Logs'

    name = fields.Text(string='Logs')
