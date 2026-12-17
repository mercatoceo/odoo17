# -*- coding: utf-8 -*-
import time
from odoo import models, fields, api, _
from odoo.exceptions import UserError


class WizardStockInternalTransfer(models.TransientModel):
    _name = 'wizard.stock.internal.transfer'
    _description = 'Wizard Stock Internal Transfer'

    transfer_id = fields.Many2one('stock.internal.transfer', string="Transfer")
    item_ids = fields.One2many('stock.internal.transfer.items', 'transfer_id', string="Items")

    @api.model
    def default_get(self, fields):
        res = super(WizardStockInternalTransfer, self).default_get(fields)

        transfer_ids = self._context.get('active_ids', [])
        active_model = self._context.get('active_model')

        if not transfer_ids or len(transfer_ids) != 1:
            return res

        assert active_model == 'stock.internal.transfer', 'Bad context propagation'

        transfer = self.env['stock.internal.transfer'].browse(transfer_ids[0])
        company = self.env.user.company_id

        if not company.transit_location_id:
            raise UserError(_("Please setup your stock transit location in Setting - Internal Transfer Configuration"))

        if transfer.state == 'draft':
            source_location_id = transfer.source_warehouse_id.lot_stock_id.id
            dest_location_id = company.transit_location_id.id
        else:
            source_location_id = company.transit_location_id.id
            dest_location_id = transfer.dest_warehouse_id.lot_stock_id.id

        items = []
        for line in transfer.line_ids:
            if line.product_id:
                items.append({
                    'product_id': line.product_id.id,
                    'product_uom_id': line.product_uom_id.id,
                    'product_qty': line.product_qty,
                    'source_location_id': source_location_id,
                    'dest_location_id': dest_location_id
                })

        res.update(item_ids=items)
        return res

    def button_confirm(self):
        picking_obj = self.env['stock.picking']
        move_obj = self.env['stock.move']
        type_obj = self.env['stock.picking.type']

        transfer = self.env['stock.internal.transfer'].browse(self._context.get('active_ids')[0])
        company = self.env.user.company_id

        for tf in self:

            # ==========================
            # SEND FROM SOURCE
            # ==========================
            if transfer.state == 'draft':

                if self.env.user not in transfer.source_warehouse_id.user_ids:
                    raise UserError(_('You are not authorized to send products!'))

                backorders = []

                for line in tf.item_ids:
                    for trans in transfer.line_ids:
                        if line.product_id.id == trans.product_id.id:
                            if line.product_qty < trans.product_qty:
                                backorders.append({
                                    'product_id': line.product_id.id,
                                    'product_qty': trans.product_qty - line.product_qty,
                                    'product_uom_id': line.product_uom_id.id,
                                    'state': 'draft',
                                })

                                trans.product_qty = line.product_qty

                # 🔥 FIX HERE
                if backorders:
                    create_id = self.env['stock.internal.transfer'].create({
                        'date': fields.Datetime.now(),
                        'c_source_location_id': transfer.c_source_location_id.id,
                        'c_dest_location_id': transfer.c_dest_location_id.id,
                        'backorder_id': transfer.id,
                        'state': 'draft',
                    })

                    for backorder in backorders:
                        backorder['internal_transfer_id'] = create_id.id
                        self.env['stock.internal.transfer.line'].create(backorder)

                picking_type = type_obj.search([
                    ('default_location_src_id', '=', transfer.source_warehouse_id.lot_stock_id.id),
                    ('code', '=', 'outgoing')
                ], limit=1)

                if not picking_type:
                    raise UserError(_('Unable to find source location picking type'))

                picking = picking_obj.create({
                    'picking_type_id': picking_type.id,
                    'transfer_id': transfer.id,
                    'location_id': transfer.source_warehouse_id.lot_stock_id.id,
                    'location_dest_id': company.transit_location_id.id,
                    'company_id': picking_type.company_id.id,
                })

                for line in tf.item_ids:
                    move_obj.create({
                        'name': 'Stock Internal Transfer',
                        'product_id': line.product_id.id,
                        'product_uom': line.product_uom_id.id,
                        'product_uom_qty': line.product_qty,
                        'location_id': line.source_location_id.id,
                        'location_dest_id': line.dest_location_id.id,
                        'picking_id': picking.id,
                        'company_id': picking_type.company_id.id,
                    })

                picking.action_confirm()
                picking.action_assign()
                transfer.state = 'send'

            # ==========================
            # RECEIVE AT DESTINATION
            # ==========================
            elif transfer.state == 'send':

                if self.env.user not in transfer.dest_warehouse_id.user_ids:
                    raise UserError(_('You are not authorized to receive products!'))

                backorders = []

                for line in tf.item_ids:
                    for trans in transfer.line_ids:
                        if line.product_id.id == trans.product_id.id:
                            if line.product_qty < trans.product_qty:
                                backorders.append({
                                    'product_id': line.product_id.id,
                                    'product_qty': trans.product_qty - line.product_qty,
                                    'product_uom_id': line.product_uom_id.id,
                                    'state': 'draft',
                                })

                # 🔥 FIX HERE
                if backorders:
                    create_id = self.env['stock.internal.transfer'].create({
                        'date': fields.Datetime.now(),
                        'c_source_location_id': transfer.c_source_location_id.id,
                        'c_dest_location_id': transfer.c_dest_location_id.id,
                        'backorder_id': transfer.id,
                        'state': 'send',
                    })

                    for backorder in backorders:
                        backorder['internal_transfer_id'] = create_id.id
                        self.env['stock.internal.transfer.line'].create(backorder)

                picking_type = type_obj.search([
                    ('default_location_dest_id', '=', transfer.dest_warehouse_id.lot_stock_id.id),
                    ('code', '=', 'incoming')
                ], limit=1)

                if not picking_type:
                    raise UserError(_('Unable to find destination picking type'))

                if not transfer.picking_ids or transfer.picking_ids[0].state != 'done':
                    raise UserError(_('Please validate sent stock picking first'))

                picking = picking_obj.create({
                    'picking_type_id': picking_type.id,
                    'transfer_id': transfer.id,
                    'location_id': company.transit_location_id.id,
                    'location_dest_id': transfer.dest_warehouse_id.lot_stock_id.id,
                    'company_id': picking_type.company_id.id,
                })

                for line in tf.item_ids:
                    move_obj.create({
                        'name': 'Stock Internal Transfer',
                        'product_id': line.product_id.id,
                        'product_uom': line.product_uom_id.id,
                        'product_uom_qty': line.product_qty,
                        'location_id': line.source_location_id.id,
                        'location_dest_id': line.dest_location_id.id,
                        'picking_id': picking.id,
                        'company_id': picking_type.company_id.id,
                    })

                picking.action_confirm()
                picking.action_assign()
                transfer.state = 'done'

        return True


class StockInternalTransferItems(models.TransientModel):
    _name = "stock.internal.transfer.items"
    _description = 'Stock Internal Transfer Items'

    transfer_id = fields.Many2one('wizard.stock.internal.transfer')
    product_id = fields.Many2one('product.product')
    product_qty = fields.Float()
    product_uom_id = fields.Many2one('uom.uom')
    source_location_id = fields.Many2one('stock.location')
    transit_location_id = fields.Many2one('stock.location')
    dest_location_id = fields.Many2one('stock.location')

    @api.onchange('product_id')
    def product_id_change(self):
        if self.product_id:
            self.product_uom_id = self.product_id.uom_id.id
