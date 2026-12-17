# -*- coding: utf-8 -*-
from odoo import api, fields, models, _
import re
import random
import string
import logging

_logger = logging.getLogger(__name__)


class LoyaltyCard(models.Model):
    _inherit = 'loyalty.card'

    barcode = fields.Char(
        string='Barcode',
        copy=False,
        readonly=True,
        index=True,
        help="Unique barcode for scanning this loyalty card"
    )

    barcode_display = fields.Char(
        string='Barcode Display',
        compute='_compute_barcode_display',
        help="Formatted barcode for display"
    )
    
    # ========================================
    # OVERRIDE: Disable ALL Points Updates
    # ========================================
    
    def write(self, vals):
        """
        OVERRIDE: Prevent any points updates UNLESS special permission flag is present
        Special case: If card was just created with 0 points and this is first update, allow it
        """
        if 'points' in vals:
            # Check for special permission flag in context
            allow_update = self.env.context.get('loyalty_barcode_allow_points_update', False)
            
            # Check if this is a new card (created with 0 points) getting its first points
            is_new_card_first_update = (self.points == 0 and vals.get('points', 0) > 0)
            
            if not allow_update and not is_new_card_first_update:
                # BLOCK the update - no permission flag found
                old_points = self.points
                new_points = vals.get('points', 0)
                
                _logger.warning("🚫 LOYALTY BARCODE MODULE: BLOCKING points update")
                _logger.warning("🚫 Attempted to change points from %s to %s - DENIED", old_points, new_points)
                _logger.warning("🚫 No permission flag found in context")
                _logger.warning("🚫 Removing 'points' from vals to prevent update")
                
                # Remove points from values to prevent update
                del vals['points']
                
                # If no other fields to update, return True without calling super
                if not vals:
                    _logger.warning("🚫 No other fields to update, skipping write completely")
                    return True
            else:
                # ALLOW the update
                old_points = self.points
                new_points = vals.get('points', 0)
                
                if is_new_card_first_update:
                    _logger.info("✅ LOYALTY BARCODE MODULE: ALLOWING first points update for NEW card")
                    _logger.info("✅ New card getting initial points: %s to %s", old_points, new_points)
                else:
                    _logger.info("✅ LOYALTY BARCODE MODULE: ALLOWING points update")
                    _logger.info("✅ Permission flag found in context: loyalty_barcode_allow_points_update = True")
                
                _logger.info("✅ Updating points from %s to %s - APPROVED", old_points, new_points)
                _logger.info("✅ Card ID: %s", self.id)
        
        # Call parent for other fields (or approved points update)
        return super().write(vals)
    
    @api.model_create_multi
    def create(self, vals_list):
        """
        Override create to:
        1. Generate barcode automatically
        2. Allow earned points to be set (don't force to 0)
        """
        _logger.info("LoyaltyCardBarcode: Creating %d new loyalty cards", len(vals_list))
        
        for vals in vals_list:
            # Generate barcode if not provided
            if 'barcode' not in vals or not vals['barcode']:
                barcode = self._generate_unique_barcode()
                vals['barcode'] = barcode
                _logger.info("LoyaltyCardBarcode: Generated barcode: %s", barcode)
            
            # Log the points that will be set
            if 'points' in vals:
                _logger.info("✅ Creating new card with %s points (earned from order)", vals['points'])
        
        return super().create(vals_list)
    
    def _send_creation_communication(self, force_send=False):
        """
        OVERRIDE: Disable email sending for loyalty cards
        """
        _logger.info("🚫 Email sending disabled by loyalty_card_barcode module")
        return True
    
    def _send_points_reach_communication(self, points_changes):
        """
        OVERRIDE: Disable milestone emails
        """
        _logger.info("🚫 Points milestone emails disabled by loyalty_card_barcode module")
        return True



    def _generate_unique_barcode(self):
        """Generate a unique barcode for the loyalty card"""
        _logger.info("LoyaltyCardBarcode: Generating unique barcode")
        
        while True:
            # Get sequence
            sequence = self.env['ir.sequence'].next_by_code('loyalty.card.barcode')
            if not sequence:
                # Fallback: Generate random barcode if sequence not found
                # Format: LC + 10 random digits
                digits = ''.join(random.choices(string.digits, k=10))
                sequence = f"LC{digits}"
                _logger.warning("LoyaltyCardBarcode: No sequence found, using random: %s", sequence)

            # Check if barcode already exists
            if not self.search([('barcode', '=', sequence)], limit=1):
                _logger.info("LoyaltyCardBarcode: Unique barcode generated: %s", sequence)
                return sequence
            else:
                _logger.warning("LoyaltyCardBarcode: Barcode %s already exists, generating new one", sequence)

    @api.depends('barcode')
    def _compute_barcode_display(self):
        """Format barcode for better display (XXXX-XXXX-XXXX)"""
        for card in self:
            if card.barcode:
                # Remove any existing formatting
                clean_barcode = re.sub(r'[^A-Z0-9]', '', str(card.barcode).upper())

                # Format as XXXX-XXXX-XXXX for display
                if len(clean_barcode) >= 12:
                    card.barcode_display = f"{clean_barcode[0:4]}-{clean_barcode[4:8]}-{clean_barcode[8:12]}"
                else:
                    card.barcode_display = card.barcode
                
                _logger.debug("LoyaltyCardBarcode: Formatted barcode %s to %s", card.barcode, card.barcode_display)
            else:
                card.barcode_display = ''

    def regenerate_barcode(self):
        """Action to regenerate barcode for the card"""
        for card in self:
            old_barcode = card.barcode
            card.barcode = self._generate_unique_barcode()
            _logger.info("LoyaltyCardBarcode: Regenerated barcode for card %d: %s -> %s", 
                        card.id, old_barcode, card.barcode)
        return True

    @api.model
    def search_by_barcode(self, barcode):
        """Helper method to search card by barcode (used in POS)"""
        _logger.info("="*50)
        _logger.info("LoyaltyCardBarcode: [START] search_by_barcode")
        _logger.info("LoyaltyCardBarcode: Input barcode: %s", barcode)
        
        # Clean the barcode input
        clean_barcode = re.sub(r'[^A-Z0-9]', '', str(barcode).upper())
        _logger.debug("LoyaltyCardBarcode: Cleaned barcode: %s", clean_barcode)

        # Search for exact match
        card = self.search([('barcode', '=', barcode)], limit=1)
        if not card:
            # Try searching with cleaned barcode
            card = self.search([('barcode', '=', clean_barcode)], limit=1)
            
        if not card:
            # Try searching by code (fallback)
            card = self.search([('code', '=', barcode)], limit=1)

        if card:
            _logger.info("LoyaltyCardBarcode: Card found: %d - %s", card.id, card.code)
            _logger.info("LoyaltyCardBarcode: Card points: %s", card.points)
            _logger.info("LoyaltyCardBarcode: Card partner: %s", card.partner_id.name if card.partner_id else 'No partner')
            _logger.info("LoyaltyCardBarcode: Card program: %s", card.program_id.name)
            
            # Ensure program is active
            if not card.program_id.active:
                _logger.warning("LoyaltyCardBarcode: Card program is inactive")
                return {
                    'success': False, 
                    'message': _('This loyalty program is currently inactive')
                }
            
            # Check expiration
            if card.expiration_date and card.expiration_date < fields.Date.today():
                _logger.warning("LoyaltyCardBarcode: Card has expired")
                return {
                    'success': False,
                    'message': _('This loyalty card has expired')
                }
            
            # Get reward information for points value calculation
            rewards_info = []
            if card.program_id.reward_ids:
                for reward in card.program_id.reward_ids:
                    rewards_info.append({
                        'id': reward.id,
                        'description': reward.description,
                        'required_points': reward.required_points,
                        'discount_mode': reward.discount_mode,
                        'discount': reward.discount,
                        'discount_applicability': reward.discount_applicability,
                    })
            
            result = {
                'success': True,
                'card_id': card.id,
                'code': card.code,
                'barcode': card.barcode,
                'partner_id': card.partner_id.id if card.partner_id else False,
                'partner_name': card.partner_id.name if card.partner_id else '',
                'program_id': card.program_id.id,
                'program_name': card.program_id.name,
                'program_type': card.program_id.program_type,
                'points': card.points,
                'points_display': card.points_display,
                'expiration_date': card.expiration_date.strftime('%Y-%m-%d') if card.expiration_date else False,
                'rewards': rewards_info,  # Include rewards information
                'point_value': 0.1,  # Default point value - can be customized
            }
            
            _logger.info("LoyaltyCardBarcode: Returning card data with rewards info")
            _logger.info("LoyaltyCardBarcode: Result points value: %s", result['points'])
            _logger.info("LoyaltyCardBarcode: Result complete: %s", result)
            _logger.info("="*50)
            return result
        else:
            _logger.warning("LoyaltyCardBarcode: Card not found for barcode: %s", barcode)
            return {
                'success': False, 
                'message': _('No loyalty card found with barcode: %s') % barcode
            }

    # REMOVED: apply_points_usage method - No direct points modification allowed
    
    @api.model
    def get_cards_by_partner(self, partner_id):
        """Get all loyalty cards for a specific partner"""
        _logger.info("LoyaltyCardBarcode: Getting cards for partner: %d", partner_id)
        
        cards = self.search([('partner_id', '=', partner_id)])
        
        result = []
        for card in cards:
            result.append({
                'id': card.id,
                'code': card.code,
                'barcode': card.barcode,
                'program_name': card.program_id.name,
                'points': card.points,
                'expiration_date': card.expiration_date.strftime('%Y-%m-%d') if card.expiration_date else False,
            })
        
        _logger.info("LoyaltyCardBarcode: Found %d cards for partner", len(result))
        return result

    def action_print_barcode(self):
        """Action to print barcode label"""
        self.ensure_one()
        _logger.info("LoyaltyCardBarcode: Printing barcode for card: %d", self.id)
        
        # This would trigger a report to print the barcode
        # You can implement a custom report for barcode printing
        return {
            'type': 'ir.actions.report',
            'report_name': 'loyalty_card_barcode.report_barcode_label',
            'report_type': 'qweb-pdf',
            'data': None,
            'context': self.env.context,
            'res_ids': self.ids,
        }
