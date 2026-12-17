# -*- coding: utf-8 -*-
from odoo import api, fields, models, _
import logging

_logger = logging.getLogger(__name__)


class PosSession(models.Model):
    _inherit = 'pos.session'
    
    # ========================================
    # OVERRIDE: Disable Points Updates at Session Level
    # ========================================
    
    def _process_order(self, order, draft, existing_order):
        """
        OVERRIDE: Process orders without updating loyalty points
        """
        _logger.warning("🚫 LOYALTY BARCODE MODULE: Session._process_order - Points updates DISABLED")
        
        # Remove any points changes data
        if 'couponPointChanges' in order:
            _logger.warning("🚫 Removing couponPointChanges from session processing")
            del order['couponPointChanges']
        
        # Process with disabled loyalty
        with_context = self.with_context(
            loyalty_no_mail=True,
            skip_loyalty_update=True,
            no_points_update=True
        )
        
        return super(PosSession, with_context)._process_order(order, draft, existing_order)
    
    def action_pos_session_open(self):
        """
        OVERRIDE: Open session with loyalty updates disabled warning
        """
        _logger.warning("🚫 LOYALTY BARCODE MODULE: Opening session with DISABLED points updates")
        _logger.warning("🚫 This session will NOT update loyalty card points!")
        
        return super().action_pos_session_open()
    
    def action_pos_session_closing_control(self):
        """
        OVERRIDE: Close session without final loyalty points reconciliation
        """
        _logger.warning("🚫 LOYALTY BARCODE MODULE: Closing session without points reconciliation")
        
        # Skip loyalty operations during closing
        with_context = self.with_context(
            skip_loyalty_update=True,
            no_points_update=True
        )
        
        return super(PosSession, with_context).action_pos_session_closing_control()
    
    def _accumulate_amounts(self, data):
        """
        OVERRIDE: Accumulate amounts without loyalty considerations
        """
        _logger.info("🚫 Accumulating amounts without loyalty points")
        
        # Call parent but ensure no loyalty updates
        with_context = self.with_context(skip_loyalty_update=True)
        return super(PosSession, with_context)._accumulate_amounts(data)
    
    def _create_picking_at_end_of_session(self):
        """
        OVERRIDE: Create pickings without affecting loyalty points
        """
        _logger.info("🚫 Creating session pickings without loyalty updates")
        
        # Ensure no loyalty side effects
        with_context = self.with_context(
            skip_loyalty_update=True,
            loyalty_no_mail=True
        )
        
        return super(PosSession, with_context)._create_picking_at_end_of_session()
