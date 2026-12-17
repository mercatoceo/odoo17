# -*- coding: utf-8 -*-
import logging

from odoo import models, fields, api

_logger = logging.getLogger(__name__)

class PosOrders(models.Model):
    _inherit = 'pos.order'

    pos_order_receipt_id = fields.Many2one("ir.attachment")

    # def action_save_reciept(self, name, ticket_image):
    #
    #     _logger.info("action_save_reciept")
    #     _logger.info(name)
    #     # _logger.info(name)
    #     """ Send receipt on whatsapp if whatsapp is enabled and partner has whatsapp number or number is provided."""
    #     self.ensure_one()
    #     filename = 'Receipt-' + name + '.jpg'
    #     _logger.info("filename")
    #     _logger.info(filename)
    #     _logger.info(self.ids[0])
    #
    #     receipt = self.env['ir.attachment'].create({
    #         'name': filename,
    #         'type': 'binary',
    #         'datas': ticket_image,
    #         'res_model': 'pos.order',
    #         'res_id': self.ids[0],
    #         'mimetype': 'image/jpeg',
    #     })
    #
    #     _logger.info("reciept created")
    #
    #     self.pos_order_receipt_id = receipt.id
