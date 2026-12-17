from odoo import fields, models, api, _


class ContractProbationPeriod(models.Model):
    _name = 'contract.probation.period'
    _description = 'Contract Probation Period'

    name = fields.Char(string='Probation Period', required=True)
