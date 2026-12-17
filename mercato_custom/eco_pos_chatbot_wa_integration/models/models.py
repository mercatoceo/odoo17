from odoo import models, api,fields
import base64
import io
from PIL import Image, ImageDraw, ImageFont


class ResPartner(models.Model):
    _inherit = 'res.partner'

    @api.depends("pos_order_ids")
    def compute_latest_pos_orders(self):
        max_to_send =int(self.env['ir.config_parameter'].sudo().get_param('eco_pos_chatbot_wa_integration.max_to_send')) or 0

        for rec in self:
            latest_orders = self.env['pos.order'].sudo().search([
                ('partner_id','=',rec.id),
            ],limit=max_to_send)

            rec.latest_orders_html= "\n ".join(latest_orders.mapped("pos_reference"))

            rec.latest_orders_text = ",".join(latest_orders.mapped("pos_reference"))

    latest_orders_html = fields.Html(compute="compute_latest_pos_orders",store=True)
    latest_orders_text= fields.Text(compute="compute_latest_pos_orders",store=True)


    mobile_clean = fields.Char(
        string="Clean Mobile",
        compute="_compute_mobile_clean",
        store=True
    )

    @api.depends("mobile")
    def _compute_mobile_clean(self):
        for rec in self:
            if rec.mobile:
                # Remove spaces
                mobile = rec.mobile.replace(" ", "")
                # Remove leading + if exists
                if mobile.startswith("+"):
                    mobile = mobile[1:]
                rec.mobile_clean = mobile
            else:
                rec.mobile_clean = False

class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    last_orders_template_id = fields.Many2one(
        'whatsapp.template',
        config_parameter='eco_pos_chatbot_wa_integration.last_orders_template_id',
        readonly=False,
        string="Last Orders Template"
    )

    loyality_template_id = fields.Many2one(
        'whatsapp.template',
        config_parameter='eco_pos_chatbot_wa_integration.loyality_template_id',
        readonly=False,
        string="Loyalty Template"
    )
    max_to_send = fields.Integer(
        readonly=False,
        string="Maximum Messages to Send",
        config_parameter='eco_pos_chatbot_wa_integration.max_to_send'
    )

    rasmi_api_key = fields.Char(
        readonly=False,
        string="Rasmi api key",
        config_parameter='eco_pos_chatbot_wa_integration.rasmi_api_key'
    )

    follow_up_template_id = fields.Many2one(
        'whatsapp.template',
        config_parameter='eco_pos_chatbot_wa_integration.follow_up_template_id',
        readonly=False,
        string="Follow Up Template"
    )