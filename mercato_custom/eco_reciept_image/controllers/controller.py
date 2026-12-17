# controllers/main.py

from odoo import http
from odoo.http import request
import logging

_logger = logging.getLogger(__name__)

class PosReceiptController(http.Controller):

    @http.route('/pos/save_receipt', type='json', auth='public')  # or 'public' if needed
    def save_receipt(self, order_name, order_server_id, receipt_image):
        _logger.warning("🚀 /pos/save_receipt called")
        _logger.warning(f"Order name: {order_name}")
        _logger.warning(f"Image type: {type(receipt_image)}")
        _logger.warning(f"Image size: {len(receipt_image)}")

        if not receipt_image:
            return {"error": "Empty image"}

        order = request.env['pos.order'].sudo().browse(order_server_id)
        if not order.exists():
            return {"error": "Order not found"}

        # Strip data URI header if present
        # if receipt_image.startswith("data:image"):
        #     receipt_image = receipt_image.split(",")[1]

        order.sudo().action_save_reciept(order_name,receipt_image)

        return {"success": True}
