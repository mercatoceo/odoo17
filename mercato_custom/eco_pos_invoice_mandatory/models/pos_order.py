from odoo import fields, models


class PosOrder(models.Model):
    _inherit = "pos.order"

    def _prepare_invoice_vals(self):
        res = super()._prepare_invoice_vals()
        timezone = pytz.timezone(self._context.get('tz') or self.env.user.tz or 'UTC')
        invoice_date = self.date_order
        res['invoice_date'] =invoice_date.astimezone(timezone).date()
        return res

    def action_force_invoice_orders(self):

        for order in self:
            if order.state == 'invoiced' or order.account_move:
                continue  # Skip already invoiced orders
            try:
                # Create invoice with empty move_vals
                invoice = order.action_pos_order_invoice()
            
                    
            except Exception as e:
                self.env['mail.message'].create({
                    'body': f"Error invoicing POS order {order.name}: {str(e)}",
                    'model': 'pos.order',
                    'res_id': order.id,
                    'message_type': 'notification',
                })

