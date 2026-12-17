# -*- coding: utf-8 -*-
from odoo import api, fields, models, _
import logging

_logger = logging.getLogger(__name__)


class PosPayment(models.Model):
    _inherit = 'pos.payment'
    
    def _create_payment_moves(self, is_reverse=False):
        """
        OVERRIDE: Create payment moves without loyalty updates
        """
        _logger.info("🚫 LOYALTY BARCODE MODULE: Creating payment moves without points updates")
        
        # Ensure loyalty updates are disabled
        with_context = self.with_context(
            skip_loyalty_update=True,
            loyalty_no_mail=True,
            no_points_update=True
        )
        
        return super(PosPayment, with_context)._create_payment_moves(is_reverse)


class AccountMove(models.Model):
    _inherit = 'account.move'
    
    def _post(self, soft=True):
        """
        OVERRIDE: Post accounting moves without triggering loyalty updates
        """
        # Check if this is related to a POS order
        if self.env.context.get('pos_order_id') or self.pos_order_ids:
            _logger.info("🚫 Posting POS-related move without loyalty updates")
            
            # Add context to skip loyalty
            self = self.with_context(
                skip_loyalty_update=True,
                loyalty_no_mail=True
            )
        
        return super()._post(soft)
