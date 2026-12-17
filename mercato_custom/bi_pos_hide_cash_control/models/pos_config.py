# -*- coding: utf-8 -*-

import psycopg2

from odoo import api, fields, models, _
from odoo.exceptions import  UserError
import logging
_logger = logging.getLogger(__name__)


class PosConfig(models.Model):
    _inherit = 'pos.config'

    allow_opening_closing_control = fields.Boolean(string="Disable Opening Closing Cash Control")


    def open_ui(self):
        """Open / continue the POS session.

        Previously this method slept 10 seconds (time.sleep(10)) on every call and then
        compared the session read from the same transaction/cache, so the check could
        never detect a concurrent closing: every cashier just waited 10s.
        Now we fail fast instead: if another user is closing the current session right
        now, its pos_session row is locked by that transaction and NOWAIT raises at once.
        """
        session = self.current_session_id
        if session:
            try:
                with self.env.cr.savepoint(flush=False):
                    self.env.cr.execute(
                        "SELECT id FROM pos_session WHERE id = %s FOR NO KEY UPDATE NOWAIT",
                        [session.id],
                    )
            except psycopg2.errors.LockNotAvailable:
                raise UserError(_("Refresh and try again! You cannot open a session or continue selling "
                                  "while this session is being closed at the same time."))
        return super().open_ui()


class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    pos_allow_opening_closing_control = fields.Boolean(string="Disable Opening Closing Cash Control", related="pos_config_id.allow_opening_closing_control", readonly=False)



