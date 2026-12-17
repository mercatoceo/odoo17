# -*- coding: utf-8 -*-
import logging

from odoo import models

_logger = logging.getLogger(__name__)

SEND_CRON_XMLID = 'account.ir_cron_account_move_send'


class PosOrder(models.Model):
    _inherit = 'pos.order'

    def _generate_pos_order_invoice(self):
        """Performance: keep the invoice PDF / ZATCA / email out of the cashier's "Validate".

        Standard Odoo runs Send & Print synchronously for every invoiced POS order:
        ZATCA web-service call + wkhtmltopdf PDF rendering (~3-10s per sale).
        Here the invoice is still created and posted immediately, but Send & Print is
        queued on the move (send_and_print_values) and processed in the background by
        the standard cron "Send invoices automatically" (account.ir_cron_account_move_send).

        Safety net: if that cron is missing or inactive, fall back to the standard
        synchronous behaviour so invoices are never left unsent to ZATCA.
        Context: generate_pdf=False skips it entirely, pos_pdf_sync=True forces the
        standard synchronous behaviour.
        """
        if not self.env.context.get('generate_pdf', True) or self.env.context.get('pos_pdf_sync'):
            return super()._generate_pos_order_invoice()

        cron = self.env.ref(SEND_CRON_XMLID, raise_if_not_found=False)
        if not cron or not cron.sudo().active:
            _logger.warning(
                "POS invoice: cron %s is inactive, running Send & Print synchronously.", SEND_CRON_XMLID)
            return super()._generate_pos_order_invoice()

        already_invoiced = self.filtered('account_move')
        res = super(PosOrder, self.with_context(generate_pdf=False))._generate_pos_order_invoice()

        new_moves = (self - already_invoiced).account_move.sudo().filtered(
            lambda m: not m.invoice_pdf_report_id and not m.send_and_print_values
        )
        queued = self.env['account.move']
        for move in new_moves:
            try:
                with self.env.cr.savepoint():
                    template = self.env.ref(move._get_mail_template())
                    composer = self.env['account.move.send'].sudo().with_company(move.company_id).create(
                        move._get_pdf_and_send_invoice_vals(template)
                    )
                    move.send_and_print_values = composer._get_wizard_values()
                    queued |= move
            except Exception as e:  # never block the POS sale because of the PDF/email
                _logger.warning("POS invoice %s: could not queue Send & Print: %s", move.name, e)
        if queued:
            cron.sudo()._trigger()
        return res
