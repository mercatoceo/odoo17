# -*- coding: utf-8 -*-
import logging

from odoo import models
from odoo.tools import sql

_logger = logging.getLogger(__name__)


class AccountMove(models.Model):
    _inherit = 'account.move'

    def init(self):
        """Performance fix: index on (journal_id, date).

        Every reconciliation (POS session closing, payments...) computes the
        accounting date of the company's exchange-difference journal, which runs
            SELECT id FROM account_move WHERE journal_id = X ... ORDER BY date DESC LIMIT 1
        For journals with few/no moves (e.g. EXCH) PostgreSQL walks the whole
        account_move date index (8M+ rows) -> ~3s per query, ~10s per session close.
        A (journal_id, date) index makes these lookups instant.
        """
        super().init()
        if not sql.index_exists(self._cr, 'account_move_journal_id_date_idx'):
            _logger.info("Creating index account_move_journal_id_date_idx (may take a minute)...")
            sql.create_index(self._cr, 'account_move_journal_id_date_idx', self._table, ['journal_id', 'date'])
            self._cr.execute("ANALYZE account_move")
