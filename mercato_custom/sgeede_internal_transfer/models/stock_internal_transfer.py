# -*- coding: utf-8 -*-
import time
import logging
from odoo import fields, models, api
from odoo.tools.float_utils import float_is_zero
from odoo.tools.float_utils import float_round

_logger = logging.getLogger(__name__)


class StockInternalTransfer(models.Model):
    _name = 'stock.internal.transfer'
    _description = 'Stock Internal Transfer'
    _inherit = 'mail.thread'

    def action_cancel(self):
        self.write({'state': 'cancel'})
        return True

    def action_draft(self):
        self.write({'state': 'draft'})
        return True

    def action_send(self):
        self.write({'state': 'send'})
        return True

    def action_receive(self):
        self.write({'state': 'done'})
        return True

    def do_enter_wizard(self):
        self.ensure_one()

        ctx = {
            'active_model': self._name,
            'active_id': self.id,
            'active_ids': [self.id],
        }

        wizard = self.env['wizard.stock.internal.transfer'].with_context(ctx).create({
            'transfer_id': self.id
        })

        return {
            'type': 'ir.actions.act_window',
            'name': 'Internal Transfer',
            'res_model': 'wizard.stock.internal.transfer',
            'view_mode': 'form',
            'res_id': wizard.id,
            'target': 'new',
            'context': ctx,
        }

    name = fields.Char(string='Reference',
                       default=lambda self: self.env['ir.sequence'].next_by_code('stock.internal.transfer') or '')
    date = fields.Datetime(string='Date',
                           default=lambda self: time.strftime('%Y-%m-%d %H:%M:%S'))
    source_warehouse_id = fields.Many2one(comodel_name='stock.warehouse', string="Source Warehouse")
    c_source_location_id = fields.Many2one(comodel_name='stock.location', string="Source Location")

    @api.onchange("source_warehouse_id")
    def onchange_source_warehouse(self):
        for rec in self:
            rec.c_source_location_id = rec.source_warehouse_id.lot_stock_id.id

    dest_warehouse_id = fields.Many2one(comodel_name='stock.warehouse', string="Destination Warehouse")

    c_dest_location_id = fields.Many2one(comodel_name='stock.location', string="Destination Location")

    @api.onchange("dest_warehouse_id")
    def onchange_dest_warehouse(self):
        for rec in self:
            rec.c_dest_location_id = rec.dest_warehouse_id.lot_stock_id.id

    state = fields.Selection([('cancel', 'Cancel'), ('draft', 'Draft'), ('send', 'Send'), ('done', 'Done')],
                             string="Status", default="draft")
    line_ids = fields.One2many(comodel_name='stock.internal.transfer.line', inverse_name='internal_transfer_id',
                               string="Stock Internal Transfer Line")
    picking_ids = fields.One2many('stock.picking', 'transfer_id', string="Picking")
    backorder_id = fields.Many2one('stock.internal.transfer', 'Backorder')

    def _update_destination_cost(self):
        for transfer in self:
            source_company = transfer.source_warehouse_id.company_id
            dest_company = transfer.dest_warehouse_id.company_id

            if not source_company or not dest_company or source_company == dest_company:
                continue

            for line in transfer.line_ids:
                product = line.product_id
                if not product:
                    continue

                source_cost = product.with_company(source_company).standard_price or 0.0
                product.with_company(dest_company).sudo().write({
                    'standard_price': source_cost
                })

    def action_print_internal_transfer(self):
        self.ensure_one()
        return self.env.ref('sgeede_internal_transfer.action_report_stock_internal_transfer').report_action(self)


class StockInternalTransferLine(models.Model):
    _name = 'stock.internal.transfer.line'
    _description = 'Stock Internal Transfer Line'
    _inherit = 'mail.thread'

    internal_transfer_id = fields.Many2one('stock.internal.transfer', string="Transfer", ondelete='cascade')
    transfer_id = fields.Many2one('stock.internal.transfer', string="Transfer")
    name = fields.Char(string="Reference")

    product_id = fields.Many2one('product.product', string="Product")
    product_qty = fields.Float(string="Quantity", default=1)
    product_uom_id = fields.Many2one('uom.uom', string="Unit of Measure")

    product_default_code = fields.Char(string="Barcode", related='product_id.barcode', readonly=True)
    sale_price = fields.Float(string="Sales Price", digits='Product Price', related='product_id.list_price',
                              readonly=True)

    state = fields.Selection(
        [('cancel', 'Cancel'), ('draft', 'Draft'), ('send', 'Send'), ('done', 'Done')],
        string="Status", default="draft"
    )

    @api.onchange('product_id')
    def _onchange_product_id(self):
        for line in self:
            if not line.product_id:
                line.product_uom_id = False
                continue

            line.product_uom_id = line.product_id.uom_id.id
