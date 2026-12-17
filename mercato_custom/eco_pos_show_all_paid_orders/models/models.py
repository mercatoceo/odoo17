# -*- coding: utf-8 -*-
import logging
from odoo import models, api
from odoo.osv.expression import AND
from collections import defaultdict
from datetime import datetime

_logger = logging.getLogger(__name__)


class PosOrderOptimized(models.Model):
    _inherit = 'pos.order'

    @api.model
    def search_paid_order_ids(self, config_id, domain, limit, offset):

        default_domain = [('state', '!=', 'draft'), ('state', '!=', 'cancel')]

        # BUG 1 FIX: always include config_id — Odoo core drops it when domain != []
        config_domain = [('config_id', '=', config_id)]
        if domain:
            real_domain = AND([domain, default_domain, config_domain])
        else:
            real_domain = AND([default_domain, config_domain])

        # BUG 2 FIX: single search, use len() for count — no duplicate query
        orders = self.search(real_domain, limit=limit, offset=offset)

        # currency filter must stay as Python filter (currency_id is non-stored)
        pos_config = self.env['pos.config'].browse(config_id)
        orders = orders.filtered(lambda o: o.currency_id == pos_config.currency_id)

        order_ids_set = set(orders.ids)

        if not order_ids_set:
            total_count = self.search_count(real_domain)
            return {'ordersInfo': [], 'totalCount': total_count}

        total_count = self.search_count(real_domain) if (limit or offset) else len(orders)

        # BUG 4 FIX: one search_read instead of N ORM lazy loads
        orderline_data = self.env['pos.order.line'].search_read(
            domain=['|',
                    ('order_id', 'in', list(order_ids_set)),
                    ('refunded_orderline_id.order_id', 'in', list(order_ids_set))],
            fields=['order_id', 'refunded_orderline_id', 'write_date'],
        )

        orders_info = defaultdict(lambda: datetime.min)

        for line in orderline_data:
            order_id_val = line['order_id']
            refunded_val = line['refunded_orderline_id']
            write_date   = line['write_date']

            oid = order_id_val[0] if isinstance(order_id_val, (list, tuple)) else order_id_val

            if oid in order_ids_set:
                key = oid
            elif refunded_val:
                refunded_line_id = refunded_val[0] if isinstance(refunded_val, (list, tuple)) else refunded_val
                parent_data = self.env['pos.order.line'].search_read(
                    [('id', '=', refunded_line_id)], ['order_id']
                )
                if not parent_data:
                    continue
                parent_order = parent_data[0]['order_id']
                key = parent_order[0] if isinstance(parent_order, (list, tuple)) else parent_order
            else:
                continue

            if write_date and orders_info[key] < write_date:
                orders_info[key] = write_date

        result = list(orders_info.items())[::-1]

        _logger.debug(
            "search_paid_order_ids [OPTIMIZED]: config=%s, %d orders, %d lines, count=%d",
            config_id, len(order_ids_set), len(orderline_data), total_count
        )

        return {'ordersInfo': result, 'totalCount': total_count}