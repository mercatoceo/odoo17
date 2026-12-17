# -*- coding: utf-8 -*-

import logging
from odoo import fields, models
from odoo.exceptions import UserError

_logger = logging.getLogger(__name__)


class StockPicking(models.Model):
    _inherit = "stock.picking"

    def do_internal_transfer_details(self):
        context = dict(self._context or {})
        picking = [picking]
        context.update({
            'active_model': self._name,
            'active_ids': picking,
            'active_id': len(picking) and picking[0] or False
        })

        return True

    transfer_id = fields.Many2one('stock.internal.transfer', 'Transfer')

    def unlink(self):
        for picking in self:
            if picking.transfer_id.id:
                raise UserError("You cannot delete this Transfer as it's related to internal transfer cycle")
        return super(StockPicking, self).unlink()

    def button_validate(self):
        res = super().button_validate()

        for picking in self:
            if (
                    picking.state == 'done'
                    and picking.transfer_id
                    and picking.picking_type_id.code == 'incoming'
            ):
                picking.transfer_id._update_destination_cost()

        return res


class StockMove(models.Model):
    _inherit = "stock.move"

    analytic_account_id = fields.Many2one('account.analytic.account', 'Analytic Account')


class StockWarehouse(models.Model):
    _inherit = "stock.warehouse"

    user_ids = fields.Many2many('res.users', 'company_user_rel', 'company_id', 'user_id', 'Owner user')
