# -*- coding: utf-8 -*-
"""
Auto-refresh the Materialized View every time a POS session closes.
This ensures reports always show up-to-date data without
hammering the DB with live VIEW re-executions.
"""

import logging
from odoo import models, api

_logger = logging.getLogger(__name__)


class PosSession(models.Model):
    _inherit = 'pos.session'

    def action_pos_session_closing_control(self, bank_payment_method_diffs=None):
        """Hook into session closing to refresh the materialized view."""
        result = super().action_pos_session_closing_control(
            bank_payment_method_diffs=bank_payment_method_diffs
        )
        self._refresh_pos_report()
        return result

    def _close_session(self, bank_payment_method_diffs=None):
        result = super()._close_session(bank_payment_method_diffs=bank_payment_method_diffs)
        self._refresh_pos_report()
        return result

    def action_pos_session_validate(self):
        result = super().action_pos_session_validate()
        self._refresh_pos_report()
        return result

    def _refresh_pos_report(self):
        """Refresh materialized view after session closes."""
        try:
            report_model = self.env['report.pos.order']
            if hasattr(report_model, 'refresh_materialized_view'):
                refreshed = report_model.refresh_materialized_view()
                if refreshed:
                    _logger.info(
                        "POS Optimizer: auto-refreshed after session %s closed.",
                        self.name
                    )
        except Exception as e:
            # Never block session closing due to refresh failure
            _logger.error(
                "POS Optimizer: auto-refresh failed for session %s: %s",
                self.name, e
            )


class PosReportRefreshAction(models.Model):
    """
    Provides a callable method for the manual refresh Server Action.
    Go to: Settings > Technical > Server Actions > 'Refresh POS Report View'
    """
    _name = 'pos.report.refresh.action'
    _description = 'POS Report Materialized View Manual Refresh'

    @api.model
    def manual_refresh(self):
        _logger.info("POS Optimizer: manual refresh triggered.")
        result = self.env['report.pos.order'].refresh_materialized_view()
        if result:
            return {
                'type': 'ir.actions.client',
                'tag': 'display_notification',
                'params': {
                    'title': 'POS Report Refreshed',
                    'message': 'Materialized view refreshed successfully.',
                    'type': 'success',
                    'sticky': False,
                }
            }
        else:
            return {
                'type': 'ir.actions.client',
                'tag': 'display_notification',
                'params': {
                    'title': 'Refresh Warning',
                    'message': 'Refresh did not complete. Check server logs.',
                    'type': 'warning',
                    'sticky': True,
                }
            }
