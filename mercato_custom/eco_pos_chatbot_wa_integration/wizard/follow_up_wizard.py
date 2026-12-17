from odoo import models, fields, api

class FollowUpWizard(models.TransientModel):
    _name = 'whatsapp.follow.up.wizard'
    _description = 'Whatsapp Follow Up Wizard'

    wa_template_id = fields.Many2one('whatsapp.template', string="WhatsApp Template", required=True,
                                     domain="[('model', '=', 'res.partner')]")
    partner_ids = fields.Many2many('res.partner', string="Recipients")
    mobile_number = fields.Text(string="Mobile Number")

    def send_follow_up_message(self):
        """
        This method sends the selected WhatsApp Template to the recipients.
        """
        self.ensure_one()
        for partner in self.partner_ids:
            if partner.mobile:
                self.env['whatsapp.composer'].with_context(
                    active_model='res.partner',
                    active_ids=partner.ids
                ).create({
                    'phone': partner.mobile,
                    'wa_template_id': self.wa_template_id.id,
                    'res_model': 'res.partner',
                    'res_ids': f"{partner.ids}",
                })._send_whatsapp_template()

        return {'type': 'ir.actions.act_window_close'}