# controllers/whatsapp_pos_api.py

import json
import logging
from odoo import http, fields
from odoo.http import request
from odoo.exceptions import ValidationError, UserError

_logger = logging.getLogger(__name__)

class WhatsAppPOSAPI(http.Controller):

    def _check_api_key(self):
        api_key_header = http.request.httprequest.headers.get('RASMI-API-KEY')
        expected_key = request.env['ir.config_parameter'].sudo().get_param('eco_pos_chatbot_wa_integration.rasmi_api_key')
        if not api_key_header or api_key_header != expected_key:
            return False
        return True

    
    def _validate_mobile_number(self, mobile):
        """Validate and format mobile number for WhatsApp"""
        if not mobile:
            raise ValidationError("Mobile number is required")
        
        # Remove spaces, dashes, and other non-numeric characters except +
        mobile = ''.join(filter(lambda x: x.isdigit() or x == '+', mobile))
        
        # Ensure it starts with country code
        if not mobile.startswith('+'):
            mobile = '+' + mobile
        
        return mobile
    
    @http.route('/api/whatsapp/latest_orders', type='json', auth='public', methods=['POST'], csrf=False)
    def send_latest_orders(self, **kwargs):
        """
        Send latest specific number POS orders to mobile number
        Expected payload: {'mobile': '+1234567890'}
        """
        try:
            if not self._check_api_key():
                return {'success': False, 'error': 'Unauthorized. Invalid API key.'}

            _logger.info("latest_orders api")
            data = dict()

            _logger.info(data)
            _logger.info(kwargs)

            mobile = data.get('mobile') or kwargs.get("mobile")
            
            if not mobile:
                return {'success': False, 'error': 'Mobile number is required'}
            
            mobile2 = self._validate_mobile_number(mobile)
            _logger.info(mobile)
            
            max_to_send =request.env['ir.config_parameter'].sudo().get_param('eco_pos_chatbot_wa_integration.max_to_send')
            _logger.info(max_to_send)
            _logger.info(type(max_to_send))


            # Get latest specific number of  POS orders

            partner = request.env['res.partner'].sudo().search([
                ('mobile_clean', 'in', [mobile,mobile2])
            ], limit=1)
            
            if not partner:
                # Search by mobile_clean if mobile not found
                partner = request.env['res.partner'].sudo().search([
                    ('mobile_clean', 'in', [mobile,mobile2])
                ], limit=1)
            _logger.info(partner.latest_orders_html)
            
            if not partner:
                return {'success': False, 'error': 'Customer not found with this mobile number'}

            
            template =request.env['ir.config_parameter'].sudo().get_param('eco_pos_chatbot_wa_integration.last_orders_template_id')
            _logger.info(type(template))

            whatsapp_composer = request.env['whatsapp.composer'].with_context({'active_ids': partner.ids,'active_model': 'res.partner'}).sudo().create(
                {
                    'phone': mobile,
                    'wa_template_id': int(template),
                    'res_model': 'res.partner',
                    'res_ids': f"{partner.ids}",
                }
            )


            _logger.info("composer created in send_latest_orders")
            _logger.info(whatsapp_composer)
            # _logger.info(whatsapp_composer)
            whatsapp_composer._send_whatsapp_template()
            _logger.info("composer template should have sent  in send_latest_orders")
            
                
        except Exception as e:
            raise e
            _logger.error(f"Latest orders API failed: {str(e)}")
            return {'success': False, 'error': str(e)}

    # @http.route('/api/whatsapp/send_receipt', type='json', auth='public', methods=['POST'], csrf=False)
    # def send_pos_receipt(self, **kwargs):
    #     """
    #     Send POS order receipt via WhatsApp
    #     Expected payload: {'order_number': 'Order/00001', 'mobile': '+1234567890'}
    #     """
    #     try:
    #         if not self._check_api_key():
    #             return {'success': False, 'error': 'Unauthorized. Invalid API key.'}
    #
    #
    #         data = dict()
    #         order_number = data.get('order_number') or kwargs.get("order_number")
    #         mobile = data.get('mobile') or kwargs.get("mobile")
    #         _logger.info("send_pos_receipt")
    #         _logger.info(mobile)
    #         _logger.info(order_number)
    #         _logger.info(data)
    #         _logger.info(kwargs)
    #
    #
    #         if not order_number:
    #             return {'success': False, 'error': 'Order number is required'}
    #
    #         # Find POS order
    #         pos_order = request.env['pos.order'].sudo().search([
    #             ('pos_reference', '=', order_number)
    #         ], limit=1)
    #
    #         _logger.info("pos_order")
    #         _logger.info(pos_order)
    #
    #         if not pos_order:
    #             return {'success': False, 'error': f'POS order {order_number} not found'}
    #
    #         # Use mobile from request or order partner
    #         if mobile:
    #             _logger.info("mobile exist")
    #
    #             mobile = self._validate_mobile_number(mobile)
    #             _logger.info("mobile")
    #             _logger.info(mobile)
    #             # Create temporary partner or update existing
    #         else:
    #             _logger.info("no mobile")
    #             return {'success': False, 'error': 'No mobile number found for this order'}
    #             mobile = pos_order.partner_id.mobile
    #
    #         # Generate receipt image/ticket
    #
    #         _logger.info("mobile")
    #
    #         # HINT: for this part(image generation) we need eco_receipt_image, that's why i've made this module
    #         # Generate receipt image/ticket
    #         ticket_attachment = pos_order.pos_order_receipt_id
    #
    #         _logger.info("ticket_image in send_pos_receipt")
    #
    #         if not ticket_attachment:
    #             return {'success': False, 'error': 'Receipt image not found'}
    #
    #         # Send receipt
    #         pos_order.action_sent_receipt_on_whatsapp(
    #             name=pos_order.name,
    #             partner={'whatsapp': pos_order.partner_id.mobile, "mobile": mobile},
    #             ticket_image=ticket_attachment.datas
    #         )
    #
    #         _logger.info("action sent")
    #
    #         # Delete image after sending
    #         try:
    #             ticket_attachment.sudo().unlink()
    #             _logger.info("receipt image deleted successfully")
    #         except Exception as e:
    #             _logger.warning(f"Could not delete receipt image: {str(e)}")
    #
    #     except Exception as e:
    #         _logger.error(f"Send receipt API failed: {str(e)}")
    #         raise e
    #
    #         return {'success': False, 'error': str(e)}

    @http.route('/api/whatsapp/loyalty_points', type='json', auth='public', methods=['POST'], csrf=False)
    def send_loyalty_points(self, **kwargs):
        """
        Send loyalty points information to mobile number
        Expected payload: {'mobile': '+1234567890'}
        """

        template =request.env['ir.config_parameter'].sudo().get_param('eco_pos_chatbot_wa_integration.loyality_template_id')


        try:
            if not self._check_api_key():
                return {'success': False, 'error': 'Unauthorized. Invalid API key.'}




            _logger.info("loyalty_points")

            data = dict()
            _logger.info(data)
            _logger.info(kwargs)

            mobile = data.get('mobile') or kwargs.get("mobile")
            
            if not mobile:
                return {'success': False, 'error': 'Mobile number is required'}
            
            mobile2 = self._validate_mobile_number(mobile)
            
            # Find partner by mobile number
            partner = request.env['res.partner'].sudo().search([
                ('mobile_clean', 'in', [mobile,mobile2])
            ], limit=1)
            
            if not partner:
                # Search by mobile_clean if mobile not found
                partner = request.env['res.partner'].sudo().search([
                    ('mobile_clean', 'in', [mobile,mobile2])
                ], limit=1)
            _logger.info(partner)
            
            if not partner:
                return {'success': False, 'error': 'Customer not found with this mobile number'}
            
            cards = request.env['loyalty.card'].sudo().search([
                ('partner_id', '=', partner.id),
                ('program_id.active','=',True)
            ],limit=1)
            _logger.info(cards)

            whatsapp_composer = request.env['whatsapp.composer'].with_context({'active_ids': cards.ids,'active_model': 'loyalty.card'}).sudo().create(
                {
                    # 'attachment_id': receipt.id,
                    'phone': mobile,
                    'wa_template_id': int(template),
                    'res_model': 'loyalty.card',
                    # 'res_ids':[(6, 0, cards.ids)]
                }
            )
            _logger.info("composer created in send_loyalty_points")
            _logger.info(whatsapp_composer)
            _logger.info(whatsapp_composer.wa_template_id)
            _logger.info(whatsapp_composer.wa_template_id.display_name)

            # _logger.info(whatsapp_composer)
            whatsapp_composer._send_whatsapp_template()
            _logger.info("composer template should have sent  in send_loyalty_points")

                
        except Exception as e:
            _logger.error(f"Loyalty points API failed: {str(e)}")
            raise e
            return {'success': False, 'error': str(e)}

