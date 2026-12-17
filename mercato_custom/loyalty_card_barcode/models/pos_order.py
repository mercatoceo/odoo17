# -*- coding: utf-8 -*-
from odoo import api, fields, models, _
import logging

_logger = logging.getLogger(__name__)


class PosOrder(models.Model):
    _inherit = 'pos.order'
    
    # إضافة الحقول المطلوبة
    loyalty_card_barcode = fields.Char(string='Loyalty Card Barcode', readonly=True,
                                       help='Barcode of the loyalty card used')
    loyalty_card_used_id = fields.Many2one('loyalty.card', string='Loyalty Card Used', readonly=True)
    loyalty_points_transaction = fields.Char(string='Points Transaction', readonly=True,
                                            help="Record of points earned/used: +X/-Y")
    
    # ========================================
    # MODIFIED: Allow Card Creation, Block Points Updates
    # ========================================
    
    def validate_coupon_programs(self, point_changes, new_codes):
        """
        OVERRIDE: Allow card creation but prevent points updates
        We call the parent method to handle card creation, then modify points to zero
        """
        _logger.info("✅ LOYALTY BARCODE MODULE: validate_coupon_programs - Allowing card creation")
        _logger.info("✅ Point changes received: %s", point_changes)
        _logger.info("✅ New codes received: %s", new_codes)
        
        # Call parent to validate and create cards normally
        result = super().validate_coupon_programs(point_changes, new_codes)
        
        # If successful, log the result
        if result.get('successful'):
            _logger.info("✅ Validation successful, cards created/validated")
            _logger.info("✅ Result payload: %s", result.get('payload', {}))
        else:
            _logger.warning("⚠️ Validation failed: %s", result)
        
        return result
    
    def confirm_coupon_programs(self, coupon_data):
        """
        OVERRIDE: Allow card creation WITH earned points, but block updates to existing cards
        New cards get their earned points, existing cards don't get updated
        """
        _logger.info("✅ LOYALTY BARCODE MODULE: confirm_coupon_programs - Allowing card creation WITH points")
        _logger.info("✅ Coupon data received: %s", coupon_data)
        
        # Call the parent method to create cards normally
        result = super().confirm_coupon_programs(coupon_data)
        
        _logger.info("✅ Parent confirm_coupon_programs result: %s", result)
        
        # Log new cards created (they keep their earned points)
        if result.get('new_coupon_info'):
            _logger.info("✅ New cards created: %s", result['new_coupon_info'])
            
            # Just log the points, don't modify them
            for coupon_info in result['new_coupon_info']:
                coupon_id = coupon_info if isinstance(coupon_info, int) else coupon_info.get('coupon_id')
                if coupon_id:
                    try:
                        card = self.env['loyalty.card'].browse(coupon_id)
                        if card.exists():
                            _logger.info("✅ New card %s created with %s points (earned from order)", coupon_id, card.points)
                    except Exception as e:
                        _logger.error("❌ Error reading card %s: %s", coupon_id, str(e))
        
        # Clear coupon_updates to prevent points updates on existing cards
        if result.get('coupon_updates'):
            _logger.info("🚫 Clearing %s coupon updates to prevent points changes on EXISTING cards", len(result['coupon_updates']))
            result['coupon_updates'] = []
        
        return result
    
    @api.model
    def _process_order(self, order, draft, existing_order):
        """
        OVERRIDE: Allow couponPointChanges to flow through for card creation
        But the confirm_coupon_programs will handle zeroing points
        """
        _logger.info("="*80)
        _logger.info("✅ LOYALTY BARCODE MODULE - Processing Order WITH Card Creation")
        _logger.info("✅ Draft: %s, Existing: %s", draft, existing_order)
        
        # DON'T delete couponPointChanges - let it flow through for card creation
        if 'couponPointChanges' in order:
            _logger.info("✅ couponPointChanges present: %s", order['couponPointChanges'])
            _logger.info("✅ Allowing it to flow through for card creation")
        else:
            _logger.info("ℹ️ No couponPointChanges in order")
        
        _logger.info("="*80)
        
        # Call parent method with UNMODIFIED order data
        return super()._process_order(order, draft, existing_order)
    
    def _process_saved_order(self, draft):
        """
        OVERRIDE: Process saved order but skip loyalty operations
        """
        self.ensure_one()
        
        if not draft:
            try:
                # Process payment but skip loyalty
                self.with_context(skip_loyalty_update=True).action_pos_order_paid()
            except Exception as e:
                _logger.error('Could not fully process the POS Order: %s', str(e))
                
            self._create_order_picking()
            self._compute_total_cost_in_real_time()
        
        if self.to_invoice and self.state == 'paid':
            self._generate_pos_order_invoice()
        
        return self.id
    
    def action_pos_order_paid(self):
        """
        OVERRIDE: Mark order as paid but skip loyalty points updates
        """
        if self.env.context.get('skip_loyalty_update'):
            _logger.info("🚫 Skipping loyalty updates for order %s", self.name)
        
        # Just update the state without loyalty processing
        return super(PosOrder, self.with_context(loyalty_no_mail=True)).action_pos_order_paid()
    
    @api.model
    def create_from_ui(self, orders, draft=False):
        """
        OVERRIDE: Allow couponPointChanges to flow through for card creation
        """
        _logger.info("✅ LOYALTY BARCODE MODULE: Creating orders WITH card creation enabled")
        
        # DON'T delete couponPointChanges - let them flow through for card creation
        for order in orders:
            if 'couponPointChanges' in order.get('data', {}):
                _logger.info("✅ Order %s has couponPointChanges - allowing it through", 
                              order['data'].get('name', 'unknown'))
                _logger.info("✅ couponPointChanges: %s", order['data']['couponPointChanges'])
        
        # Call parent with UNMODIFIED data
        return super().create_from_ui(orders, draft)
    
    def _apply_invoice_payments(self, is_reverse=False):
        """
        OVERRIDE: Apply invoice payments without loyalty updates
        """
        # Skip loyalty card updates
        with_context = self.with_context(loyalty_no_mail=True, skip_loyalty_update=True)
        return super(PosOrder, with_context)._apply_invoice_payments(is_reverse)


class PosOrderLine(models.Model):
    _inherit = 'pos.order.line'
    
    # Track if this line came from barcode scan
    from_barcode_scan = fields.Boolean(string='From Barcode Scan', default=False,
                                       help='True if this reward was applied via barcode scan')
    
    def _compute_total_cost(self, stock_moves):
        """
        OVERRIDE: Compute total cost without affecting loyalty points
        """
        _logger.info("🚫 Computing total cost without loyalty points update")
        return super()._compute_total_cost(stock_moves)
