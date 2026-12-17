# -*- coding: utf-8 -*-
import logging
from odoo import models, api, fields

_logger = logging.getLogger(__name__)


class PosReceiptCleanupCron(models.Model):
    _name = 'pos.receipt.cleanup'
    _description = 'POS Receipt Attachment Batch Cleanup'

    @api.model
    def run_cleanup_batch(self):
        batch = 2000  # runs hourly (was every 2 minutes with 300)

        self.env.cr.execute("""
            DELETE FROM ir_attachment
            WHERE id IN (
                SELECT id
                FROM ir_attachment
                WHERE res_model = 'pos.order'
                AND name LIKE 'Receipt-%%'
                LIMIT %s
            )
        """, (batch,))

        deleted = self.env.cr.rowcount

        _logger.info(f"POS Receipt Cleanup (SQL): deleted {deleted}")
