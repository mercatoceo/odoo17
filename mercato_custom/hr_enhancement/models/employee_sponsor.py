from odoo import fields, models, api, _


class EmployeeSponsor(models.Model):
    _name = 'employee.sponsor'
    _description = 'Employee Sponsor'

    name = fields.Char()
