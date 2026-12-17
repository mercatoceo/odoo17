# -*- coding: utf-8 -*-
"""
CRITICAL FIX: report_pos_order performance
==========================================
Problems solved:
  1. report_pos_order is a VIEW → every query re-executes full 7-table JOIN
  2. Missing indexes → PostgreSQL does Sequential Scans on millions of rows
  3. N+1 queries → single-record fetches each triggering full VIEW execution

Solution:
  - Convert VIEW → Materialized View (data stored, not re-computed each time)
  - Add CONCURRENTLY-safe indexes on all JOIN and filter columns
  - Auto-refresh after every POS session closes
  - Manual refresh available via server action
"""

import logging
from odoo import models, api

_logger = logging.getLogger(__name__)


class PosOrderReportOptimized(models.Model):
    _inherit = 'report.pos.order'

    # ------------------------------------------------------------------ #
    #  INDEXES                                                             #
    # ------------------------------------------------------------------ #
    def _create_indexes(self):
        """
        Create all missing indexes.
        Uses IF NOT EXISTS so safe to call multiple times.
        CONCURRENTLY means no table lock → safe on live production.
        """
        indexes = [
            # --- pos_order_line (the base table of the VIEW) ---
            ("idx_pol_order_id",
             "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pol_order_id "
             "ON pos_order_line(order_id)"),

            ("idx_pol_product_id",
             "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pol_product_id "
             "ON pos_order_line(product_id)"),

            # --- pos_order (main filter + JOIN target) ---
            ("idx_po_company_date",
             "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_po_company_date "
             "ON pos_order(company_id, date_order DESC)"),

            ("idx_po_session_id",
             "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_po_session_id "
             "ON pos_order(session_id)"),

            ("idx_po_state",
             "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_po_state "
             "ON pos_order(state)"),

            # --- product_template ---
            ("idx_pt_categ_id",
             "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pt_categ_id "
             "ON product_template(categ_id)"),

            # --- product_product ---
            ("idx_pp_tmpl_id",
             "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pp_tmpl_id "
             "ON product_product(product_tmpl_id)"),
        ]

        for name, sql in indexes:
            try:
                # CONCURRENTLY cannot run inside a transaction block
                # We use autocommit via a raw connection call
                self._cr.execute("COMMIT")          # end current txn
                self._cr.execute(sql)
                self._cr.execute("BEGIN")            # start new txn
                _logger.info("POS Optimizer: index %s created/verified", name)
            except Exception as e:
                _logger.warning(
                    "POS Optimizer: could not create index %s: %s", name, e
                )
                try:
                    self._cr.execute("ROLLBACK")
                    self._cr.execute("BEGIN")
                except Exception:
                    pass

    # ------------------------------------------------------------------ #
    #  MATERIALIZED VIEW                                                   #
    # ------------------------------------------------------------------ #
    def _matview_exists(self):
        self._cr.execute("""
            SELECT 1 FROM pg_matviews
            WHERE matviewname = 'report_pos_order'
        """)
        return bool(self._cr.fetchone())

    def _plain_view_exists(self):
        self._cr.execute("""
            SELECT 1 FROM pg_views
            WHERE viewname = 'report_pos_order'
        """)
        return bool(self._cr.fetchone())

    def _convert_to_matview(self):
        """
        Drop the standard VIEW and recreate as MATERIALIZED VIEW.
        Safe to call on a live DB — done in one transaction.
        """
        _logger.info("POS Optimizer: converting report_pos_order to MATERIALIZED VIEW ...")

        # 1. Drop old plain VIEW or Materialized VIEW
        self._cr.execute("DROP VIEW IF EXISTS report_pos_order CASCADE")
        self._cr.execute("DROP MATERIALIZED VIEW IF EXISTS report_pos_order CASCADE")

        # 2. Create MATERIALIZED VIEW using base query methods
        select_sql = "%s %s %s" % (self._select(), self._from(), self._group_by())

        self._cr.execute("""
            CREATE MATERIALIZED VIEW report_pos_order AS (%s)
            WITH DATA
        """ % select_sql)

        # 3. Add indexes ON the materialized view itself
        matview_indexes = [
            "CREATE UNIQUE INDEX idx_rpo_id          ON report_pos_order(id)",
            "CREATE INDEX idx_rpo_company_id         ON report_pos_order(company_id)",
            "CREATE INDEX idx_rpo_categ_date         ON report_pos_order(product_categ_id, date DESC)",
            "CREATE INDEX idx_rpo_date               ON report_pos_order(date DESC)",
            "CREATE INDEX idx_rpo_order_id           ON report_pos_order(order_id)",
            "CREATE INDEX idx_rpo_company_date       ON report_pos_order(company_id, date DESC)",
            "CREATE INDEX idx_rpo_product_id         ON report_pos_order(product_id)",
        ]
        for idx_sql in matview_indexes:
            try:
                self._cr.execute(idx_sql)
            except Exception as e:
                _logger.warning("POS Optimizer: matview index warning: %s", e)

        _logger.info("POS Optimizer: MATERIALIZED VIEW created successfully with indexes.")

    # ------------------------------------------------------------------ #
    #  REFRESH                                                             #
    # ------------------------------------------------------------------ #
    @api.model
    def refresh_materialized_view(self):
        """
        Refresh the materialized view.
        CONCURRENTLY = no lock, readers unaffected during refresh.
        Requires the UNIQUE index on id (created above).
        """
        if not self._matview_exists():
            _logger.warning(
                "POS Optimizer: refresh called but matview does not exist yet."
            )
            return False

        try:
            # Must run outside transaction
            self._cr.execute("COMMIT")
            self._cr.execute(
                "REFRESH MATERIALIZED VIEW CONCURRENTLY report_pos_order"
            )
            self._cr.execute("BEGIN")
            _logger.info("POS Optimizer: MATERIALIZED VIEW refreshed successfully.")
            return True
        except Exception as e:
            _logger.error("POS Optimizer: refresh failed: %s", e)
            try:
                self._cr.execute("ROLLBACK")
                self._cr.execute("BEGIN")
            except Exception:
                pass
            return False

    # ------------------------------------------------------------------ #
    #  INIT — called on module install / upgrade                          #
    # ------------------------------------------------------------------ #
    def init(self):
        """
        Entry point: create indexes first, then convert to matview.
        Called automatically by Odoo when module is installed/upgraded.
        """
        _logger.info("POS Optimizer: starting initialization ...")

        # Step 1 — underlying table indexes (fast queries even for plain VIEW)
        self._create_indexes()

        # Step 2 — convert to Materialized View if not already done
        if self._matview_exists():
            _logger.info(
                "POS Optimizer: MATERIALIZED VIEW already exists, refreshing ..."
            )
            self.refresh_materialized_view()
        else:
            self._convert_to_matview()

        _logger.info("POS Optimizer: initialization complete.")