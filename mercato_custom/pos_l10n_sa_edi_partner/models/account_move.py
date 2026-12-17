# -*- coding: utf-8 -*-
import logging
from odoo import models, api

_logger = logging.getLogger(__name__)


class AccountMove(models.Model):
    _inherit = 'account.move'

    def init(self):
        """Performance: index for l10n_sa_edi _l10n_sa_get_last_posted_invoice().

        ZATCA needs the previous invoice of the journal chain for every new invoice:
            WHERE journal_id = X AND l10n_sa_chain_index != 0 ORDER BY l10n_sa_chain_index DESC LIMIT 1
        Without an index this reads all moves of the journal (up to ~1.4s on cold cache).
        """
        super().init()
        self.env.cr.execute("""
            CREATE INDEX IF NOT EXISTS account_move_l10n_sa_chain_idx
                ON account_move (journal_id, l10n_sa_chain_index DESC)
             WHERE l10n_sa_chain_index <> 0
        """)
        # POS invoices queue Send & Print (see pos_order.py); the standard cron searches
        # send_and_print_values != False, which is a full scan of account_move without this.
        self.env.cr.execute("""
            CREATE INDEX IF NOT EXISTS account_move_send_and_print_pending_idx
                ON account_move (id)
             WHERE send_and_print_values IS NOT NULL
        """)

    @api.model
    def cron_process_zatca_missed_invoices(self, batch_size=50):
        """ Hourly cron job to send missed or pending ZATCA EDI invoices.
            Bypasses any failing invoice so an error on one invoice does NOT block others.
        """
        # Find EDI documents for ZATCA format that need to be sent or retried
        domain = [
            ('edi_format_id.code', '=', 'sa_zatca'),
            ('state', 'in', ['to_send', 'to_cancel']),
            ('move_id.state', '=', 'posted'),
        ]
        # Limit the batch: unlimited runs re-sent every failed invoice to ZATCA each hour,
        # holding locks on account_move for the whole duration of the API calls.
        edi_docs = self.env['account.edi.document'].search(domain, order='id asc', limit=batch_size)
        moves = edi_docs.mapped('move_id')

        _logger.info("ZATCA EDI Cron: Found %s invoice(s) with pending/failed ZATCA EDI submission.", len(moves))

        success_count = 0
        bypassed_count = 0

        moves_info = [(m.id, m.name) for m in moves]

        for move_id, move_name in moves_info:
            move = self.browse(move_id)
            try:
                with self.env.cr.savepoint():
                    # Reset error / blocking level on ZATCA EDI docs so they get retried
                    zatca_docs = move.edi_document_ids.filtered(
                        lambda d: d.edi_format_id.code == 'sa_zatca'
                    )
                    error_docs = zatca_docs.filtered(lambda d: d.blocking_level == 'error' or d.error)
                    if error_docs:
                        if hasattr(move, '_retry_edi_documents_error_hook'):
                            move._retry_edi_documents_error_hook()
                        error_docs.write({'error': False, 'blocking_level': False})

                    # Process web services for this move (without commit inside savepoint)
                    move.action_process_edi_web_services(with_commit=False)

                # Commit transaction for this move AFTER exiting savepoint
                self.env.cr.commit()
                success_count += 1
            except Exception as e:
                _logger.error(
                    "ZATCA EDI Cron: Error processing invoice %s (ID %s): %s. Bypassing.",
                    move_name, move_id, str(e)
                )
                bypassed_count += 1
                continue

        _logger.info(
            "ZATCA EDI Cron Summary: Successfully processed %s invoice(s), bypassed %s errored invoice(s).",
            success_count, bypassed_count
        )
